package com.eyvora.eyvi.dto;

import java.math.BigDecimal;

public record OrderLine(
        String productName,
        Integer quantity,
        BigDecimal pricePerUnit,
        BigDecimal totalPrice,
        String selectedSize,
        String imageUrl
) {
}
