package com.eyvora.payment.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "payment_transactions")
@Getter
@Setter
@NoArgsConstructor
public class PaymentTransaction {

    public static final String STATUS_CREATED = "created";
    public static final String STATUS_ATTEMPTED = "attempted";
    public static final String STATUS_PAID = "paid";
    public static final String STATUS_FAILED = "failed";
    public static final String STATUS_CANCELLED = "cancelled";
    public static final String STATUS_REFUNDED = "refunded";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "txn_id")
    private Long txnId;

    @Column(name = "user_uid", nullable = false)
    private Integer userUid;

    @Column(name = "order_id")
    private Integer orderId;

    @Column(name = "provider", nullable = false, length = 20)
    private String provider = "razorpay";

    @Column(name = "razorpay_order_id", nullable = false, length = 64, unique = true)
    private String razorpayOrderId;

    @Column(name = "razorpay_payment_id", length = 64, unique = true)
    private String razorpayPaymentId;

    @Column(name = "razorpay_signature", length = 255)
    private String razorpaySignature;

    @Column(name = "amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "INR";

    @Column(name = "status", nullable = false, length = 20)
    private String status = STATUS_CREATED;

    @Column(name = "method", length = 30)
    private String method;

    @Column(name = "signature_verified", nullable = false)
    private Boolean signatureVerified = false;

    @Column(name = "failure_code", length = 60)
    private String failureCode;

    @Column(name = "failure_reason", length = 255)
    private String failureReason;

    @Lob
    @Column(name = "checkout_snapshot", columnDefinition = "longtext")
    private String checkoutSnapshot;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
