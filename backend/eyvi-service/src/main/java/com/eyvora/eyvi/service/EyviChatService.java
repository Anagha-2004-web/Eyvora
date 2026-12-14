package com.eyvora.eyvi.service;

import com.eyvora.cart.dto.AddCartItemRequest;
import com.eyvora.cart.dto.CartItemResponse;
import com.eyvora.cart.dto.CartResponse;
import com.eyvora.cart.dto.UpdateCartItemRequest;
import com.eyvora.cart.service.CartService;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.eyvi.config.EyviProperties;
import com.eyvora.eyvi.dto.ActionLink;
import com.eyvora.eyvi.dto.CartLine;
import com.eyvora.eyvi.dto.CartView;
import com.eyvora.eyvi.dto.ChatContext;
import com.eyvora.eyvi.dto.ChatRequest;
import com.eyvora.eyvi.dto.ChatResponse;
import com.eyvora.eyvi.dto.EyviConfigResponse;
import com.eyvora.eyvi.dto.OrderLine;
import com.eyvora.eyvi.dto.OrderView;
import com.eyvora.eyvi.dto.ProductCard;
import com.eyvora.eyvi.dto.ShipmentView;
import com.eyvora.eyvi.dto.SupportConfig;
import com.eyvora.order.dto.OrderItemResponse;
import com.eyvora.order.dto.OrderResponse;
import com.eyvora.order.dto.OrderSummaryResponse;
import com.eyvora.order.dto.SubOrderResponse;
import com.eyvora.order.service.OrderService;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * Eyvi conversation engine.
 *
 * <p>Structure is decided here, not by the language model: products, cart and
 * order data come from the real services, and personal intents are refused
 * unless a valid JWT is present. The LLM contributes intent understanding and
 * small talk only.</p>
 */
@Service
public class EyviChatService {

    public static final String WELCOME = "Hi, I'm Eyvi — your personal AI eyewear stylist. "
            + "I can find frames that suit your face, help you try them on, and answer questions "
            + "about your cart or orders. How can I help you today?";

    public static final List<String> QUICK_ACTIONS = List.of(
            "Find frames for my face",
            "Try on spectacles",
            "Suggest sunglasses",
            "Explore products",
            "View my cart",
            "Track my order",
            "Contact support");

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final Set<String> CANCELLABLE = Set.of("PENDING", "PROCESSING");

    private final IntentParser parser;
    private final LlmClient llm;
    private final RecommendationService recommendations;
    private final CartService carts;
    private final OrderService orders;
    private final EyviProperties properties;

    public EyviChatService(IntentParser parser,
                           LlmClient llm,
                           RecommendationService recommendations,
                           CartService carts,
                           OrderService orders,
                           EyviProperties properties) {
        this.parser = parser;
        this.llm = llm;
        this.recommendations = recommendations;
        this.carts = carts;
        this.orders = orders;
        this.properties = properties;
    }

    public EyviConfigResponse config() {
        EyviProperties.Support support = properties.getSupport();
        return new EyviConfigResponse(
                WELCOME,
                QUICK_ACTIONS,
                new SupportConfig(support.getEmail(), support.getWhatsapp(),
                        support.getWhatsappDisplay(), support.getHours()),
                llm.isConfigured());
    }

    /**
     * Real-catalogue recommendations for the try-on page. This is a thin,
     * read-only view over {@link RecommendationService}; it never returns a
     * product that is not publicly listed.
     */
    public List<ProductCard> recommendProducts(String category, String faceShape,
                                               Integer limit, List<Integer> exclude) {
        String shape = faceShape == null || faceShape.isBlank() ? null : faceShape.trim();
        int max = limit == null ? 6 : limit;
        List<ProductCard> cards = recommendations.alternatives(category, shape, exclude, max);
        if (cards.isEmpty() && exclude != null && !exclude.isEmpty()) {
            cards = recommendations.alternatives(category, shape, List.of(), max);
        }
        return cards;
    }

