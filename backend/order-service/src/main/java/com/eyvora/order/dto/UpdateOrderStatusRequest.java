package com.eyvora.order.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdateOrderStatusRequest(
        @NotBlank
        @Pattern(regexp = "pending|processing|shipped|delivered|cancelled", message = "Invalid status")
        String status,
        String trackingNumber,
        String carrier,
        String cancellationReason
) {
}
