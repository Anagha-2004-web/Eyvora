package com.eyvora.cart.dto;

import java.math.BigDecimal;

public record CheckoutLine(
        Integer cartId,
        Integer productId,
        String name,
        String imageUrl,
        BigDecimal unitPrice,
        Integer quantity,
        BigDecimal lineTotal,
        String selectedSize
) {
}