    public ChatResponse chat(ChatRequest request) {
        ChatContext context = request.context() == null
                ? new ChatContext(null, null, null, List.of(), null)
                : request.context();

        ParsedIntent parsed = interpret(request.message(), context);
        String intent = parsed.intent();

        if (Intents.requiresAuth(intent) && CurrentUser.uidOrNull() == null) {
            return new ChatResponse(
                    "Please sign in to see your cart and orders. Your details stay private to your account.",
                    intent, true, List.of(), null, List.of(), null,
                    List.of(new ActionLink("Sign in", "/login", "LOGIN"),
                            new ActionLink("Create account", "/register", "REGISTER")),
                    Map.of("quickReplies", List.of("Find frames for my face", "Explore products")));
        }

        return switch (intent) {
            case Intents.PRODUCT_SEARCH -> productSearch(parsed.entities(), context);
            case Intents.EXPLORE_PRODUCTS -> explore(parsed.entities());
            case Intents.FIND_FACE_SHAPE -> faceShape(context);
            case Intents.TRY_ON -> tryOn(parsed.entities(), context);
            case Intents.CART_VIEW -> cartView();
            case Intents.CART_ADD -> cartAdd(parsed.entities(), context);
            case Intents.CART_REMOVE -> cartRemove(parsed.entities());
            case Intents.CART_UPDATE -> cartUpdate(parsed.entities());
            case Intents.ORDER_LIST -> orderList();
            case Intents.ORDER_TRACK -> orderTrack(parsed.entities());
            case Intents.ORDER_DETAIL -> orderDetail(parsed.entities());
            case Intents.PAYMENT_STATUS -> paymentStatus(parsed.entities());
            case Intents.ORDER_CANCEL -> orderCancel(parsed.entities());
            case Intents.PRESCRIPTION_HELP -> prescriptionHelp();
            case Intents.SIZE_HELP -> sizeHelp();
            case Intents.CONTACT_SUPPORT -> contactSupport();
            case Intents.GREETING, Intents.SMALL_TALK, Intents.UNKNOWN -> smallTalk(parsed);
            default -> smallTalk(parsed);
        };
    }

    private ParsedIntent interpret(String message, ChatContext context) {
        Optional<ParsedIntent> fromLlm = llm.interpret(message, context);
        if (fromLlm.isPresent()) {
            return fromLlm.get();
        }
        return parser.parse(message, context);
    }

    // ---------------------------------------------------------------- shopping

    private ChatResponse productSearch(Map<String, Object> entities, ChatContext context) {
        String category = EntityValues.string(entities, "category");
        String faceShape = EntityValues.string(entities, "shape");
        if (faceShape == null && context.faceShape() != null && !context.faceShape().isBlank()) {
            faceShape = context.faceShape();
        }
        List<Integer> seen = context.safeSeenProductIds();
        EyviSearch search = new EyviSearch(
                category,
                faceShape,
                EntityValues.string(entities, "query"),
                EntityValues.decimal(entities, "minPrice"),
                EntityValues.decimal(entities, "maxPrice"),
                EntityValues.bool(entities, "lightweight"),
                EntityValues.bool(entities, "office"),
                EntityValues.bool(entities, "oversized"),
                seen,
                6);

        List<ProductCard> cards = recommendations.recommend(search);
        if (cards.isEmpty() && !seen.isEmpty()) {
            cards = recommendations.recommend(new EyviSearch(
                    category, faceShape, search.query(), search.minPrice(), search.maxPrice(),
                    search.lightweight(), search.office(), search.oversized(), List.of(), 6));
        }

        if (cards.isEmpty()) {
            return new ChatResponse(
                    "I couldn't find a match in the live catalogue with those filters. "
                            + "Try a wider budget or a different style — I'll only show frames that are really available.",
                    Intents.PRODUCT_SEARCH, false, List.of(), null, List.of(), null,
                    List.of(new ActionLink("Browse all products", "/products", "OPEN_PRODUCTS")),
                    Map.of("quickReplies", List.of("Lightweight frames", "Suggest sunglasses", "Under ₹2,000")));
        }

        StringBuilder reply = new StringBuilder();
        if (faceShape != null && !faceShape.isBlank()) {
            reply.append("For a ").append(faceShape.toLowerCase(Locale.ROOT))
                    .append(" face, these real Eyvora frames are a good place to start.");
        } else if ("sunglasses".equalsIgnoreCase(category)) {
            reply.append("Here are some real sunglasses from the Eyvora collection.");
        } else {
            reply.append("Here are some real frames from the Eyvora collection.");
        }
        if (search.maxPrice() != null) {
            reply.append(" I kept them within your budget.");
        }
        reply.append(" Tap a frame to view it or add it to your cart.");

        List<ActionLink> actions = new ArrayList<>();
        actions.add(new ActionLink("Show me more", null, "ASK_MORE"));
        actions.add(new ActionLink("Open virtual try-on", "/try-on", "OPEN_TRY_ON"));
        actions.add(new ActionLink("Browse all products", "/products", "OPEN_PRODUCTS"));

        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("seenProductIds", cards.stream().map(ProductCard::pid).toList());
        if (faceShape != null && !faceShape.isBlank()) {
            meta.put("faceShape", faceShape.toLowerCase(Locale.ROOT));
        }
        return new ChatResponse(reply.toString(), Intents.PRODUCT_SEARCH, false,
                cards, null, List.of(), null, actions, meta);
    }

