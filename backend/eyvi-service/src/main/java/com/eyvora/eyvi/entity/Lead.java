package com.eyvora.eyvi.entity;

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
 * A lead captured by the multi-step WhatsApp form.
 *
 * <p>{@code dedupeKey} is unique and bucketed, so the same WhatsApp number and
 * answers cannot create duplicate leads within the dedupe window.</p>
 */
@Entity
@Table(name = "leads")
@Getter
@Setter
@NoArgsConstructor
public class Lead {

    public static final String STATUS_NEW = "new";
    public static final String STATUS_CONTACTED = "contacted";
    public static final String STATUS_QUALIFIED = "qualified";
    public static final String STATUS_CLOSED = "closed";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "lead_id")
    private Long leadId;

    @Column(name = "reference", nullable = false, length = 24, unique = true)
    private String reference;

    @Column(name = "user_uid")
    private Integer userUid;

    @Column(name = "interest", nullable = false, length = 30)
    private String interest;

    @Column(name = "purpose", nullable = false, length = 30)
    private String purpose;

    @Column(name = "country_code", nullable = false, length = 8)
    private String countryCode;

    @Column(name = "whatsapp_number", nullable = false, length = 20)
    private String whatsappNumber;

    @Column(name = "status", nullable = false, length = 20)
    private String status = STATUS_NEW;

    @Column(name = "dedupe_key", nullable = false, length = 64, unique = true)
    private String dedupeKey;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
