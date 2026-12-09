package com.eyvora.product.dto;

public record BrandResponse(
        Integer brandId,
        String name,
        String slug,
        String logoUrl
) {
}