    private ChatResponse explore(Map<String, Object> entities) {
        String category = EntityValues.string(entities, "category");
        List<ProductCard> cards = recommendations.explore(category, 6);
        if (cards.isEmpty()) {
            return new ChatResponse(
                    "The catalogue is temporarily empty. Please try again in a moment.",
                    Intents.EXPLORE_PRODUCTS, false, List.of(), null, List.of(), null,
                    List.of(new ActionLink("Browse products", "/products", "OPEN_PRODUCTS")), Map.of());
        }
        return new ChatResponse(
                "Here are some pieces from the live Eyvora catalogue. Every price and image is the real listing.",
                Intents.EXPLORE_PRODUCTS, false, cards, null, List.of(), null,
                List.of(new ActionLink("Show me more", null, "ASK_MORE"),
                        new ActionLink("Browse all products", "/products", "OPEN_PRODUCTS")),
                Map.of("seenProductIds", cards.stream().map(ProductCard::pid).toList()));
    }

    private ChatResponse faceShape(ChatContext context) {
        String known = context.faceShape();
        if (known != null && !known.isBlank()) {
            List<ProductCard> cards = recommendations.recommend(new EyviSearch(
                    "spectacles", known, null, null, null,
                    false, false, false, context.safeSeenProductIds(), 6));
            String reply = "I have your face shape as " + known.toLowerCase(Locale.ROOT)
                    + ". These real Eyvora frames suit that shape — tap one to view it or try it on.";
            if (cards.isEmpty()) {
                reply = "I have your face shape as " + known.toLowerCase(Locale.ROOT)
                        + ", but I couldn't find matching frames in the live catalogue right now. "
                        + "Try another style or browse the full collection.";
            }
            Map<String, Object> meta = cards.isEmpty()
                    ? Map.of("quickReplies", List.of("Suggest sunglasses", "Explore products"))
                    : Map.of("seenProductIds", cards.stream().map(ProductCard::pid).toList());
            return new ChatResponse(reply, Intents.FIND_FACE_SHAPE, false, cards, null,
                    List.of(), null,
                    List.of(new ActionLink("Show me more", null, "ASK_MORE"),
                            new ActionLink("Open virtual try-on", "/try-on", "OPEN_TRY_ON"),
                            new ActionLink("Browse products", "/products", "OPEN_PRODUCTS")),
                    meta);
        }

        String reply = "I can estimate your face shape from a quick camera scan on the Virtual Try-On page. "
                + "I never store your photo or face data without your explicit consent. "
                + "You can also tell me your shape — round, oval, square, heart, diamond or oblong — "
                + "and I'll narrow the collection.";
        List<ActionLink> actions = List.of(
                new ActionLink("Open face scan", "/try-on?scan=1", "OPEN_TRY_ON"),
                new ActionLink("Browse frames", "/products", "OPEN_PRODUCTS"));
        return new ChatResponse(reply, Intents.FIND_FACE_SHAPE, false, List.of(), null, List.of(), null,
                actions,
                Map.of("quickReplies", List.of("Round face", "Oval face", "Square face",
                        "Heart face", "Diamond face", "Oblong face")));
    }

