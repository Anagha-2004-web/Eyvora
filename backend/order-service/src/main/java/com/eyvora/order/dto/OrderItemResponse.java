package com.eyvora.order.dto;

import java.math.BigDecimal;

public record OrderItemResponse(
        Integer itemId,
        Integer productId,
        String productName,
        String imageUrl,
        Integer quantity,
        BigDecimal pricePerUnit,
        BigDecimal totalPrice,
        String selectedSize,
        String brandName
) {
}
