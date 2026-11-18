package com.eyvora.payment.dto;

public record PreparePaymentRequest(
        // reserved for future: selected address, coupon etc.
        String note
) {
}