    private ChatResponse tryOn(Map<String, Object> entities, ChatContext context) {
        Integer pid = EntityValues.integer(entities, "productId");
        if (pid == null) {
            pid = context.pendingProductId();
        }
        if (pid != null) {
            ProductCard card = recommendations.card(pid,
                    "This is the frame we were discussing. Open the try-on to see how it sits.");
            if (card != null) {
                String href = "/try-on?productId=" + pid;
                return new ChatResponse(
                        "Ready when you are — open the virtual try-on to see " + card.name()
                                + " on your face. You can compare it with another frame at any time.",
                        Intents.TRY_ON, false, List.of(card), null, List.of(), null,
                        List.of(new ActionLink("Try on " + card.name(), href, "OPEN_TRY_ON")), Map.of());
            }
        }

        List<ProductCard> cards = recommendations.alternatives("spectacles", context.faceShape(), List.of(), 4);
        return new ChatResponse(
                "Virtual try-on works with the frames below. Pick one, or open the try-on page to choose from the full set.",
                Intents.TRY_ON, false, cards, null, List.of(), null,
                List.of(new ActionLink("Open virtual try-on", "/try-on", "OPEN_TRY_ON"),
                        new ActionLink("Browse products", "/products", "OPEN_PRODUCTS")),
                Map.of("seenProductIds", cards.stream().map(ProductCard::pid).toList()));
    }

    // ------------------------------------------------------------------- cart

    private ChatResponse cartView() {
        CartView view = cartView(carts.getMyCart());
        String reply;
        if (view.items().isEmpty()) {
            reply = "Your cart is empty. Tell me what you're shopping for and I'll suggest real frames.";
        } else {
            reply = "You have " + view.totalQuantity() + " item"
                    + (view.totalQuantity() == 1 ? "" : "s") + " in your cart, subtotal ₹"
                    + view.subtotal() + ".";
            if (!view.checkoutReady()) {
                reply += " One item needs attention before checkout: " + view.checkoutMessage();
            }
        }
        List<ActionLink> actions = List.of(
                new ActionLink("View cart", "/cart", "OPEN_CART"),
                new ActionLink("Checkout", "/checkout", "OPEN_CHECKOUT"));
        return new ChatResponse(reply, Intents.CART_VIEW, false, List.of(), view, List.of(), null,
                actions, Map.of());
    }

    private ChatResponse cartAdd(Map<String, Object> entities, ChatContext context) {
        Integer pid = EntityValues.integer(entities, "productId");
        if (pid == null) {
            pid = context.pendingProductId();
        }
        if (pid == null) {
            return new ChatResponse(
                    "Which frame should I add? Open a product and ask me again, or tell me the product name.",
                    Intents.CART_ADD, false, List.of(), null, List.of(), null,
                    List.of(new ActionLink("Browse products", "/products", "OPEN_PRODUCTS")), Map.of());
        }
        Integer quantity = EntityValues.integer(entities, "quantity");
        int qty = quantity == null ? 1 : Math.min(Math.max(quantity, 1), 99);
        final int resolvedPid = pid;
        try {
            carts.add(new AddCartItemRequest(pid, qty, EntityValues.string(entities, "selectedSize")));
            CartView view = cartView(carts.getMyCart());
            String productName = view.items().stream()
                    .filter(line -> Integer.valueOf(resolvedPid).equals(line.productId()))
                    .map(CartLine::name)
                    .findFirst()
                    .orElse("the frame");
            return new ChatResponse(
                    "Added " + qty + " × " + productName + " to your cart. Subtotal is now ₹"
                            + view.subtotal() + ".",
                    Intents.CART_ADD, false, List.of(), view, List.of(), null,
                    List.of(new ActionLink("View cart", "/cart", "OPEN_CART"),
                            new ActionLink("Checkout", "/checkout", "OPEN_CHECKOUT")),
                    Map.of());
        } catch (ApiException e) {
            return simple(e.getMessage(), Intents.CART_ADD,
                    List.of(new ActionLink("View cart", "/cart", "OPEN_CART")));
        }
    }

