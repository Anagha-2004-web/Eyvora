package com.eyvora.payment.dto;

import java.math.BigDecimal;

public record PreparePaymentResponse(
        Long txnId,
        String keyId,
        String razorpayOrderId,
        BigDecimal amount,
        String currency,
        String status,
        String name,
        String description
) {
}
