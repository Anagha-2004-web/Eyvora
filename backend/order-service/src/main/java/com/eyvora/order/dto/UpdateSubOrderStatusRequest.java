package com.eyvora.order.dto;

import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

/**
 * Dealer fulfilment update. Courier and tracking are required by the service
 * when the target status is {@code shipped}; cancellation requires a reason.
 */
public record UpdateSubOrderStatusRequest(
        @NotBlank(message = "Status is required")
        String status,

        String courierPartner,

        String trackingNumber,

        LocalDate estimatedDelivery,

        String cancellationReason,

        String note
) {
}
