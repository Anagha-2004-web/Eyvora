package com.eyvora.order.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record PlaceOrderRequest(
        @NotBlank(message = "Payment method is required")
        @Pattern(regexp = "cod|razorpay", message = "Payment method must be cod or razorpay")
        String paymentMethod,

        String razorpayOrderId,

        @NotNull(message = "Shipping details are required")
        @Valid
        ShippingRequest shipping,

        @Valid
        PrescriptionSelection prescription,

        String notes
) {
}
