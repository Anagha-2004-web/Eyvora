package com.eyvora.eyvi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Multi-step lead form payload. All answers are required. */
public record LeadRequest(
        @NotBlank(message = "Please choose what you are looking for.")
        @Size(max = 30)
        String interest,

        @NotBlank(message = "Please choose what it is for.")
        @Size(max = 30)
        String purpose,

        @NotBlank(message = "Please choose a country code.")
        @Pattern(regexp = "^\\+?[0-9]{1,4}$", message = "Please enter a valid country code.")
        String countryCode,

        @NotBlank(message = "Please enter your WhatsApp number.")
        @Pattern(regexp = "^[0-9\\s\\-]{7,20}$", message = "WhatsApp number must be 7-15 digits.")
        String whatsappNumber
) {
}
