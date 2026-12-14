package com.eyvora.eyvi.dto;

import java.util.List;

/**
 * Small, client-owned conversation context. Eyvi never stores chat history on
 * the server; the browser sends only what it needs for the next turn.
 */
public record ChatContext(
        String faceShape,
        String pageUrl,
        String lastIntent,
        List<Integer> seenProductIds,
        Integer pendingProductId
) {
    public List<Integer> safeSeenProductIds() {
        return seenProductIds == null ? List.of() : seenProductIds;
    }
}
