package com.eyvora.payment.dto;

import java.math.BigDecimal;

public record PaymentStatusResponse(
        Long txnId,
        Integer orderId,
        String status,
        String method,
        BigDecimal amount,
        String currency,
        String razorpayOrderId,
        String razorpayPaymentId,
        Boolean signatureVerified
) {
}
