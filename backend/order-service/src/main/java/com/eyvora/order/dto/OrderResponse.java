package com.eyvora.order.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
        Integer orderId,
        Integer userUid,
        BigDecimal totalAmount,
        String status,
        String paymentStatus,
        String paymentMethod,
        String shippingAddress,
        String prescriptionSnapshot,
        String trackingNumber,
        String carrier,
        String cancellationReason,
        LocalDateTime orderDate,
        LocalDateTime deliveredAt,
        LocalDateTime cancelledAt,
        LocalDateTime createdAt,
        List<OrderItemResponse> items,
        BigDecimal subtotalAmount,
        BigDecimal platformFee,
        List<SubOrderResponse> subOrders
) {
}
