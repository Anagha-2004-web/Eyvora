package com.eyvora.product.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "product_specs")
@Getter
@Setter
@NoArgsConstructor
public class ProductSpec {

    @Id
    @Column(name = "pid")
    private Integer pid;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pid")
    private Product product;

    @Column(name = "frame_shape", length = 30)
    private String frameShape;

    @Column(name = "frame_material", length = 50)
    private String frameMaterial;

    @Column(name = "frame_color", length = 40)
    private String frameColor;

    @Column(name = "lens_type", length = 40)
    private String lensType;

    @Column(name = "gender", length = 20)
    private String gender = "unisex";

    @Column(name = "frame_size", length = 20)
    private String frameSize;

    @Column(name = "frame_width_mm")
    private Integer frameWidthMm;

    @Column(name = "lens_width_mm")
    private Integer lensWidthMm;

    @Column(name = "bridge_mm")
    private Integer bridgeMm;

    @Column(name = "temple_mm")
    private Integer templeMm;

    @Column(name = "weight_grams")
    private Integer weightGrams;

    @Column(name = "tryon_overlay_url", length = 500)
    private String tryOnOverlayUrl;

    @Column(name = "tryon_scale", precision = 5, scale = 3)
    private BigDecimal tryOnScale = BigDecimal.ONE;

    @Column(name = "tryon_offset_y", precision = 5, scale = 3)
    private BigDecimal tryOnOffsetY = BigDecimal.ZERO;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
