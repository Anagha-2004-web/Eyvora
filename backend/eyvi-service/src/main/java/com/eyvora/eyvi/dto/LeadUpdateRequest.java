package com.eyvora.eyvi.dto;

import jakarta.validation.constraints.NotBlank;

/** Admin status update for a lead. */
public record LeadUpdateRequest(
        @NotBlank(message = "Status is required.")
        String status
) {
}
