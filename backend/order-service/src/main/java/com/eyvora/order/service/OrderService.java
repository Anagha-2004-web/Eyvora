package com.eyvora.order.service;

import com.eyvora.cart.dto.CheckoutLine;
import com.eyvora.cart.dto.CheckoutSnapshot;
import com.eyvora.cart.service.CartService;
import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.common.util.Money;
import com.eyvora.dealer.DealerStatus;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.dealer.repository.DealerRepository;
import com.eyvora.notification.dto.PaymentEmailData;
import com.eyvora.notification.dto.PaymentEmailItem;
import com.eyvora.notification.service.EmailNotificationService;
import com.eyvora.order.dto.AdminDashboardResponse;
import com.eyvora.order.dto.OrderItemResponse;
import com.eyvora.order.dto.OrderResponse;
import com.eyvora.order.dto.OrderSummaryResponse;
import com.eyvora.order.dto.PlaceOrderRequest;
import com.eyvora.order.dto.PrescriptionSelection;
import com.eyvora.order.dto.SubOrderResponse;
import com.eyvora.order.dto.TopDealerResponse;
import com.eyvora.order.dto.UpdateOrderStatusRequest;
import com.eyvora.order.dto.UpdatePaymentStatusRequest;
import com.eyvora.order.entity.Order;
import com.eyvora.order.entity.OrderItem;
import com.eyvora.order.entity.SubOrder;
import com.eyvora.order.entity.SubOrderStatus;
import com.eyvora.order.repository.OrderRepository;
import com.eyvora.order.repository.SubOrderRepository;
import com.eyvora.payment.entity.PaymentTransaction;
import com.eyvora.payment.service.PaymentService;
import com.eyvora.product.catalog.ProductCatalog;
import com.eyvora.product.catalog.ProductSnapshot;
import com.eyvora.product.repository.ProductRepository;
import com.eyvora.user.repository.UserRepository;
import com.eyvora.user.dto.PrescriptionResponse;
import com.eyvora.user.entity.User;
import com.eyvora.user.service.PrescriptionService;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private static final Set<String> CANCELLABLE_STATUSES = Set.of(Order.STATUS_PENDING, Order.STATUS_PROCESSING);

    private final OrderRepository orders;
    private final CartService cartService;
    private final ProductCatalog productCatalog;
    private final PaymentService paymentService;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final PrescriptionService prescriptionService;
    private final EmailNotificationService notifications;
    private final DealerRepository dealerRepository;
    private final OrderSplitter orderSplitter;
    private final ShipmentEventService shipmentEvents;
    private final SubOrderRepository subOrderRepository;

    public OrderService(OrderRepository orders, CartService cartService, ProductCatalog productCatalog,
                        PaymentService paymentService, ProductRepository productRepository,
                        UserRepository userRepository, PrescriptionService prescriptionService,
                        EmailNotificationService notifications, DealerRepository dealerRepository,
                        OrderSplitter orderSplitter, ShipmentEventService shipmentEvents,
                        SubOrderRepository subOrderRepository) {
        this.orders = orders;
        this.cartService = cartService;
        this.productCatalog = productCatalog;
        this.paymentService = paymentService;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.prescriptionService = prescriptionService;
        this.notifications = notifications;
        this.dealerRepository = dealerRepository;
        this.orderSplitter = orderSplitter;
        this.shipmentEvents = shipmentEvents;
        this.subOrderRepository = subOrderRepository;
    }

    @Transactional
    public OrderResponse place(PlaceOrderRequest request) {
        Integer uid = CurrentUser.uid();
        if ("razorpay".equalsIgnoreCase(request.paymentMethod())) {
            return placeOnline(uid, request);
        }
        return placeCod(uid, request);
    }

    private OrderResponse placeCod(Integer uid, PlaceOrderRequest request) {
        CheckoutSnapshot snapshot = cartService.createCheckoutSnapshot(uid);
        Order order = buildOrder(uid, snapshot, "cod", Order.PAYMENT_UNPAID, request);
        order.setStatus(Order.STATUS_PENDING);
        Order saved = persistOrderWithSubOrders(order, snapshot.items(), uid);
        OrderResponse detail = toDetail(saved, snapshot.items());
        sendOrderNotifications(saved, detail, true);
        return detail;
    }

    private OrderResponse placeOnline(Integer uid, PlaceOrderRequest request) {
        if (request.razorpayOrderId() == null || request.razorpayOrderId().isBlank()) {
            throw ApiException.badRequest("Verified Razorpay order id is required for online payment.");
        }
        String razorpayOrderId = request.razorpayOrderId().trim();
        PaymentTransaction tx = paymentService.requirePaidOwnedUnused(razorpayOrderId, uid);
        CheckoutSnapshot snapshot = paymentService.readSnapshot(tx);
        if (snapshot == null || snapshot.items() == null || snapshot.items().isEmpty()) {
            throw ApiException.conflict("Checkout details for this payment could not be found. Please try again.");
        }

        // The gateway must have captured exactly what this order is about to charge.
        BigDecimal orderAmount = Money.amount(snapshot.subtotal());
        if (tx.getAmount() == null || tx.getAmount().compareTo(orderAmount) != 0) {
            throw ApiException.conflict("Payment amount does not match the order total. Please contact support.");
        }

        // Ensure current cart still matches the paid snapshot (items, qty, amount) to avoid mismatched fulfillment.
        CheckoutSnapshot current = cartService.createCheckoutSnapshot(uid);
        if (!sameCheckout(snapshot, current)) {
            throw ApiException.conflict("Your cart has changed since payment. Please contact support if payment was captured.");
        }

        // Final stock/price guard at order creation time.
        validateSnapshotAgainstCatalog(snapshot);

        Order order = buildOrder(uid, snapshot, "razorpay", Order.PAYMENT_PAID, request);
        order.setStatus(Order.STATUS_PROCESSING);
        Order saved = persistOrderWithSubOrders(order, snapshot.items(), uid);
        paymentService.attachOrder(razorpayOrderId, uid, saved.getOrderId());
        OrderResponse detail = toDetail(saved, snapshot.items());
        sendPaymentReceipt(uid, tx, detail);
        sendOrderNotifications(saved, detail, false);
        return detail;
    }

    /**
     * Queues the receipt from the committed order + verified transaction.
     * Runs only on the online (verified) path, so failed/cancelled payments
     * never reach it. The email layer is asynchronous and failure-isolated.
     */
    private void sendPaymentReceipt(Integer uid, PaymentTransaction tx, OrderResponse detail) {
        User user = userRepository.findById(uid).orElse(null);
        if (user == null || user.getEmail() == null || user.getEmail().isBlank()) {
            log.warn("Skipping payment receipt for order {}: customer email is unavailable.", detail.orderId());
            return;
        }
        List<PaymentEmailItem> items = detail.items() == null ? List.of() : detail.items().stream()
                .map(i -> new PaymentEmailItem(i.productName(), i.quantity(), i.pricePerUnit(), i.totalPrice()))
                .toList();
        notifications.paymentConfirmed(new PaymentEmailData(
                detail.orderId(),
                uid,
                user.getName(),
                user.getEmail(),
                tx.getRazorpayPaymentId(),
                tx.getVerifiedAt() != null ? tx.getVerifiedAt() : detail.orderDate(),
                "Online payment (Razorpay)",
                items,
                detail.totalAmount(),
                detail.shippingAddress()
        ));
    }

    /**
     * Customer confirmation (COD only; online orders already get a payment
     * receipt) plus one new-order alert per dealer leg. All sends are queued
     * after commit and are best-effort.
     */
    private void sendOrderNotifications(Order order, OrderResponse detail, boolean customerConfirmation) {
        User customer = order.getUserUid() == null
                ? null : userRepository.findById(order.getUserUid()).orElse(null);
        if (customerConfirmation && customer != null
                && customer.getEmail() != null && !customer.getEmail().isBlank()) {
            notifications.orderPlaced(
                    detail.orderId(),
                    customer.getUid(),
                    customer.getName(),
                    customer.getEmail(),
                    detail.paymentMethod(),
                    detail.totalAmount(),
                    detail.shippingAddress(),
                    emailItems(detail.items()));
        }
        if (detail.subOrders() == null || detail.subOrders().isEmpty()) {
            return;
        }
        for (SubOrderResponse leg : detail.subOrders()) {
            Dealer dealer = leg.dealerId() == null
                    ? null : dealerRepository.findById(leg.dealerId()).orElse(null);
            String dealerEmail = dealer == null ? null : dealer.getContactEmail();
            if (dealerEmail == null || dealerEmail.isBlank()) {
                continue;
            }
            notifications.dealerOrderPlaced(
                    leg.subOrderId(),
                    detail.orderId(),
                    leg.dealerName(),
                    dealerEmail,
                    customer == null ? null : customer.getName(),
                    leg.subtotal(),
                    emailItems(leg.items()));
        }
    }

    private List<PaymentEmailItem> emailItems(List<OrderItemResponse> items) {
        if (items == null || items.isEmpty()) {
            return List.of();
        }
        return items.stream()
                .map(i -> new PaymentEmailItem(i.productName(), i.quantity(), i.pricePerUnit(), i.totalPrice()))
                .toList();
    }

    private Order buildOrder(Integer uid, CheckoutSnapshot snapshot, String paymentMethod,
                             String paymentStatus, PlaceOrderRequest request) {
        Order order = new Order();
        order.setUserUid(uid);
        order.setTotalAmount(Money.amount(snapshot.subtotal()));
        order.setSubtotalAmount(Money.amount(snapshot.subtotal()));
        order.setPlatformFee(BigDecimal.ZERO);
        order.setPaymentMethod(paymentMethod);
        order.setPaymentStatus(paymentStatus);
        order.setShippingAddress(request.shipping().toText());
        order.setPrescriptionSnapshot(resolvePrescription(uid, request.prescription()));
        order.setOrderDate(LocalDateTime.now());
        return order;
    }

    /**
     * Resolves the lens-power choice into a self-contained text snapshot. A
     * saved prescription is read from the user's account by id; a new one is
     * taken from the request. The snapshot is stored with the order so later
     * edits to the saved prescription never rewrite order history.
     */
    private String resolvePrescription(Integer uid, PrescriptionSelection selection) {
        if (selection == null) return null;
        String mode = selection.mode() == null ? "none" : selection.mode().trim().toLowerCase();
        if ("saved".equals(mode)) {
            PrescriptionResponse saved = prescriptionService.requireOwnedResponse(uid, selection.prescriptionId());
            return formatSavedSnapshot(saved);
        }
        if ("new".equals(mode)) {
            if (!hasAnyPower(selection)) {
                throw ApiException.badRequest("Enter at least one lens power value, or choose 'No prescription'.");
            }
            requireAxis(selection.rightCyl(), selection.rightAxis(), "right");
            requireAxis(selection.leftCyl(), selection.leftAxis(), "left");
            return formatNewSnapshot(selection);
        }
        return null;
    }

    private boolean hasAnyPower(PrescriptionSelection selection) {
        return selection.rightSph() != null || selection.rightCyl() != null || selection.rightAdd() != null
                || selection.leftSph() != null || selection.leftCyl() != null || selection.leftAdd() != null;
    }

    private void requireAxis(BigDecimal cylinder, Integer axis, String eye) {
        if (cylinder != null && cylinder.compareTo(BigDecimal.ZERO) != 0 && axis == null) {
            throw ApiException.badRequest("Enter the " + eye + " eye axis for the cylinder value.");
        }
    }

    private String formatSavedSnapshot(PrescriptionResponse saved) {
        StringBuilder text = new StringBuilder();
        text.append("Source: saved power \"").append(saved.label())
                .append("\" (#").append(saved.prescriptionId()).append(")\n");
        appendEye(text, "R", saved.rightSph(), saved.rightCyl(), saved.rightAxis(), saved.rightAdd());
        appendEye(text, "L", saved.leftSph(), saved.leftCyl(), saved.leftAxis(), saved.leftAdd());
        appendPdAndNotes(text, saved.pd(), saved.notes());
        return text.toString().trim();
    }

    private String formatNewSnapshot(PrescriptionSelection selection) {
        StringBuilder text = new StringBuilder("Source: new power entered at checkout\n");
        appendEye(text, "R", selection.rightSph(), selection.rightCyl(), selection.rightAxis(), selection.rightAdd());
        appendEye(text, "L", selection.leftSph(), selection.leftCyl(), selection.leftAxis(), selection.leftAdd());
        appendPdAndNotes(text, selection.pd(), selection.notes());
        return text.toString().trim();
    }

    private void appendEye(StringBuilder text, String eye, BigDecimal sph, BigDecimal cyl,
                           Integer axis, BigDecimal addition) {
        text.append(eye).append("  SPH ").append(formatPower(sph))
                .append("  CYL ").append(formatPower(cyl))
                .append("  AXIS ").append(axis == null ? "-" : axis + "\u00b0")
                .append("  ADD ").append(formatPower(addition))
                .append('\n');
    }

    private void appendPdAndNotes(StringBuilder text, BigDecimal pd, String notes) {
        if (pd != null) {
            text.append("PD ").append(pd.stripTrailingZeros().toPlainString()).append(" mm\n");
        }
        if (notes != null && !notes.isBlank()) {
            text.append("Notes: ").append(notes.trim());
        }
    }

    private String formatPower(BigDecimal value) {
        return value == null ? "\u2014" : value.stripTrailingZeros().toPlainString();
    }

    private Order persistOrderWithSubOrders(Order order, List<CheckoutLine> lines, Integer uid) {
        // Resolve seller data for every line in one shot (no N+1).
        Map<Integer, ProductSnapshot> products = productCatalog.snapshots(
                lines.stream().map(CheckoutLine::productId).distinct().toList());
        Map<Integer, Dealer> dealers = loadDealers(products);

        // Reserve stock first to fail fast on race conditions.
        for (CheckoutLine line : lines) {
            productCatalog.reserveStock(line.productId(), line.quantity());
        }

        // Split the checkout into one sub-order per dealer. The splitter also
        // snapshots names, brands, images and commission rates.
        List<SubOrder> subOrders = orderSplitter.split(order, lines, products, dealers);
        order.getSubOrders().addAll(subOrders);

        Order saved = orders.save(order);

        // Timeline rows need the generated sub-order ids, so they are written
        // after the first flush. Best-effort: never fail an order for audit rows.
        for (SubOrder subOrder : saved.getSubOrders()) {
            shipmentEvents.record(subOrder, subOrder.getStatus(), "Order placed", uid);
        }

        cartService.clearMyCart();
        return saved;
    }

    private Map<Integer, Dealer> loadDealers(Map<Integer, ProductSnapshot> products) {
        Set<Integer> dealerIds = new LinkedHashSet<>();
        for (ProductSnapshot snapshot : products.values()) {
            if (snapshot.dealerId() != null) {
                dealerIds.add(snapshot.dealerId());
            }
        }
        Map<Integer, Dealer> dealers = new HashMap<>();
        if (!dealerIds.isEmpty()) {
            dealerRepository.findAllById(dealerIds)
                    .forEach(dealer -> dealers.put(dealer.getDealerId(), dealer));
        }
        return dealers;
    }

    private void validateSnapshotAgainstCatalog(CheckoutSnapshot snapshot) {
        Map<Integer, ProductSnapshot> products = productCatalog.snapshots(
                snapshot.items().stream().map(CheckoutLine::productId).distinct().toList());
        for (CheckoutLine line : snapshot.items()) {
            ProductSnapshot p = products.get(line.productId());
            if (p == null || !p.active()) {
                throw ApiException.conflict("Product '" + line.name() + "' is no longer available.");
            }
            if (p.price() == null || Money.amount(p.price()).compareTo(Money.amount(line.unitPrice())) != 0) {
                throw ApiException.conflict("Product pricing changed for '" + line.name() + "'. Please place a new order.");
            }
            int stock = p.stock() == null ? 0 : p.stock();
            if (stock < line.quantity()) {
                throw ApiException.conflict("Insufficient stock for '" + line.name() + "'.");
            }
        }
    }

    private boolean sameCheckout(CheckoutSnapshot a, CheckoutSnapshot b) {
        if (a == null || b == null) return false;
        if (Money.amount(a.subtotal()).compareTo(Money.amount(b.subtotal())) != 0) return false;
        if (a.items().size() != b.items().size()) return false;
        Map<Integer, CheckoutLine> byProduct = b.items().stream()
                .collect(java.util.stream.Collectors.toMap(CheckoutLine::productId, l -> l, (x, y) -> x));
        for (CheckoutLine line : a.items()) {
            CheckoutLine other = byProduct.get(line.productId());
            if (other == null) return false;
            if (!line.quantity().equals(other.quantity())) return false;
            if (Money.amount(line.unitPrice()).compareTo(Money.amount(other.unitPrice())) != 0) return false;
        }
        return true;
    }

    @Transactional(readOnly = true)
    public List<OrderSummaryResponse> myOrders() {
        Integer uid = CurrentUser.uid();
        return orders.findByUserUidOrderByOrderIdDesc(uid).stream().map(this::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse myOrder(Integer orderId) {
        Integer uid = CurrentUser.uid();
        Order order = orders.findDetailForUser(orderId, uid)
                .orElseThrow(() -> ApiException.notFound("Order not found."));
        return toDetail(order, null);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryResponse> adminOrders(String status, int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        Page<Order> result = (status == null || status.isBlank())
                ? orders.findAllByOrderByOrderIdDesc(pageable)
                : orders.findByStatusOrderByOrderIdDesc(status.trim().toLowerCase(), pageable);
        return PageResponse.from(result.map(this::toSummary));
    }

    @Transactional(readOnly = true)
    public OrderResponse adminOrder(Integer orderId) {
        Order order = orders.findDetailById(orderId)
                .orElseThrow(() -> ApiException.notFound("Order not found."));
        return toDetail(order, null);
    }

    @Transactional
    public OrderResponse adminUpdateStatus(Integer orderId, UpdateOrderStatusRequest request) {
        Order order = orders.findDetailById(orderId)
                .orElseThrow(() -> ApiException.notFound("Order not found."));
        String newStatus = request.status().trim().toLowerCase();
        String oldStatus = order.getStatus() == null ? Order.STATUS_PENDING : order.getStatus();

        if (Order.STATUS_CANCELLED.equals(newStatus) && !Order.STATUS_CANCELLED.equals(oldStatus)) {
            cancelOrder(order, request.cancellationReason() == null ? "Cancelled by administrator." : request.cancellationReason());
        } else {
            order.setStatus(newStatus);
            if (Order.STATUS_DELIVERED.equals(newStatus)) {
                order.setDeliveredAt(LocalDateTime.now());
                if ("cod".equalsIgnoreCase(order.getPaymentMethod()) && Order.PAYMENT_UNPAID.equals(order.getPaymentStatus())) {
                    order.setPaymentStatus(Order.PAYMENT_PAID);
                }
            }
            if (request.trackingNumber() != null) order.setTrackingNumber(trimTo(request.trackingNumber(), 80));
            if (request.carrier() != null) order.setCarrier(trimTo(request.carrier(), 60));
            if (request.cancellationReason() != null) order.setCancellationReason(trimTo(request.cancellationReason(), 255));
        }
        return toDetail(orders.save(order), null);
    }

    @Transactional
    public OrderResponse cancelMyOrder(Integer orderId, String reason) {
        Integer uid = CurrentUser.uid();
        Order order = orders.findDetailForUser(orderId, uid)
                .orElseThrow(() -> ApiException.notFound("Order not found."));
        String status = order.getStatus() == null ? Order.STATUS_PENDING : order.getStatus();
        if (!CANCELLABLE_STATUSES.contains(status)) {
            throw ApiException.conflict("This order can no longer be cancelled.");
        }
        cancelOrder(order, (reason == null || reason.isBlank()) ? "Cancelled by customer." : reason.trim());
        return toDetail(orders.save(order), null);
    }

    private void cancelOrder(Order order, String reason) {
        String old = order.getStatus() == null ? Order.STATUS_PENDING : order.getStatus();
        if (Order.STATUS_CANCELLED.equals(old)) {
            return;
        }
        String safeReason = trimTo(reason, 255);

        // Split orders: cancel each shop's leg and release only its stock.
        if (order.getSubOrders() != null && !order.getSubOrders().isEmpty()) {
            for (SubOrder subOrder : order.getSubOrders()) {
                if (SubOrderStatus.isTerminal(subOrder.getStatus())) {
                    continue;
                }
                if (subOrder.getItems() != null) {
                    for (OrderItem item : subOrder.getItems()) {
                        productCatalog.releaseStock(item.getProductPid(), item.getQuantity());
                    }
                }
                subOrder.setStatus(SubOrderStatus.CANCELLED);
                subOrder.setCancelledAt(LocalDateTime.now());
                subOrder.setCancellationReason(safeReason);
                shipmentEvents.record(subOrder, SubOrderStatus.CANCELLED, safeReason, CurrentUser.uid());
            }
        } else if (order.getItems() != null) {
            // Legacy orders created before order splitting.
            for (OrderItem item : order.getItems()) {
                productCatalog.releaseStock(item.getProductPid(), item.getQuantity());
            }
        }

        order.setStatus(Order.STATUS_CANCELLED);
        order.setCancelledAt(LocalDateTime.now());
        if (Order.PAYMENT_PAID.equals(order.getPaymentStatus())) {
            // The payment was captured. Refunds are processed at the gateway (or manually in
            // test mode); until that is confirmed the payment stays 'paid' and the order
            // records that a refund is outstanding. Admins mark 'refunded' after processing.
            String note = "Refund due for captured payment.";
            safeReason = safeReason == null ? note : trimTo(safeReason + " " + note, 255);
        }
        order.setCancellationReason(safeReason);
    }

    @Transactional
    public OrderResponse adminUpdatePaymentStatus(Integer orderId, UpdatePaymentStatusRequest request) {
        Order order = orders.findDetailById(orderId)
                .orElseThrow(() -> ApiException.notFound("Order not found."));
        String target = request.paymentStatus().trim().toLowerCase();
        String current = order.getPaymentStatus() == null ? Order.PAYMENT_UNPAID : order.getPaymentStatus();

        if (Order.PAYMENT_REFUNDED.equals(target) && !Order.PAYMENT_PAID.equals(current)) {
            throw ApiException.conflict("Only captured (paid) payments can be marked as refunded.");
        }
        if (Order.PAYMENT_PAID.equals(target) && !Order.PAYMENT_UNPAID.equals(current) && !Order.PAYMENT_FAILED.equals(current)) {
            throw ApiException.conflict("This payment cannot be marked as paid from its current state.");
        }
        order.setPaymentStatus(target);
        return toDetail(orders.save(order), null);
    }

    @Transactional(readOnly = true)
    public AdminDashboardResponse dashboard() {
        long totalProducts = productRepository.count();
        long activeProducts = productRepository.count((root, q, cb) -> cb.isTrue(root.get("active")));
        long totalUsers = userRepository.count();
        long totalOrders = orders.count();
        List<TopDealerResponse> topDealers = subOrderRepository
                .topDealers(PageRequest.of(0, 5)).stream()
                .map(this::toTopDealer)
                .toList();
        return new AdminDashboardResponse(
                totalProducts,
                activeProducts,
                totalUsers,
                totalOrders,
                orders.countByStatus(Order.STATUS_PENDING),
                orders.countByStatus(Order.STATUS_PROCESSING),
                orders.countByStatus(Order.STATUS_SHIPPED),
                orders.countByStatus(Order.STATUS_DELIVERED),
                orders.countByStatus(Order.STATUS_CANCELLED),
                Money.amount(orders.sumPaidRevenue()),
                dealerRepository.count(),
                dealerRepository.countByApprovalStatus(DealerStatus.APPROVED),
                dealerRepository.countByApprovalStatus(DealerStatus.PENDING),
                dealerRepository.countByApprovalStatus(DealerStatus.SUSPENDED),
                Money.amount(subOrderRepository.sumMarketplaceGmv()),
                Money.amount(subOrderRepository.sumDeliveredCommission()),
                productRepository.countByTryOnStatus("pending_review"),
                topDealers
        );
    }

    private TopDealerResponse toTopDealer(Object[] row) {
        Integer dealerId = row[0] == null ? null : ((Number) row[0]).intValue();
        String shopName = (String) row[1];
        long legs = row[2] == null ? 0 : ((Number) row[2]).longValue();
        BigDecimal gross = row[3] == null ? BigDecimal.ZERO : (BigDecimal) row[3];
        BigDecimal commission = row[4] == null ? BigDecimal.ZERO : (BigDecimal) row[4];
        Dealer dealer = dealerId == null ? null : dealerRepository.findById(dealerId).orElse(null);
        return new TopDealerResponse(
                dealerId,
                dealer == null ? shopName : dealer.getShopName(),
                dealer == null ? null : dealer.getCity(),
                legs,
                Money.amount(gross),
                Money.amount(commission)
        );
    }

    public OrderSummaryResponse toSummary(Order order) {
        int count = order.getItems() == null ? 0 : order.getItems().size();
        return new OrderSummaryResponse(
                order.getOrderId(),
                Money.amount(order.getTotalAmount()),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getPaymentMethod(),
                order.getOrderDate() != null ? order.getOrderDate() : order.getCreatedAt(),
                count
        );
    }

    public OrderResponse toDetail(Order order, List<CheckoutLine> knownLines) {
        Map<Integer, ProductSnapshot> snapshots = Map.of();
        if (order.getItems() != null && !order.getItems().isEmpty()) {
            List<Integer> pids = order.getItems().stream().map(OrderItem::getProductPid).distinct().toList();
            snapshots = productCatalog.snapshots(pids);
        }
        final Map<Integer, ProductSnapshot> itemSnapshots = snapshots;

        List<OrderItemResponse> itemResponses = new ArrayList<>();
        if (order.getItems() != null) {
            for (OrderItem item : order.getItems()) {
                itemResponses.add(toItemResponse(item, itemSnapshots, knownLines));
            }
        }

        List<SubOrderResponse> subOrderResponses = new ArrayList<>();
        if (order.getSubOrders() != null) {
            for (SubOrder subOrder : order.getSubOrders()) {
                List<OrderItemResponse> legItems = subOrder.getItems() == null
                        ? List.of()
                        : subOrder.getItems().stream()
                                .map(item -> toItemResponse(item, itemSnapshots, knownLines))
                                .toList();
                subOrderResponses.add(new SubOrderResponse(
                        subOrder.getSubOrderId(),
                        subOrder.getDealerId(),
                        subOrder.getDealerName(),
                        subOrder.getStatus(),
                        Money.amount(subOrder.getSubtotal()),
                        subOrder.getTrackingNumber(),
                        subOrder.getCourierPartner(),
                        subOrder.getTrackingUrl(),
                        subOrder.getEstimatedDelivery(),
                        subOrder.getShippedAt(),
                        subOrder.getDeliveredAt(),
                        subOrder.getCancelledAt(),
                        subOrder.getCancellationReason(),
                        legItems,
                        shipmentEvents.timeline(subOrder.getSubOrderId())
                ));
            }
        }

        return new OrderResponse(
                order.getOrderId(),
                order.getUserUid(),
                Money.amount(order.getTotalAmount()),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getPaymentMethod(),
                order.getShippingAddress(),
                order.getPrescriptionSnapshot(),
                order.getTrackingNumber(),
                order.getCarrier(),
                order.getCancellationReason(),
                order.getOrderDate() != null ? order.getOrderDate() : order.getCreatedAt(),
                order.getDeliveredAt(),
                order.getCancelledAt(),
                order.getCreatedAt(),
                itemResponses,
                order.getSubtotalAmount() == null
                        ? Money.amount(order.getTotalAmount())
                        : Money.amount(order.getSubtotalAmount()),
                Money.amount(order.getPlatformFee()),
                subOrderResponses
        );
    }

    private OrderItemResponse toItemResponse(OrderItem item, Map<Integer, ProductSnapshot> snapshots,
                                             List<CheckoutLine> knownLines) {
        ProductSnapshot snap = snapshots.get(item.getProductPid());
        String name = item.getProductNameSnapshot();
        if (name == null || name.isBlank()) {
            name = snap != null ? snap.name() : knownName(knownLines, item.getProductPid());
        }
        String image = item.getImageUrlSnapshot() != null
                ? item.getImageUrlSnapshot()
                : (snap != null ? snap.imageUrl() : knownImage(knownLines, item.getProductPid()));
        String brand = item.getBrandName() != null
                ? item.getBrandName()
                : (snap != null ? snap.brandName() : null);
        return new OrderItemResponse(
                item.getItemId(),
                item.getProductPid(),
                name != null ? name : "Product #" + item.getProductPid(),
                image,
                item.getQuantity(),
                Money.amount(item.getPricePerUnit()),
                Money.amount(item.getTotalPrice()),
                item.getSelectedSize(),
                brand
        );
    }

    private String knownName(List<CheckoutLine> lines, Integer pid) {
        if (lines == null) return null;
        return lines.stream().filter(l -> l.productId().equals(pid)).map(CheckoutLine::name).findFirst().orElse(null);
    }

    private String knownImage(List<CheckoutLine> lines, Integer pid) {
        if (lines == null) return null;
        return lines.stream().filter(l -> l.productId().equals(pid)).map(CheckoutLine::imageUrl).findFirst().orElse(null);
    }

    private String trimTo(String value, int max) {
        if (value == null) return null;
        String v = value.trim();
        if (v.isEmpty()) return null;
        return v.length() <= max ? v : v.substring(0, max);
    }
}
