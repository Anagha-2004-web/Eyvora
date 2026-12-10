package com.eyvora.dealer.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Approve, reject, suspend or re-open a dealer shop.
 *
 * <p>{@code reason} is required for {@code rejected} and {@code suspended} and
 * is shown back to the shop owner in the dealer profile.</p>
 */
public record UpdateDealerApprovalRequest(
        @NotBlank(message = "A target status is required.")
        String status,
        @Size(max = 255, message = "Reason must be 255 characters or fewer.")
        String reason
) {
}
