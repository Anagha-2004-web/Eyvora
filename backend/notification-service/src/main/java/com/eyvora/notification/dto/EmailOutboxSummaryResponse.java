package com.eyvora.notification.dto;

import java.time.LocalDateTime;

/** Row shown in the super-admin Email Outbox list. */
public record EmailOutboxSummaryResponse(
        Long notificationId,
        String type,
        Integer userUid,
        Integer orderId,
        String recipient,
        String subject,
        String status,
        int attempts,
        String lastError,
        LocalDateTime sentAt,
        LocalDateTime createdAt
) {
}
