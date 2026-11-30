package com.eyvora.notification.dto;

import java.math.BigDecimal;

public record PaymentEmailItem(
        String name,
        Integer quantity,
        BigDecimal unitPrice,
        BigDecimal lineTotal
) {
}