    private ChatResponse cartRemove(Map<String, Object> entities) {
        Integer cartId = EntityValues.integer(entities, "cartId");
        if (cartId == null) {
            CartView view = cartView(carts.getMyCart());
            return new ChatResponse(
                    view.items().isEmpty()
                            ? "Your cart is already empty."
                            : "Which cart item should I remove? Tell me the item number shown in your cart.",
                    Intents.CART_REMOVE, false, List.of(), view, List.of(), null,
                    List.of(new ActionLink("Open cart", "/cart", "OPEN_CART")), Map.of());
        }
        try {
            carts.remove(cartId);
            CartView view = cartView(carts.getMyCart());
            return new ChatResponse("Removed that item. Your cart now has " + view.totalQuantity()
                    + " item" + (view.totalQuantity() == 1 ? "" : "s") + ".",
                    Intents.CART_REMOVE, false, List.of(), view, List.of(), null,
                    List.of(new ActionLink("View cart", "/cart", "OPEN_CART")), Map.of());
        } catch (ApiException e) {
            return simple(e.getMessage(), Intents.CART_REMOVE,
                    List.of(new ActionLink("View cart", "/cart", "OPEN_CART")));
        }
    }

    private ChatResponse cartUpdate(Map<String, Object> entities) {
        Integer cartId = EntityValues.integer(entities, "cartId");
        Integer quantity = EntityValues.integer(entities, "quantity");
        if (cartId == null || quantity == null) {
            return new ChatResponse(
                    "Tell me the cart item and the quantity you'd like — for example, \"set cart item 12 to quantity 2\".",
                    Intents.CART_UPDATE, false, List.of(), cartView(carts.getMyCart()), List.of(), null,
                    List.of(new ActionLink("Open cart", "/cart", "OPEN_CART")), Map.of());
        }
        try {
            carts.updateQuantity(cartId, new UpdateCartItemRequest(quantity, null));
            CartView view = cartView(carts.getMyCart());
            return new ChatResponse("Updated that item to quantity " + quantity + ".",
                    Intents.CART_UPDATE, false, List.of(), view, List.of(), null,
                    List.of(new ActionLink("View cart", "/cart", "OPEN_CART")), Map.of());
        } catch (ApiException e) {
            return simple(e.getMessage(), Intents.CART_UPDATE,
                    List.of(new ActionLink("View cart", "/cart", "OPEN_CART")));
        }
    }

    // ----------------------------------------------------------------- orders

    private ChatResponse orderList() {
        List<OrderSummaryResponse> summaries = orders.myOrders();
        if (summaries.isEmpty()) {
            return simple("You haven't placed an order yet. When you do, I can track it here.",
                    Intents.ORDER_LIST,
                    List.of(new ActionLink("Browse products", "/products", "OPEN_PRODUCTS")));
        }
        List<OrderView> views = summaries.stream().map(this::summaryView).toList();
        return new ChatResponse(
                "You have " + views.size() + " order" + (views.size() == 1 ? "" : "s")
                        + ". Open Orders for full details, or ask me to track a specific order number.",
                Intents.ORDER_LIST, false, List.of(), null, views, null,
                List.of(new ActionLink("Open orders", "/orders", "OPEN_ORDERS")), Map.of());
    }

