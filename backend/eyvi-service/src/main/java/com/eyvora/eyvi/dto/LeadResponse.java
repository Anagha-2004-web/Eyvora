package com.eyvora.eyvi.dto;

/**
 * Result of a lead submission. {@code duplicate} is true when the same lead
 * was already stored inside the dedupe window; the original reference is
 * returned instead of creating a second row.
 */
public record LeadResponse(
        String reference,
        boolean duplicate,
        String status,
        String message
) {
}
