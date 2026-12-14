package com.eyvora.eyvi.dto;

import java.time.LocalDateTime;

/** Admin view of a stored contact message. */
public record SupportContactResponse(
        Long contactId,
        String reference,
        Integer userUid,
        String fullName,
        String email,
        String phone,
        String category,
        String message,
        String status,
        String adminNote,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
