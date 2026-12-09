package com.eyvora.product.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record ProductResponse(
        Integer pid,
        String name,
        String description,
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
        List<String> gallery,
        List<ProductImageResponse> imageRecords,
        Boolean active,
        Boolean featured,
        boolean purchasable,
        boolean priceAvailable,
        boolean inStock,
        String tryOnAssetUrl,
        String tryOnStatus,
        ProductSpecResponse spec,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
