package com.eyvora.notification.dto;

import java.time.LocalDateTime;

/** Full outbox row, including the stored HTML body for the preview pane. */
public record EmailOutboxResponse(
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
        LocalDateTime createdAt,
        String bodyHtml
) {
}
