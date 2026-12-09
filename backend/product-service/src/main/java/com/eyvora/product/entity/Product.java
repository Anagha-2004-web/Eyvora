package com.eyvora.product.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "products")
@Getter
@Setter
@NoArgsConstructor
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "pid")
    private Integer pid;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    /** Owning shop. Null means the legacy single-seller catalogue. */
    @Column(name = "dealer_id")
    private Integer dealerId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "brand_id")
    private Brand brand;

    @Column(name = "price", nullable = false, precision = 10, scale = 2)
    private BigDecimal price = BigDecimal.ZERO;

    @Column(name = "compare_at_price", precision = 10, scale = 2)
    private BigDecimal compareAtPrice;

    @Column(name = "stock")
    private Integer stock = 0;

    @Column(name = "image_url", length = 255)
    private String imageUrl;

    @Column(name = "tryon_asset_url", length = 500)
    private String tryOnAssetUrl;

    /** missing | pending_review | approved | rejected */
    @Column(name = "tryon_status", length = 20)
    private String tryOnStatus = "missing";

    @Column(name = "seller_uid")
    private Integer sellerUid;

    @Column(name = "is_active")
    private Boolean active = true;

    @Column(name = "is_featured")
    private Boolean featured = false;

    @OneToOne(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private ProductSpec spec;

    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder ASC, imageId ASC")
    private List<ProductImage> images = new ArrayList<>();

    @Version
    @Column(name = "row_version")
    private Integer rowVersion;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public Integer getCategoryId() {
        return category == null ? null : category.getCatId();
    }

    public String getCategoryName() {
        return category == null ? null : category.getName();
    }

    public Integer getBrandId() {
        return brand == null ? null : brand.getBrandId();
    }

    public String getBrandName() {
        return brand == null ? null : brand.getName();
    }

    public boolean isPurchasable() {
        return Boolean.TRUE.equals(active)
                && price != null && price.signum() > 0
                && stock != null && stock > 0;
    }
}
