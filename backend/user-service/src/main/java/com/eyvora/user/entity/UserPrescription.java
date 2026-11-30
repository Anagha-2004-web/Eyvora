package com.eyvora.user.entity;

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
 * A saved optical prescription ("my power") belonging to one user.
 * Values follow the usual optician convention: sphere/cylinder in dioptres,
 * axis in degrees (0-180), near addition in dioptres and PD in millimetres.
 */
@Entity
@Table(name = "user_prescriptions")
@Getter
@Setter
@NoArgsConstructor
public class UserPrescription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "prescription_id")
    private Integer prescriptionId;

    @Column(name = "user_uid", nullable = false)
    private Integer userUid;

    @Column(name = "label", nullable = false, length = 60)
    private String label;

    @Column(name = "right_sph", precision = 5, scale = 2)
    private BigDecimal rightSph;

    @Column(name = "right_cyl", precision = 5, scale = 2)
    private BigDecimal rightCyl;

    @Column(name = "right_axis")
    private Integer rightAxis;

    @Column(name = "right_add", precision = 4, scale = 2)
    private BigDecimal rightAdd;

    @Column(name = "left_sph", precision = 5, scale = 2)
    private BigDecimal leftSph;

    @Column(name = "left_cyl", precision = 5, scale = 2)
    private BigDecimal leftCyl;

    @Column(name = "left_axis")
    private Integer leftAxis;

    @Column(name = "left_add", precision = 4, scale = 2)
    private BigDecimal leftAdd;

    @Column(name = "pd", precision = 4, scale = 1)
    private BigDecimal pd;

    @Column(name = "notes", length = 255)
    private String notes;

    @Column(name = "is_default", nullable = false)
    private Boolean defaultPrescription = false;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
