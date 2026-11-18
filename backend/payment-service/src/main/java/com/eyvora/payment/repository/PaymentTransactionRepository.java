package com.eyvora.payment.repository;

import com.eyvora.payment.entity.PaymentTransaction;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {

    Optional<PaymentTransaction> findByRazorpayOrderId(String razorpayOrderId);

    Optional<PaymentTransaction> findByRazorpayPaymentId(String razorpayPaymentId);

    Optional<PaymentTransaction> findByOrderId(Integer orderId);

    Optional<PaymentTransaction> findTopByUserUidAndStatusAndOrderIdIsNullOrderByCreatedAtDesc(Integer userUid, String status);
}
