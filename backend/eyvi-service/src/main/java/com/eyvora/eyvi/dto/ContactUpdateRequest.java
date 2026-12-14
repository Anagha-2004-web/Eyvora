package com.eyvora.eyvi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Admin triage update for a contact message. */
public record ContactUpdateRequest(
        @NotBlank(message = "Status is required.")
        String status,

        @Size(max = 500, message = "Internal note must be 500 characters or fewer.")
        String adminNote
) {
}
