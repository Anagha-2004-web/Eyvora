package com.eyvora.order.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * Admin-only correction/confirmation of an order's payment state.
 * Use 'refunded' only after the refund has actually been processed at the gateway.
 */
public record UpdatePaymentStatusRequest(
        @NotBlank
        @Pattern(regexp = "unpaid|paid|failed|refunded", message = "Invalid payment status")
        String paymentStatus
) {
}
