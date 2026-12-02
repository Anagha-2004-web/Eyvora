package com.eyvora.cart.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
// Existing schema: the legacy `cart` table is already a cart-items table
// (cart_id, user_uid, product_pid, quantity, added_at, updated_at).
@Table(name = "cart", uniqueConstraints = {
        @UniqueConstraint(name = "user_uid", columnNames = {"user_uid", "product_pid"})
})
@Getter
@Setter
@NoArgsConstructor
public class CartItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "cart_id")
    private Integer cartId;

    @Column(name = "user_uid", nullable = false)
    private Integer uid;

    @Column(name = "product_pid", nullable = false)
    private Integer productPid;

    @Column(name = "quantity", nullable = false)
    private Integer quantity = 1;

    @Column(name = "selected_size", length = 20)
    private String selectedSize;

    @CreationTimestamp
    @Column(name = "added_at", updatable = false)
    private LocalDateTime addedAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
