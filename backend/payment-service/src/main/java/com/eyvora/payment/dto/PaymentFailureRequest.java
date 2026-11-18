package com.eyvora.payment.dto;

import jakarta.validation.constraints.NotBlank;

public record PaymentFailureRequest(
        @NotBlank(message = "Razorpay order id is required")
        String razorpayOrderId,
        String reason,
        String code
) {
}
