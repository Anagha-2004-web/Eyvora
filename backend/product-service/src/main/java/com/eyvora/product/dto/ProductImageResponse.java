package com.eyvora.product.dto;

public record ProductImageResponse(
        Integer imageId,
        String imageUrl,
        String altText,
        Integer sortOrder
) {
}
