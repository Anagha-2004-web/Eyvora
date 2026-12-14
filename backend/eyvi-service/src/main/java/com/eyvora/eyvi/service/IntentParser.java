package com.eyvora.eyvi.service;

import com.eyvora.eyvi.dto.ChatContext;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Deterministic fallback used when the LLM is disabled, has no key, or is
 * unreachable. It understands the demo's main shopping, cart, order and
 * support questions without any external service.
 */
@Component
public class IntentParser {

    private static final Set<String> SHAPES =
            Set.of("round", "oval", "square", "heart", "diamond", "oblong");

    private static final Pattern MAX_AMOUNT = Pattern.compile(
            "(?:under|below|less than|up to|upto|within|budget(?: of)?|max(?:imum)?|₹|rs\\.?|inr)\\s*"
                    + "([0-9][0-9,]*\\.?[0-9]*\\s*k?)",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern MIN_AMOUNT = Pattern.compile(
            "(?:above|over|more than|starting at|from)\\s*([0-9][0-9,]*\\.?[0-9]*\\s*k?)",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern ORDER_ID =
            Pattern.compile("(?:order|#)\\s*#?([0-9]{1,8})", Pattern.CASE_INSENSITIVE);
    private static final Pattern CART_ID =
            Pattern.compile("(?:cart\\s*(?:item)?|item)\\s*#?([0-9]{1,8})", Pattern.CASE_INSENSITIVE);
    private static final Pattern PRODUCT_ID =
            Pattern.compile("(?:product|frame|item)\\s*#?([0-9]{1,8})", Pattern.CASE_INSENSITIVE);
    private static final Pattern QUANTITY =
            Pattern.compile("(?:qty|quantity)\\s*(?:to|of|=)?\\s*([0-9]{1,2})", Pattern.CASE_INSENSITIVE);
    private static final Pattern ADD_TO_CART =
            Pattern.compile("\\b(add|put)\\b.*\\b(cart|bag)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern REMOVE_FROM_CART =
            Pattern.compile("\\b(remove|delete)\\b.*\\bcart\\b", Pattern.CASE_INSENSITIVE);

    public ParsedIntent parse(String rawMessage, ChatContext context) {
        String msg = normalize(rawMessage);
        if (msg.isBlank()) {
            return intent("UNKNOWN", Map.of(),
                    "Tell me what you're looking for, and I'll help you find it.", false);
        }

        Map<String, Object> entities = new LinkedHashMap<>();
        String category = category(msg);
        String shape = shape(msg, context);
        BigDecimal maxPrice = amount(MAX_AMOUNT, msg);
        BigDecimal minPrice = amount(MIN_AMOUNT, msg);
        boolean lightweight = containsAny(msg, "lightweight", "light weight", "featherlight", "light frame", "light frames");
        boolean office = containsAny(msg, "office", "work wear", "professional", "for work", "daily office");
        boolean oversized = containsAny(msg, "oversized", "over-sized", "big frame", "big frames", "large frame", "large frames", "wide frame", "wide frames");
        boolean excludeSeen = containsAny(msg, "more", "another", "different", "other", "next one", "show me more");
        String query = styleQuery(msg);
        Integer orderId = number(ORDER_ID, msg);
        Integer cartId = number(CART_ID, msg);
        Integer productId = number(PRODUCT_ID, msg);
        if (productId == null && context != null) {
            productId = context.pendingProductId();
        }
        Integer quantity = number(QUANTITY, msg);

        // --- Personal actions first, so "add this frame to my cart" is not
        // mistaken for a product-search query. ------------------------------
        if (ADD_TO_CART.matcher(msg).find()
                || containsAny(msg, "add to cart", "add this to cart", "add it to cart", "add this frame",
                "add to my cart", "put this in my cart", "add to bag")) {
            put(entities, "productId", productId);
            put(entities, "quantity", quantity == null ? 1 : quantity);
            return intent("CART_ADD", entities, null, true);
        }
        if (REMOVE_FROM_CART.matcher(msg).find()
                || containsAny(msg, "remove from cart", "remove from my cart", "remove cart item",
                "delete from cart", "delete cart item", "remove item", "remove this",
                "remove it from my cart", "delete item")) {
            put(entities, "cartId", cartId);
            return intent("CART_REMOVE", entities, null, true);
        }
        if (containsAny(msg, "increase quantity", "decrease quantity", "change quantity", "update quantity",
                "update my cart", "change the quantity", "quantity to", "set cart item", "set cart",
                "change cart item")) {
            put(entities, "cartId", cartId);
            put(entities, "quantity", quantity);
            return intent("CART_UPDATE", entities, null, true);
        }
        if (containsAny(msg, "what's in my cart", "what is in my cart", "my cart", "show my cart",
                "view my cart", "cart total", "cart summary", "what is my cart total")) {
            return intent("CART_VIEW", entities, null, true);
        }

        if (containsAny(msg, "cancel my order", "cancel order", "cancel this order")) {
            put(entities, "orderId", orderId);
            return intent("ORDER_CANCEL", entities, null, true);
        }
        if (containsAny(msg, "where is my order", "where's my order", "track my order", "track order",
                "tracking number", "tracking link", "which courier", "who is delivering",
                "has my order been shipped", "has my order shipped", "when can i expect delivery",
                "when will my order arrive", "delivery date", "shipment status", "track shipment")) {
            put(entities, "orderId", orderId);
            return intent("ORDER_TRACK", entities, null, true);
        }
        if (containsAny(msg, "payment successful", "payment status", "is my payment", "did my payment",
                "is it paid", "payment done", "payment failed")) {
            put(entities, "orderId", orderId);
            return intent("PAYMENT_STATUS", entities, null, true);
        }
        if (containsAny(msg, "show my orders", "my orders", "order history", "list my orders",
                "what did i order", "latest order", "order status", "show orders")) {
            put(entities, "orderId", orderId);
            return intent(orderId == null ? "ORDER_LIST" : "ORDER_DETAIL", entities, null, true);
        }

        // --- Face shape and try-on ------------------------------------------
        if (containsAny(msg, "face shape", "what suits my face", "which frames suit",
                "frames for my face", "find frames for my face", "recommend frames for",
                "what frames suit", "face analysis", "scan my face", "analyse my face", "analyze my face",
                "which spectacles suit", "which sunglasses suit")) {
            put(entities, "shape", shape);
            return intent("FIND_FACE_SHAPE", entities, null, false);
        }
        if (containsAny(msg, "try on", "try-on", "virtual try", "see on my face", "wear them",
                "try spectacles", "try sunglasses")) {
            put(entities, "productId", productId);
            return intent("TRY_ON", entities, null, false);
        }

        // --- Product discovery ----------------------------------------------
        if (containsAny(msg, "explore products", "explore the collection", "show products",
                "show me products", "browse products", "catalogue", "catalog", "what do you have",
                "what frames are available", "which frames are currently available", "show the collection")) {
            put(entities, "category", category);
            return intent("EXPLORE_PRODUCTS", entities, null, false);
        }
        if (containsAny(msg, "suggest", "recommend", "show me", "find", "looking for", "do you have",
                "which frames", "what frames", "i want", "i need", "help me choose")) {
            put(entities, "category", category);
            put(entities, "shape", shape);
            put(entities, "query", query);
            put(entities, "minPrice", minPrice);
            put(entities, "maxPrice", maxPrice);
            put(entities, "lightweight", lightweight ? true : null);
            put(entities, "office", office ? true : null);
            put(entities, "oversized", oversized ? true : null);
            put(entities, "excludeSeen", excludeSeen ? true : null);
            return intent("PRODUCT_SEARCH", entities, null, false);
        }
        if ((category != null || maxPrice != null || minPrice != null || shape != null
                || lightweight || office || oversized) && containsAny(msg, "sunglass", "spectacle",
                "eyeglass", "glass", "frame", "lightweight", "office", "oversized")) {
            put(entities, "category", category);
            put(entities, "shape", shape);
            put(entities, "query", query);
            put(entities, "minPrice", minPrice);
            put(entities, "maxPrice", maxPrice);
            put(entities, "lightweight", lightweight ? true : null);
            put(entities, "office", office ? true : null);
            put(entities, "oversized", oversized ? true : null);
            put(entities, "excludeSeen", excludeSeen ? true : null);
            return intent("PRODUCT_SEARCH", entities, null, false);
        }

        if (containsAny(msg, "prescription", "lens power", "add power", "save my power", "eye power")) {
            return intent("PRESCRIPTION_HELP", Map.of(), null, false);
        }
        if (containsAny(msg, "what frame size", "which size", "what size", "frame size",
                "size should i choose", "size guide", "how do i know my size")) {
            return intent("SIZE_HELP", Map.of(), null, false);
        }
        if (containsAny(msg, "contact support", "contact you", "customer support", "customer care",
                "human", "agent", "whatsapp", "email support", "talk to someone", "help me contact")) {
            return intent("CONTACT_SUPPORT", Map.of(), null, false);
        }
        if (msg.matches("^(hi|hello|hey|hii|namaste|good morning|good afternoon|good evening)[!. ]*$")) {
            return intent("GREETING", Map.of(),
                    "Hi! I'm Eyvi, your personal AI eyewear stylist. \uD83D\uDC4B How can I help you today?", false);
        }
        if (containsAny(msg, "thank you", "thanks", "thankyou")) {
            return intent("SMALL_TALK", Map.of(),
                    "You're very welcome. I'm here whenever you need help finding or trying on frames.", false);
        }

        return intent("UNKNOWN", Map.of(),
                "I can help you find frames for your face shape, try on spectacles, explore the collection, "
                        + "check your cart, track an order, or contact support. What would you like to do?",
                false);
    }

    private ParsedIntent intent(String name, Map<String, Object> entities, String reply, boolean requiresAuth) {
        return new ParsedIntent(name, entities, reply, requiresAuth);
    }

    private void put(Map<String, Object> map, String key, Object value) {
        if (value != null) {
            map.put(key, value);
        }
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    private boolean containsAny(String text, String... needles) {
        for (String needle : needles) {
            if (text.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private String category(String msg) {
        if (msg.contains("sunglass") || msg.contains("sun glass")) {
            return "sunglasses";
        }
        if (msg.contains("contact lens") || msg.contains("contact lenses")) {
            return "contact_lens";
        }
        if (containsAny(msg, "spectacle", "eyeglass", "eye glass", "glasses", "frame")) {
            return "spectacles";
        }
        return null;
    }

    private String shape(String msg, ChatContext context) {
        for (String shape : SHAPES) {
            if (msg.contains(shape + " face") || msg.contains("for a " + shape)
                    || msg.contains("for " + shape) || msg.contains("my face is " + shape)
                    || msg.matches(".*\\b" + shape + "\\b.*\\b(face|shape)\\b.*")) {
                return shape;
            }
        }
        if (context != null && context.faceShape() != null && !context.faceShape().isBlank()) {
            String value = context.faceShape().trim().toLowerCase(Locale.ROOT);
            if (SHAPES.contains(value)) {
                return value;
            }
        }
        return null;
    }

    private String styleQuery(String msg) {
        String[] styles = {"aviator", "cat-eye", "cat eye", "wayfarer", "round", "square",
                "geometric", "rimless", "browline", "titanium", "sport", "polarized", "minimal",
                "slim", "bold", "oversized", "lightweight", "office", "professional", "decorative",
                "gradient", "crystal", "matte", "metal", "acetate", "tortoise", "rose gold"};
        for (String style : styles) {
            if (msg.contains(style)) {
                return style;
            }
        }
        return null;
    }

    private BigDecimal amount(Pattern pattern, String msg) {
        Matcher matcher = pattern.matcher(msg);
        if (!matcher.find()) {
            return null;
        }
        String raw = matcher.group(1).replace(",", "").replace(" ", "").trim();
        if (raw.endsWith("k")) {
            raw = raw.substring(0, raw.length() - 1) + "000";
        }
        try {
            return new BigDecimal(raw);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Integer number(Pattern pattern, String msg) {
        Matcher matcher = pattern.matcher(msg);
        if (!matcher.find()) {
            return null;
        }
        try {
            return Integer.valueOf(matcher.group(1));
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