    private ChatResponse orderTrack(Map<String, Object> entities) {
        OrderResponse order = resolveOrder(entities);
        if (order == null) {
            return orderPrompt(Intents.ORDER_TRACK);
        }
        StringBuilder reply = new StringBuilder("Order #").append(order.orderId())
                .append(" is ").append(statusLabel(order.status())).append(".");
        if (order.subOrders() != null && !order.subOrders().isEmpty()) {
            for (SubOrderResponse leg : order.subOrders()) {
                reply.append("\n• ").append(leg.dealerName() == null ? "Shipment" : leg.dealerName())
                        .append(": ").append(statusLabel(leg.status()));
                if (leg.courierPartner() != null && !leg.courierPartner().isBlank()) {
                    reply.append(", via ").append(leg.courierPartner());
                }
                if (leg.trackingNumber() != null && !leg.trackingNumber().isBlank()) {
                    reply.append(", tracking ").append(leg.trackingNumber());
                } else {
                    reply.append(", tracking number not added yet");
                }
                if (leg.estimatedDelivery() != null) {
                    reply.append(", estimated delivery ").append(leg.estimatedDelivery().format(DATE));
                }
                reply.append(".");
            }
        } else if (order.trackingNumber() != null && !order.trackingNumber().isBlank()) {
            reply.append(" Courier: ").append(order.carrier() == null ? "not specified" : order.carrier())
                    .append(". Tracking number: ").append(order.trackingNumber()).append(".");
        } else {
            reply.append(" No courier or tracking number has been added yet, so I won't guess a date.");
        }

        List<ActionLink> actions = new ArrayList<>();
        String trackingUrl = firstTrackingUrl(order);
        actions.add(new ActionLink("Open order details", "/orders", "OPEN_ORDERS"));
        if (trackingUrl != null) {
            actions.add(new ActionLink("Track shipment", trackingUrl, "OPEN_EXTERNAL"));
        }
        return new ChatResponse(reply.toString(), Intents.ORDER_TRACK, false, List.of(), null,
                List.of(), orderView(order), actions, Map.of());
    }

    private ChatResponse orderDetail(Map<String, Object> entities) {
        OrderResponse order = resolveOrder(entities);
        if (order == null) {
            return orderPrompt(Intents.ORDER_DETAIL);
        }
        OrderView view = orderView(order);
        String reply = "Order #" + order.orderId() + " · " + statusLabel(order.status())
                + " · " + view.itemCount() + " item" + (view.itemCount() == 1 ? "" : "s")
                + " · ₹" + order.totalAmount()
                + (order.orderDate() == null ? "" : " · placed " + order.orderDate().format(DATE)) + ".";
        return new ChatResponse(reply, Intents.ORDER_DETAIL, false, List.of(), null, List.of(), view,
                List.of(new ActionLink("Open orders", "/orders", "OPEN_ORDERS")), Map.of());
    }

    private ChatResponse paymentStatus(Map<String, Object> entities) {
        OrderResponse order = resolveOrder(entities);
        if (order == null) {
            return orderPrompt(Intents.PAYMENT_STATUS);
        }
        String reply = "Order #" + order.orderId() + ": payment is "
                + statusLabel(order.paymentStatus())
                + (order.paymentMethod() == null ? "" : " via " + statusLabel(order.paymentMethod()))
                + ". Total ₹" + order.totalAmount() + ".";
        return new ChatResponse(reply, Intents.PAYMENT_STATUS, false, List.of(), null, List.of(),
                orderView(order), List.of(new ActionLink("Open orders", "/orders", "OPEN_ORDERS")), Map.of());
    }

    private ChatResponse orderCancel(Map<String, Object> entities) {
        Integer orderId = EntityValues.integer(entities, "orderId");
        if (orderId == null) {
            List<OrderSummaryResponse> summaries = orders.myOrders();
            List<OrderView> cancellable = summaries.stream()
                    .filter(summary -> summary.status() != null
                            && CANCELLABLE.contains(summary.status().toUpperCase(Locale.ROOT)))
                    .map(this::summaryView)
                    .toList();
            if (cancellable.isEmpty()) {
                return simple("None of your current orders can be cancelled online. If something looks wrong, contact support and the team will help.",
                        Intents.ORDER_CANCEL,
                        List.of(new ActionLink("Contact support", "/about#contact", "OPEN_CONTACT"),
                                new ActionLink("Open orders", "/orders", "OPEN_ORDERS")));
            }
            return new ChatResponse(
                    "I can only cancel orders that are still pending or being processed. "
                            + "Tell me the order number you'd like to cancel.",
                    Intents.ORDER_CANCEL, false, List.of(), null, cancellable, null,
                    List.of(new ActionLink("Open orders", "/orders", "OPEN_ORDERS")), Map.of());
        }
        try {
            OrderResponse cancelled = orders.cancelMyOrder(orderId, "Cancelled via Eyvi");
            return new ChatResponse(
                    "Order #" + orderId + " is now " + statusLabel(cancelled.status())
                            + ". Any eligible refund follows the original payment method.",
                    Intents.ORDER_CANCEL, false, List.of(), null, List.of(), orderView(cancelled),
                    List.of(new ActionLink("Open orders", "/orders", "OPEN_ORDERS")), Map.of());
        } catch (ApiException e) {
            return simple(e.getMessage(), Intents.ORDER_CANCEL,
                    List.of(new ActionLink("Open orders", "/orders", "OPEN_ORDERS")));
        }
    }

