package com.eyvora.eyvi.dto;

import java.math.BigDecimal;

public record CartLine(
        Integer cartId,
        Integer productId,
        String name,
        String imageUrl,
        BigDecimal unitPrice,
        Integer quantity,
        BigDecimal lineTotal,
        String selectedSize,
        String issue
) {
}
