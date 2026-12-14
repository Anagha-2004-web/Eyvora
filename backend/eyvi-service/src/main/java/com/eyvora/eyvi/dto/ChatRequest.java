package com.eyvora.eyvi.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChatRequest(
        @NotBlank(message = "A message is required.")
        @Size(max = 1000, message = "Message must be 1000 characters or fewer.")
        String message,

        @Size(max = 80, message = "Session id is too long.")
        String sessionId,

        @Valid
        ChatContext context
) {
}
