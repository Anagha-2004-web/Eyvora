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
        ProductSpecResponse spec,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
