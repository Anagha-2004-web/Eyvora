package com.eyvora.order.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record OrderSummaryResponse(
        Integer orderId,
        BigDecimal totalAmount,
        String status,
        String paymentStatus,
        String paymentMethod,
        LocalDateTime orderDate,
        int itemCount
) {
}
