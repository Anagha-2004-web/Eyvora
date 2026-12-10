package com.eyvora.notification.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/**
 * Audit row for every transactional email the application attempts.
 *
 * <p>{@code dedupeKey} is unique, which is what guarantees "at most one"
 * welcome email per account and one payment receipt per order, even if the
 * triggering flow is retried or executed concurrently.</p>
 */
@Entity
@Table(name = "email_notifications")
@Getter
@Setter
@NoArgsConstructor
public class EmailNotification {

    public static final String STATUS_PENDING = "pending";
    public static final String STATUS_SENT = "sent";
    public static final String STATUS_FAILED = "failed";
    /** Rendered and stored for the demo outbox, but never handed to SMTP. */
    public static final String STATUS_PREVIEW = "preview";

    public static final String TYPE_WELCOME = "welcome";
    public static final String TYPE_PAYMENT = "payment";
    public static final String TYPE_ORDER = "order";
    public static final String TYPE_DEALER_ORDER = "dealer_order";
    public static final String TYPE_SHIPMENT = "shipment";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "notification_id")
    private Long notificationId;

    @Column(name = "dedupe_key", nullable = false, length = 120, unique = true)
    private String dedupeKey;

    @Column(name = "notification_type", nullable = false, length = 30)
    private String notificationType;

    @Column(name = "user_uid")
    private Integer userUid;

    @Column(name = "order_id")
    private Integer orderId;

    @Column(name = "recipient", nullable = false, length = 254)
    private String recipient;

    @Column(name = "subject", length = 200)
    private String subject;

    @Column(name = "body_html", columnDefinition = "mediumtext")
    private String bodyHtml;

    @Column(name = "status", nullable = false, length = 20)
    private String status = STATUS_PENDING;

    @Column(name = "attempts", nullable = false)
    private int attempts = 0;

    @Column(name = "last_error", length = 300)
    private String lastError;

    @Column(name = "sent_at")
    private LocalDateTime sentAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
