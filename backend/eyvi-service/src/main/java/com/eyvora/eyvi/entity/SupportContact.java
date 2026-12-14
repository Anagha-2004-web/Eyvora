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
 * A message submitted through the About / Contact Us form.
 *
 * <p>Stored so a super admin can triage it. {@code dedupeKey} is unique, which
 * prevents a double-submit (double click, retry, network replay) from creating
 * two tickets within the same time bucket.</p>
 */
@Entity
@Table(name = "support_contacts")
@Getter
@Setter
@NoArgsConstructor
public class SupportContact {

    public static final String STATUS_OPEN = "open";
    public static final String STATUS_IN_PROGRESS = "in_progress";
    public static final String STATUS_RESOLVED = "resolved";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "contact_id")
    private Long contactId;

    @Column(name = "reference", nullable = false, length = 24, unique = true)
    private String reference;

    @Column(name = "user_uid")
    private Integer userUid;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "email", nullable = false, length = 254)
    private String email;

    @Column(name = "phone", length = 24)
    private String phone;

    @Column(name = "category", nullable = false, length = 40)
    private String category;

    @Column(name = "message", nullable = false, length = 2000)
    private String message;

    @Column(name = "status", nullable = false, length = 20)
    private String status = STATUS_OPEN;

    @Column(name = "admin_note", length = 500)
    private String adminNote;

    @Column(name = "dedupe_key", nullable = false, length = 64, unique = true)
    private String dedupeKey;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
