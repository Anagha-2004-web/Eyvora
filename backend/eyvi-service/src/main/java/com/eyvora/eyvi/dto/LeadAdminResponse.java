package com.eyvora.eyvi.dto;

import java.time.LocalDateTime;

/** Admin view of a captured lead. */
public record LeadAdminResponse(
        Long leadId,
        String reference,
        Integer userUid,
        String interest,
        String purpose,
        String countryCode,
        String whatsappNumber,
        String status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