    private OrderResponse resolveOrder(Map<String, Object> entities) {
        Integer orderId = EntityValues.integer(entities, "orderId");
        List<OrderSummaryResponse> summaries = orders.myOrders();
        if (orderId != null) {
            try {
                return orders.myOrder(orderId);
            } catch (ApiException e) {
                return null;
            }
        }
        if (summaries.size() == 1) {
            return orders.myOrder(summaries.get(0).orderId());
        }
        return null;
    }

    private ChatResponse orderPrompt(String intent) {
        List<OrderSummaryResponse> summaries = orders.myOrders();
        if (summaries.isEmpty()) {
            return simple("You don't have any orders yet, so there's nothing to look up.",
                    intent, List.of(new ActionLink("Browse products", "/products", "OPEN_PRODUCTS")));
        }
        List<OrderView> views = summaries.stream().map(this::summaryView).toList();
        return new ChatResponse(
                "You have more than one order. Tell me the order number — for example, \"track order "
                        + summaries.get(0).orderId() + "\".",
                intent, false, List.of(), null, views, null,
                List.of(new ActionLink("Open orders", "/orders", "OPEN_ORDERS")), Map.of());
    }

    // ------------------------------------------------------------------ help

    private ChatResponse prescriptionHelp() {
        return new ChatResponse(
                "You can save a prescription to your profile and reuse it at checkout. "
                        + "Open Profile → Prescriptions to add your power values. I can't read or change "
                        + "your prescription, and I'll never guess optical values.",
                Intents.PRESCRIPTION_HELP, false, List.of(), null, List.of(), null,
                List.of(new ActionLink("Open profile", "/profile", "OPEN_PROFILE"),
                        new ActionLink("Browse frames", "/products", "OPEN_PRODUCTS")), Map.of());
    }

    private ChatResponse sizeHelp() {
        return new ChatResponse(
                "The most reliable size check is the frame you already wear: the temple arm usually "
                        + "prints lens width, bridge and temple length. The Virtual Try-On page also estimates "
                        + "a size from your cheek width. Treat that estimate as guidance, not a guarantee.",
                Intents.SIZE_HELP, false, List.of(), null, List.of(), null,
                List.of(new ActionLink("Open virtual try-on", "/try-on", "OPEN_TRY_ON"),
                        new ActionLink("Browse frames", "/products", "OPEN_PRODUCTS")), Map.of());
    }

    private ChatResponse contactSupport() {
        EyviProperties.Support support = properties.getSupport();
        StringBuilder reply = new StringBuilder("You can reach the Eyvora team");
        if (support.getHours() != null && !support.getHours().isBlank()) {
            reply.append(" during ").append(support.getHours());
        }
        reply.append(". The Contact Us form lives on the About page");
        if (support.getEmail() != null && !support.getEmail().isBlank()) {
            reply.append(", or email ").append(support.getEmail());
        }
        reply.append(".");

        List<ActionLink> actions = new ArrayList<>();
        actions.add(new ActionLink("Contact Us", "/about#contact", "OPEN_CONTACT"));
        if (support.getEmail() != null && !support.getEmail().isBlank()) {
            actions.add(new ActionLink("Email support", "mailto:" + support.getEmail(), "OPEN_EXTERNAL"));
        }
        if (support.getWhatsapp() != null && !support.getWhatsapp().isBlank()) {
            String digits = support.getWhatsapp().replaceAll("[^0-9]", "");
            if (!digits.isBlank()) {
                actions.add(new ActionLink("WhatsApp", "https://wa.me/" + digits, "OPEN_EXTERNAL"));
            }
        }
        return new ChatResponse(reply.toString(), Intents.CONTACT_SUPPORT, false, List.of(), null,
                List.of(), null, actions, Map.of());
    }

