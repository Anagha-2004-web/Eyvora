package com.eyvora.notification.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Everything the payment receipt needs, read from the committed order and the
 * verified payment transaction (never from the browser).
 */
public record PaymentEmailData(
        Integer orderId,
        Integer userUid,
        String customerName,
        String email,
        String razorpayPaymentId,
        java.time.LocalDateTime paidAt,
        String paymentMethod,
        List<PaymentEmailItem> items,
        BigDecimal totalAmount,
        String shippingAddress
) {
}
