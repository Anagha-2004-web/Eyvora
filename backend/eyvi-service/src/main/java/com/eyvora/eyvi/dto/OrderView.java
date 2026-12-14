package com.eyvora.eyvi.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderView(
        Integer orderId,
        BigDecimal totalAmount,
        String status,
        String paymentStatus,
        String paymentMethod,
        LocalDateTime orderDate,
        int itemCount,
        String shippingAddress,
        String cancellationReason,
        List<OrderLine> items,
        List<ShipmentView> shipments
) {
}
