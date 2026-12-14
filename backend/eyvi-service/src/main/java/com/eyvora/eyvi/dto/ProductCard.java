package com.eyvora.eyvi.dto;

import java.math.BigDecimal;

/**
 * A real product from the Eyvora catalogue, shaped for the chat UI. Every
 * value comes from the product service; nothing is invented.
 */
public record ProductCard(
        Integer pid,
        String name,
        String categoryName,
        String dealerName,
        BigDecimal price,
        boolean priceAvailable,
        boolean inStock,
        String imageUrl,
        String description,
        String frameShape,
        String frameSize,
        String rationale,
        String tryOnAssetUrl,
        boolean tryOnReady
) {
}
