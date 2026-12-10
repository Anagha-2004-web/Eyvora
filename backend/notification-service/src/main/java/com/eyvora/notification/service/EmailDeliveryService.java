package com.eyvora.notification.service;

import com.eyvora.notification.config.MailSettings;
import com.eyvora.notification.entity.EmailNotification;
import com.eyvora.notification.repository.EmailNotificationRepository;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * Actual SMTP delivery. Runs on a dedicated executor and never lets an email
 * problem escape into the caller's transaction.
 */
@Service
public class EmailDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(EmailDeliveryService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final MailSettings settings;
    private final EmailNotificationRepository notifications;

    public EmailDeliveryService(ObjectProvider<JavaMailSender> mailSenderProvider,
                                MailSettings settings,
                                EmailNotificationRepository notifications) {
        this.mailSenderProvider = mailSenderProvider;
        this.settings = settings;
        this.notifications = notifications;
    }

    @Async("emailTaskExecutor")
    public void deliver(String type, String dedupeKey, Integer userUid, Integer orderId,
                        String recipient, String subject, String html) {
        String to = recipient == null ? "" : recipient.trim();
        if (!looksLikeEmail(to)) {
            log.warn("Skipping {} notification: recipient address is missing or invalid.", type);
            return;
        }

        EmailNotification record = new EmailNotification();
        record.setNotificationType(type);
        record.setDedupeKey(dedupeKey);
        record.setUserUid(userUid);
        record.setOrderId(orderId);
        record.setRecipient(truncate(to, 254));
        record.setSubject(truncate(subject, 200));
        record.setBodyHtml(html);
        record.setStatus(EmailNotification.STATUS_PENDING);
        record.setAttempts(1);
        try {
            record = notifications.saveAndFlush(record);
        } catch (DataIntegrityViolationException duplicate) {
            log.info("Skipping duplicate {} notification ({}).", type, dedupeKey);
            return;
        } catch (Exception e) {
            log.warn("Could not record {} notification: {}", type, safeMessage(e));
            return;
        }

        if (!settings.isEnabled()) {
            // Demo mode: keep the fully rendered email so a super admin can
            // inspect every message from the Email Outbox even with no SMTP.
            finish(record, EmailNotification.STATUS_PREVIEW, "Mail is disabled; stored for admin preview.");
            log.debug("Mail is disabled; stored {} notification as a preview.", type);
            return;
        }

        try {
            JavaMailSender sender = mailSenderProvider.getIfAvailable();
            if (sender == null) {
                finish(record, EmailNotification.STATUS_FAILED, "Mail sender is not configured.");
                log.warn("Skipping {} notification: no JavaMailSender bean is available.", type);
                return;
            }
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(new InternetAddress(settings.fromAddress(), settings.fromName(), "UTF-8"));
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            sender.send(message);
            finish(record, EmailNotification.STATUS_SENT, null);
            log.info("Sent {} notification to {}", type, maskEmail(to));
        } catch (Exception e) {
            // SMTP timeout, auth failure, invalid recipient, server error: the
            // order/payment/registration is already committed and stays intact.
            finish(record, EmailNotification.STATUS_FAILED, safeMessage(e));
            log.warn("Failed to send {} notification to {}: {}", type, maskEmail(to), safeMessage(e));
            log.debug("Mail failure detail", e);
        }
    }

    private void finish(EmailNotification record, String status, String error) {
        try {
            record.setStatus(status);
            record.setLastError(truncate(error, 300));
            if (EmailNotification.STATUS_SENT.equals(status)) {
                record.setSentAt(LocalDateTime.now());
            }
            notifications.save(record);
        } catch (Exception e) {
            log.warn("Could not update notification audit row: {}", safeMessage(e));
        }
    }

    private boolean looksLikeEmail(String value) {
        int at = value.indexOf('@');
        return at > 0 && at < value.length() - 1 && !value.contains(" ") && value.length() <= 254;
    }

    private String maskEmail(String email) {
        int at = email.indexOf('@');
        if (at <= 0) return "***";
        return email.charAt(0) + "***" + email.substring(at);
    }

    private String safeMessage(Throwable e) {
        String message = e.getMessage();
        if (message == null || message.isBlank()) {
            return e.getClass().getSimpleName();
        }
        return truncate(e.getClass().getSimpleName() + ": " + message.replaceAll("[\\r\\n]+", " ").trim(), 300);
    }

    private String truncate(String value, int max) {
        if (value == null) return null;
        return value.length() <= max ? value : value.substring(0, max);
    }
}
