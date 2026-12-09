package com.eyvora.product.dto;

import java.math.BigDecimal;

public record ProductSummaryResponse(
        Integer pid,
        String name,
        Integer categoryId,
        String categoryName,
        Integer brandId,
        String brandName,
        Integer dealerId,
        String dealerName,
        String dealerCity,
        BigDecimal price,
        BigDecimal compareAtPrice,
        Integer stock,
        String imageUrl,
        Boolean active,
        Boolean featured,
        boolean purchasable,
        boolean priceAvailable,
        boolean inStock,
        String frameShape,
        String frameColor,
        String frameSize,
        String tryOnAssetUrl,
        String tryOnStatus
) {
}