    private ChatResponse smallTalk(ParsedIntent parsed) {
        String reply = parsed.reply();
        if (reply == null || reply.isBlank()) {
            reply = "I can help you find frames for your face shape, try on spectacles, explore the live "
                    + "collection, check your cart, track an order, or contact support. What would you like to do?";
        }
        return new ChatResponse(reply, parsed.intent(), false, List.of(), null, List.of(), null,
                List.of(new ActionLink("Find frames for my face", null, "ASK"),
                        new ActionLink("Explore products", null, "ASK_PRODUCTS")),
                Map.of("quickReplies", QUICK_ACTIONS));
    }

    // --------------------------------------------------------------- mapping

    private CartView cartView(CartResponse cart) {
        List<CartLine> lines = new ArrayList<>();
        if (cart.items() != null) {
            for (CartItemResponse item : cart.items()) {
                lines.add(new CartLine(item.cartId(), item.productId(), item.name(), item.imageUrl(),
                        item.unitPrice(), item.quantity(), item.lineTotal(), item.selectedSize(), item.issue()));
            }
        }
        return new CartView(lines, cart.subtotal(), cart.itemCount(), cart.totalQuantity(),
                cart.checkoutReady(), cart.checkoutMessage());
    }

    private OrderView summaryView(OrderSummaryResponse summary) {
        return new OrderView(summary.orderId(), summary.totalAmount(), summary.status(),
                summary.paymentStatus(), summary.paymentMethod(), summary.orderDate(), summary.itemCount(),
                null, null, List.of(), List.of());
    }

    private OrderView orderView(OrderResponse order) {
        List<OrderLine> lines = new ArrayList<>();
        if (order.items() != null) {
            for (OrderItemResponse item : order.items()) {
                lines.add(new OrderLine(item.productName(), item.quantity(), item.pricePerUnit(),
                        item.totalPrice(), item.selectedSize(), item.imageUrl()));
            }
        }
        List<ShipmentView> shipments = new ArrayList<>();
        if (order.subOrders() != null) {
            for (SubOrderResponse leg : order.subOrders()) {
                shipments.add(new ShipmentView(leg.subOrderId(), leg.dealerName(), leg.status(),
                        leg.courierPartner(), leg.trackingNumber(), leg.trackingUrl(),
                        leg.estimatedDelivery(), leg.shippedAt(), leg.deliveredAt(),
                        leg.cancellationReason()));
            }
        }
        return new OrderView(order.orderId(), order.totalAmount(), order.status(), order.paymentStatus(),
                order.paymentMethod(), order.orderDate(),
                lines.stream().mapToInt(line -> line.quantity() == null ? 0 : line.quantity()).sum(),
                order.shippingAddress(), order.cancellationReason(), lines, shipments);
    }

    private String firstTrackingUrl(OrderResponse order) {
        if (order.subOrders() == null) {
            return null;
        }
        return order.subOrders().stream()
                .map(SubOrderResponse::trackingUrl)
                .filter(url -> url != null && !url.isBlank())
                .findFirst()
                .orElse(null);
    }

    private String statusLabel(String status) {
        if (status == null || status.isBlank()) {
            return "pending";
        }
        return status.toLowerCase(Locale.ROOT).replace('_', ' ');
    }

    private ChatResponse simple(String reply, String intent, List<ActionLink> actions) {
        return new ChatResponse(reply, intent, false, List.of(), null, List.of(), null,
                actions, Map.of());
    }
}
