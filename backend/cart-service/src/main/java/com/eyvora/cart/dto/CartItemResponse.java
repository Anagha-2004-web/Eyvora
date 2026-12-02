package com.eyvora.cart.dto;

import java.math.BigDecimal;

public record CartItemResponse(
        Integer cartId,
        Integer productId,
        String name,
        String imageUrl,
        BigDecimal unitPrice,
        Integer quantity,
        BigDecimal lineTotal,
        Integer availableStock,
        boolean active,
        boolean purchasable,
        boolean priceAvailable,
        boolean inStock,
        String issue,
        String selectedSize
) {
}
