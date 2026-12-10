package com.eyvora.order.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.common.util.Money;
import com.eyvora.dealer.context.DealerContext;
import com.eyvora.notification.service.EmailNotificationService;
import com.eyvora.order.dto.DealerStatsResponse;
import com.eyvora.order.dto.DealerSubOrderResponse;
import com.eyvora.order.dto.OrderItemResponse;
import com.eyvora.order.dto.UpdateSubOrderStatusRequest;
import com.eyvora.order.entity.Order;
import com.eyvora.order.entity.OrderItem;
import com.eyvora.order.entity.SubOrder;
import com.eyvora.order.entity.SubOrderStatus;
import com.eyvora.order.repository.OrderRepository;
import com.eyvora.order.repository.SubOrderRepository;
import com.eyvora.order.util.TrackingLinks;
import com.eyvora.product.catalog.ProductCatalog;
import com.eyvora.product.repository.ProductRepository;
import com.eyvora.user.entity.User;
import com.eyvora.user.repository.UserRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dealer-scoped fulfilment. Every query is filtered by the dealer id resolved
 * from the signed-in account, so a shop can only ever see and move its own
 * shipments.
 */
@Service
public class DealerOrderService {

    private final SubOrderRepository subOrders;
    private final OrderRepository orders;
    private final DealerContext dealerContext;
    private final ShipmentEventService shipmentEvents;
    private final ProductCatalog productCatalog;
    private final ProductRepository products;
    private final UserRepository users;
    private final EmailNotificationService notifications;

