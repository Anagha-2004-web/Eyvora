package com.eyvora.payment.service;

import com.eyvora.cart.dto.CheckoutSnapshot;
import com.eyvora.cart.service.CartService;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.common.util.Money;
import com.eyvora.payment.dto.PaymentFailureRequest;
import com.eyvora.payment.dto.PaymentStatusResponse;
import com.eyvora.payment.dto.PreparePaymentResponse;
import com.eyvora.payment.dto.VerifyPaymentRequest;
import com.eyvora.payment.entity.PaymentTransaction;
import com.eyvora.payment.repository.PaymentTransactionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PaymentService {

    private final PaymentTransactionRepository payments;
    private final CartService cartService;
    private final RazorpayClientService razorpay;
    private final ObjectMapper objectMapper;

    public PaymentService(PaymentTransactionRepository payments, CartService cartService,
                          RazorpayClientService razorpay, ObjectMapper objectMapper) {
        this.payments = payments;
        this.cartService = cartService;
        this.razorpay = razorpay;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public PreparePaymentResponse prepare() {
        Integer uid = CurrentUser.uid();
        if (!razorpay.isConfigured()) {
            throw ApiException.serviceUnavailable("Online payment is not configured yet. Please choose Cash on Delivery.");
        }

        CheckoutSnapshot snapshot = cartService.createCheckoutSnapshot(uid);
        BigDecimal amount = Money.amount(snapshot.subtotal());
        if (amount.signum() <= 0) {
            throw ApiException.badRequest("Cart total must be greater than zero to initiate payment.");
        }

        String receipt = "eyv_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        String razorpayOrderId = razorpay.createOrder(receipt, amount);

        PaymentTransaction tx = new PaymentTransaction();
        tx.setUserUid(uid);
        tx.setProvider("razorpay");
        tx.setMethod("razorpay");
        tx.setStatus(PaymentTransaction.STATUS_CREATED);
        tx.setAmount(amount);
        tx.setCurrency(razorpay.currency());
        tx.setRazorpayOrderId(razorpayOrderId);
        tx.setSignatureVerified(false);
        tx.setCheckoutSnapshot(writeSnapshot(snapshot));
        PaymentTransaction saved = payments.save(tx);

        return new PreparePaymentResponse(
                saved.getTxnId(),
                razorpay.keyId(),
                saved.getRazorpayOrderId(),
                saved.getAmount(),
                saved.getCurrency(),
                saved.getStatus(),
                "Eyvora",
                "Eyewear order payment"
        );
    }

    @Transactional
    public PaymentTransaction verify(VerifyPaymentRequest request) {
        Integer uid = CurrentUser.uid();
        PaymentTransaction tx = payments.findByRazorpayOrderId(request.razorpayOrderId())
                .orElseThrow(() -> ApiException.notFound("Payment record not found."));

        if (!uid.equals(tx.getUserUid())) {
            throw ApiException.forbidden("You do not have access to this payment.");
        }
        if (tx.getOrderId() != null && PaymentTransaction.STATUS_PAID.equals(tx.getStatus()) && Boolean.TRUE.equals(tx.getSignatureVerified())) {
            // idempotent: already consumed into an order
            return tx;
        }

        boolean valid = razorpay.verifySignature(
                request.razorpayOrderId(),
                request.razorpayPaymentId(),
                request.razorpaySignature()
        );
        if (!valid) {
            tx.setStatus(PaymentTransaction.STATUS_FAILED);
            tx.setSignatureVerified(false);
            tx.setFailureCode("SIGNATURE_MISMATCH");
            tx.setFailureReason("Payment signature verification failed.");
            payments.save(tx);
            throw ApiException.badRequest("Payment verification failed. If amount was deducted, it will be refunded by the payment provider.");
        }

        payments.findByRazorpayPaymentId(request.razorpayPaymentId())
                .filter(other -> !other.getTxnId().equals(tx.getTxnId()))
                .ifPresent(other -> {
                    throw ApiException.conflict("This payment has already been processed.");
                });

        // Revalidate that cart state still matches what was captured at prepare time.
        CheckoutSnapshot stored = readSnapshot(tx.getCheckoutSnapshot());
        CheckoutSnapshot current = cartService.createCheckoutSnapshot(uid);
        if (stored == null || stored.subtotal().compareTo(current.subtotal()) != 0
                || stored.items().size() != current.items().size()) {
            tx.setStatus(PaymentTransaction.STATUS_FAILED);
            tx.setSignatureVerified(false);
            tx.setFailureCode("CART_CHANGED");
            tx.setFailureReason("Cart changed after payment initiation.");
            payments.save(tx);
            throw ApiException.conflict("Your cart changed after payment was initiated. Please place a new order.");
        }

        tx.setRazorpayPaymentId(request.razorpayPaymentId());
        tx.setRazorpaySignature(request.razorpaySignature());
        tx.setStatus(PaymentTransaction.STATUS_PAID);
        tx.setSignatureVerified(true);
        tx.setVerifiedAt(LocalDateTime.now());
        tx.setFailureCode(null);
        tx.setFailureReason(null);
        return payments.save(tx);
    }

    @Transactional
    public void markFailed(PaymentFailureRequest request) {
        Integer uid = CurrentUser.uid();
        payments.findByRazorpayOrderId(request.razorpayOrderId()).ifPresent(tx -> {
            if (!uid.equals(tx.getUserUid())) {
                return;
            }
            if (tx.getOrderId() == null && !PaymentTransaction.STATUS_PAID.equals(tx.getStatus())) {
                tx.setStatus(PaymentTransaction.STATUS_FAILED);
                tx.setSignatureVerified(false);
                tx.setFailureCode(trimTo60(request.code()));
                tx.setFailureReason(trimTo255(request.reason()));
                payments.save(tx);
            }
        });
    }

    @Transactional(readOnly = true)
    public PaymentStatusResponse statusByRazorpayOrder(String razorpayOrderId) {
        Integer uid = CurrentUser.uid();
        PaymentTransaction tx = payments.findByRazorpayOrderId(razorpayOrderId)
                .orElseThrow(() -> ApiException.notFound("Payment record not found."));
        if (!uid.equals(tx.getUserUid())) {
            throw ApiException.forbidden("You do not have access to this payment.");
        }
        return toResponse(tx);
    }

    @Transactional(readOnly = true)
    public PaymentTransaction requirePaidOwnedUnused(String razorpayOrderId, Integer uid) {
        PaymentTransaction tx = payments.findByRazorpayOrderId(razorpayOrderId)
                .orElseThrow(() -> ApiException.notFound("Payment record not found."));
        if (!uid.equals(tx.getUserUid())) {
            throw ApiException.forbidden("You do not have access to this payment.");
        }
        if (!PaymentTransaction.STATUS_PAID.equals(tx.getStatus()) || !Boolean.TRUE.equals(tx.getSignatureVerified())) {
            throw ApiException.badRequest("Payment has not been verified.");
        }
        if (tx.getOrderId() != null) {
            throw ApiException.conflict("This payment has already been used for an order.");
        }
        return tx;
    }

    @Transactional
    public void attachOrder(String razorpayOrderId, Integer uid, Integer orderId) {
        PaymentTransaction tx = payments.findByRazorpayOrderId(razorpayOrderId)
                .orElseThrow(() -> ApiException.notFound("Payment record not found."));
        if (!uid.equals(tx.getUserUid())) {
            throw ApiException.forbidden("You do not have access to this payment.");
        }
        if (!PaymentTransaction.STATUS_PAID.equals(tx.getStatus()) || !Boolean.TRUE.equals(tx.getSignatureVerified())) {
            throw ApiException.badRequest("Payment has not been verified.");
        }
        if (tx.getOrderId() != null && !tx.getOrderId().equals(orderId)) {
            throw ApiException.conflict("This payment has already been used for an order.");
        }
        tx.setOrderId(orderId);
        payments.save(tx);
    }

    public CheckoutSnapshot readSnapshot(PaymentTransaction tx) {
        return readSnapshot(tx.getCheckoutSnapshot());
    }

    public PaymentStatusResponse toResponse(PaymentTransaction tx) {
        return new PaymentStatusResponse(
                tx.getTxnId(),
                tx.getOrderId(),
                tx.getStatus(),
                tx.getMethod(),
                tx.getAmount(),
                tx.getCurrency(),
                tx.getRazorpayOrderId(),
                tx.getRazorpayPaymentId(),
                tx.getSignatureVerified()
        );
    }

    public boolean razorpayConfigured() {
        return razorpay.isConfigured();
    }

    private String writeSnapshot(CheckoutSnapshot snapshot) {
        try {
            return objectMapper.writeValueAsString(snapshot);
        } catch (JsonProcessingException e) {
            throw ApiException.serviceUnavailable("Unable to prepare checkout. Please try again.");
        }
    }

    private CheckoutSnapshot readSnapshot(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, CheckoutSnapshot.class);
        } catch (Exception e) {
            return null;
        }
    }

    private String trimTo255(String value) {
        if (value == null) return null;
        String v = value.trim();
        return v.length() <= 255 ? v : v.substring(0, 255);
    }

    private String trimTo60(String value) {
        if (value == null) return null;
        String v = value.trim();
        return v.length() <= 60 ? v : v.substring(0, 60);
    }
}
