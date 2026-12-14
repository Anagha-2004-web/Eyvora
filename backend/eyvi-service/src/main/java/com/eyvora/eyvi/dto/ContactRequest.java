package com.eyvora.eyvi.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Contact Us form payload. Validation runs server-side as well as in the UI. */
public record ContactRequest(
        @NotBlank(message = "Please enter your full name.")
        @Size(max = 120, message = "Name must be 120 characters or fewer.")
        String fullName,

        @NotBlank(message = "Please enter your email address.")
        @Email(message = "Please enter a valid email address.")
        @Size(max = 254, message = "Email must be 254 characters or fewer.")
        String email,

        @Pattern(
                regexp = "^$|^[0-9+()\\-\\s]{7,20}$",
                message = "Please enter a valid phone number (7-15 digits)."
        )
        String phone,

        @NotBlank(message = "Please choose a subject.")
        @Size(max = 40, message = "Subject is too long.")
        String category,

        @NotBlank(message = "Please tell us how we can help.")
        @Size(min = 10, max = 2000, message = "Message must be between 10 and 2000 characters.")
        String message
) {
}
