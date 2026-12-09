package com.eyvora.dealer.entity;

import com.eyvora.dealer.DealerStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/**
 * A local optical shop selling through the marketplace.
 *
 * <p>The shop is linked one-to-one to a {@code users} row (the login) and owns
 * products through {@code products.dealer_id}. Shop data is snapshotted onto
 * each sub-order at checkout, so renaming a shop never rewrites history.</p>
 */
@Entity
@Table(name = "dealers")
@Getter
@Setter
@NoArgsConstructor
public class Dealer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "dealer_id")
    private Integer dealerId;

    @Column(name = "user_uid", nullable = false, unique = true)
    private Integer userUid;

    @Column(name = "shop_name", nullable = false, length = 120)
    private String shopName;

    @Column(name = "slug", nullable = false, unique = true, length = 140)
    private String slug;

    @Column(name = "legal_name", length = 150)
    private String legalName;

    @Column(name = "address_line1", nullable = false, length = 150)
    private String addressLine1;

    @Column(name = "address_line2", length = 150)
    private String addressLine2;

    @Column(name = "city", nullable = false, length = 80)
    private String city;

    @Column(name = "state", nullable = false, length = 80)
    private String state;

    @Column(name = "pincode", nullable = false, length = 12)
    private String pincode;

    @Column(name = "gst_number", length = 20)
    private String gstNumber;

    @Column(name = "contact_email", nullable = false, length = 120)
    private String contactEmail;

    @Column(name = "phone", nullable = false, length = 20)
    private String phone;

    @Column(name = "approval_status", nullable = false, length = 20)
    private String approvalStatus = DealerStatus.PENDING;

    @Column(name = "rejection_reason", length = 255)
    private String rejectionReason;

    @Column(name = "commission_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal commissionRate = new BigDecimal("12.00");

    @Column(name = "logo_url", length = 500)
    private String logoUrl;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "approved_by")
    private Integer approvedBy;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public boolean isApproved() {
        return DealerStatus.isLive(approvalStatus);
    }
}