    public DealerOrderService(SubOrderRepository subOrders,
                              OrderRepository orders,
                              DealerContext dealerContext,
                              ShipmentEventService shipmentEvents,
                              ProductCatalog productCatalog,
                              ProductRepository products,
                              UserRepository users,
                              EmailNotificationService notifications) {
        this.subOrders = subOrders;
        this.orders = orders;
        this.dealerContext = dealerContext;
        this.shipmentEvents = shipmentEvents;
        this.productCatalog = productCatalog;
        this.products = products;
        this.users = users;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public DealerStatsResponse stats() {
        Integer dealerId = dealerContext.requireDealer().getDealerId();
        long delivered = subOrders.countByDealerIdAndStatus(dealerId, SubOrderStatus.DELIVERED);
        long cancelled = subOrders.countByDealerIdAndStatus(dealerId, SubOrderStatus.CANCELLED);
        long pending = subOrders.countByDealerIdAndStatusIn(dealerId, List.of(
                SubOrderStatus.PENDING, SubOrderStatus.CONFIRMED, SubOrderStatus.PACKED));
        long shipped = subOrders.countByDealerIdAndStatusIn(dealerId, List.of(
                SubOrderStatus.SHIPPED, SubOrderStatus.OUT_FOR_DELIVERY));
        BigDecimal gross = Money.amount(subOrders.sumDeliveredSubtotal(dealerId));
        BigDecimal net = Money.amount(subOrders.sumDeliveredEarnings(dealerId));
        return new DealerStatsResponse(
                products.countByDealerId(dealerId),
                products.countByDealerIdAndActiveTrue(dealerId),
                products.countByDealerIdAndStockLessThanEqual(dealerId, 3),
                subOrders.countByDealerId(dealerId),
                pending,
                shipped,
                delivered,
                cancelled,
                gross,
                net,
                Money.amount(gross.subtract(net)),
                subOrders.findTop5ByDealerIdOrderBySubOrderIdDesc(dealerId).stream()
                        .map(this::toResponse)
                        .toList()
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<DealerSubOrderResponse> mySubOrders(String status, int page, int size) {
        Integer dealerId = dealerContext.requireApprovedDealerId();
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        Page<SubOrder> result = (status == null || status.isBlank())
                ? subOrders.findByDealerIdOrderBySubOrderIdDesc(dealerId, pageable)
                : subOrders.findByDealerIdAndStatusOrderBySubOrderIdDesc(
                        dealerId, status.trim().toLowerCase(), pageable);
        return PageResponse.from(result.map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public DealerSubOrderResponse mySubOrder(Integer subOrderId) {
        Integer dealerId = dealerContext.requireApprovedDealerId();
        SubOrder subOrder = subOrders.findBySubOrderIdAndDealerId(subOrderId, dealerId)
                .orElseThrow(() -> ApiException.notFound("Shipment not found."));
        return toResponse(subOrder);
    }

    @Transactional
    public DealerSubOrderResponse updateStatus(Integer subOrderId, UpdateSubOrderStatusRequest request) {
        Integer dealerId = dealerContext.requireApprovedDealerId();
        SubOrder subOrder = subOrders.findBySubOrderIdAndDealerId(subOrderId, dealerId)
                .orElseThrow(() -> ApiException.notFound("Shipment not found."));

        String from = subOrder.getStatus() == null ? SubOrderStatus.PENDING : subOrder.getStatus().trim().toLowerCase();
        String to = request.status() == null ? "" : request.status().trim().toLowerCase();
        SubOrderStatus.requireTransition(from, to);

        Order parent = subOrder.getOrder();
        String note = request.note();

        if (SubOrderStatus.SHIPPED.equals(to)) {
            String courier = requireText(request.courierPartner(),
                    "Choose a courier partner before marking this shipment shipped.");
            String tracking = requireText(request.trackingNumber(),
                    "Enter the tracking (AWB) number before marking this shipment shipped.");
            subOrder.setCourierPartner(trimTo(courier, 60));
            subOrder.setTrackingNumber(trimTo(tracking, 80));
            subOrder.setTrackingUrl(TrackingLinks.build(courier, tracking));
            subOrder.setEstimatedDelivery(request.estimatedDelivery() != null
                    ? request.estimatedDelivery()
                    : LocalDate.now().plusDays(5));
            subOrder.setShippedAt(LocalDateTime.now());
            if (note == null || note.isBlank()) {
                note = "Handed to " + courier.trim() + " (" + tracking.trim() + ")";
            }
        }

        if (SubOrderStatus.DELIVERED.equals(to)) {
            subOrder.setDeliveredAt(LocalDateTime.now());
        }

        if (SubOrderStatus.CANCELLED.equals(to)) {
            String reason = requireText(request.cancellationReason(),
                    "A cancellation reason is required.");
            subOrder.setCancelledAt(LocalDateTime.now());
            subOrder.setCancellationReason(trimTo(reason, 255));
            // Release only this shop's stock; another dealer's leg is untouched.
            for (OrderItem item : subOrder.getItems()) {
                productCatalog.releaseStock(item.getProductPid(), item.getQuantity());
            }
        }

        subOrder.setStatus(to);

        if (parent != null) {
            if (parent.getSubOrders() != null && !parent.getSubOrders().isEmpty()) {
                parent.setStatus(OrderSplitter.deriveParentStatus(parent.getSubOrders()));
            }
            if (Order.STATUS_DELIVERED.equals(parent.getStatus())) {
                parent.setDeliveredAt(LocalDateTime.now());
                if ("cod".equalsIgnoreCase(parent.getPaymentMethod())
                        && Order.PAYMENT_UNPAID.equals(parent.getPaymentStatus())) {
                    parent.setPaymentStatus(Order.PAYMENT_PAID);
                }
            }
            orders.save(parent);
        }

        subOrders.save(subOrder);
        shipmentEvents.record(subOrder, to, note, CurrentUser.uid());

        if (SubOrderStatus.SHIPPED.equals(to) && parent != null && parent.getUserUid() != null) {
            User customer = users.findById(parent.getUserUid()).orElse(null);
            if (customer != null && customer.getEmail() != null && !customer.getEmail().isBlank()) {
                notifications.shipmentDispatched(
                        subOrder.getSubOrderId(),
                        parent.getOrderId(),
                        customer.getUid(),
                        customer.getName(),
                        customer.getEmail(),
                        subOrder.getDealerName(),
                        subOrder.getCourierPartner(),
                        subOrder.getTrackingNumber(),
                        subOrder.getTrackingUrl(),
                        subOrder.getEstimatedDelivery());
            }
        }
        return toResponse(subOrder);
    }

    private DealerSubOrderResponse toResponse(SubOrder subOrder) {
        Order order = subOrder.getOrder();
        User customer = order == null || order.getUserUid() == null
                ? null
                : users.findById(order.getUserUid()).orElse(null);
        return new DealerSubOrderResponse(
                subOrder.getSubOrderId(),
                order == null ? null : order.getOrderId(),
                subOrder.getDealerId(),
                subOrder.getDealerName(),
                subOrder.getStatus(),
                customer == null ? null : customer.getName(),
                customer == null ? null : customer.getPhoneNumber(),
                Money.amount(subOrder.getSubtotal()),
                Money.amount(subOrder.getCommissionRate()),
                Money.amount(subOrder.getCommissionAmount()),
                Money.amount(subOrder.getDealerEarning()),
                subOrder.getTrackingNumber(),
                subOrder.getCourierPartner(),
                subOrder.getTrackingUrl(),
                subOrder.getEstimatedDelivery(),
                subOrder.getShippedAt(),
                subOrder.getDeliveredAt(),
                subOrder.getCancelledAt(),
                subOrder.getCancellationReason(),
                order == null ? null : (order.getOrderDate() != null ? order.getOrderDate() : order.getCreatedAt()),
                order == null ? null : order.getPaymentStatus(),
                order == null ? null : order.getPaymentMethod(),
                order == null ? null : order.getShippingAddress(),
                order == null ? null : order.getPrescriptionSnapshot(),
                subOrder.getItems().stream().map(this::toItem).toList(),
                shipmentEvents.timeline(subOrder.getSubOrderId())
        );
    }

    private OrderItemResponse toItem(OrderItem item) {
        String name = item.getProductNameSnapshot() == null
                ? "Product #" + item.getProductPid()
                : item.getProductNameSnapshot();
        return new OrderItemResponse(
                item.getItemId(),
                item.getProductPid(),
                name,
                item.getImageUrlSnapshot(),
                item.getQuantity(),
                Money.amount(item.getPricePerUnit()),
                Money.amount(item.getTotalPrice()),
                item.getSelectedSize(),
                item.getBrandName()
        );
    }

    private String requireText(String value, String message) {
        if (value == null || value.isBlank()) {
            throw ApiException.badRequest(message);
        }
        return value.trim();
    }

    private String trimTo(String value, int max) {
        if (value == null) return null;
        String v = value.trim();
        if (v.isEmpty()) return null;
        return v.length() <= max ? v : v.substring(0, max);
    }
}
