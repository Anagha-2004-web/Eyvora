package com.eyvora.eyvi.dto;

/**
 * Result of a Contact Us submission. {@code duplicate} is true when the same
 * message was already stored inside the dedupe window; the original reference
 * is returned instead of creating a second ticket.
 */
public record ContactResponse(
        String reference,
        boolean duplicate,
        String status,
        String message
) {
}
