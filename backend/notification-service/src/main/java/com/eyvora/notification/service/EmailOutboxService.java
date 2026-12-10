package com.eyvora.notification.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.notification.dto.EmailOutboxResponse;
import com.eyvora.notification.dto.EmailOutboxSummaryResponse;
import com.eyvora.notification.entity.EmailNotification;
import com.eyvora.notification.repository.EmailNotificationRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-only view over {@code email_notifications} for the demo outbox.
 *
 * <p>Every transactional email is rendered and stored before a send is
 * attempted. When SMTP is disabled the row is kept with {@code status=preview},
 * so the super admin can still show what the customer or dealer would receive.</p>
 */
@Service
public class EmailOutboxService {

    private final EmailNotificationRepository notifications;

    public EmailOutboxService(EmailNotificationRepository notifications) {
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public PageResponse<EmailOutboxSummaryResponse> list(String status, String type, int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return PageResponse.from(notifications.search(normalize(status), normalize(type), pageable)
                .map(this::toSummary));
    }

    @Transactional(readOnly = true)
    public EmailOutboxResponse get(Long notificationId) {
        EmailNotification record = notifications.findById(notificationId)
                .orElseThrow(() -> ApiException.notFound("Email not found."));
        return new EmailOutboxResponse(
                record.getNotificationId(),
                record.getNotificationType(),
                record.getUserUid(),
                record.getOrderId(),
                record.getRecipient(),
                record.getSubject(),
                record.getStatus(),
                record.getAttempts(),
                record.getLastError(),
                record.getSentAt(),
                record.getCreatedAt(),
                record.getBodyHtml()
        );
    }

    private EmailOutboxSummaryResponse toSummary(EmailNotification record) {
        return new EmailOutboxSummaryResponse(
                record.getNotificationId(),
                record.getNotificationType(),
                record.getUserUid(),
                record.getOrderId(),
                record.getRecipient(),
                record.getSubject(),
                record.getStatus(),
                record.getAttempts(),
                record.getLastError(),
                record.getSentAt(),
                record.getCreatedAt()
        );
    }

    private String normalize(String value) {
        return (value == null || value.isBlank()) ? null : value.trim().toLowerCase();
    }
}
