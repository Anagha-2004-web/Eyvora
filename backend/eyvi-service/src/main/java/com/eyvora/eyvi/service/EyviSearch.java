package com.eyvora.eyvi.service;

import java.math.BigDecimal;
import java.util.List;

/** Normalised shopping intent handed to {@link RecommendationService}. */
public record EyviSearch(
        String category,
        String faceShape,
        String query,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        boolean lightweight,
        boolean office,
        boolean oversized,
        List<Integer> excludeIds,
        int limit
) {
    public List<Integer> safeExcludeIds() {
        return excludeIds == null ? List.of() : excludeIds;
    }
}
