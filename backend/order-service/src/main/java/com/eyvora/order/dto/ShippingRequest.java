package com.eyvora.order.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShippingRequest(
        @NotBlank(message = "Full name is required")
        @Size(max = 100, message = "Name is too long")
        String fullName,

        @NotBlank(message = "Phone number is required")
        @Size(max = 20, message = "Phone number is too long")
        String phone,

        @NotBlank(message = "Address line is required")
        @Size(max = 255, message = "Address is too long")
        String addressLine1,

        @Size(max = 255, message = "Address is too long")
        String addressLine2,

        @NotBlank(message = "City is required")
        @Size(max = 80, message = "City is too long")
        String city,

        @NotBlank(message = "State is required")
        @Size(max = 80, message = "State is too long")
        String state,

        @NotBlank(message = "PIN code is required")
        @Size(max = 10, message = "PIN code is too long")
        String pincode
) {
    public String toText() {
        StringBuilder sb = new StringBuilder();
        sb.append(fullName).append("\n");
        sb.append(phone).append("\n");
        sb.append(addressLine1);
        if (addressLine2 != null && !addressLine2.isBlank()) {
            sb.append(", ").append(addressLine2.trim());
        }
        sb.append("\n").append(city).append(", ").append(state).append(" - ").append(pincode);
        return sb.toString();
    }
}
