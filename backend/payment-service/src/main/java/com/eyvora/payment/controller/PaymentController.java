package com.eyvora.payment.controller;

import com.eyvora.common.api.MessageResponse;
import com.eyvora.payment.dto.PaymentFailureRequest;
import com.eyvora.payment.dto.PaymentStatusResponse;
import com.eyvora.payment.dto.PreparePaymentRequest;
import com.eyvora.payment.dto.PreparePaymentResponse;
import com.eyvora.payment.dto.VerifyPaymentRequest;
import com.eyvora.payment.service.PaymentService;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService payments;

    public PaymentController(PaymentService payments) {
        this.payments = payments;
    }

    @PostMapping("/razorpay/prepare")
    public PreparePaymentResponse prepare(@RequestBody(required = false) PreparePaymentRequest request) {
        return payments.prepare();
    }

    @PostMapping("/razorpay/verify")
    public PaymentStatusResponse verify(@Valid @RequestBody VerifyPaymentRequest request) {
        return payments.toResponse(payments.verify(request));
    }

    @PostMapping("/razorpay/failed")
    public MessageResponse failed(@Valid @RequestBody PaymentFailureRequest request) {
        payments.markFailed(request);
        return new MessageResponse("Payment failure recorded.");
    }

    @GetMapping("/razorpay/{razorpayOrderId}/status")
    public PaymentStatusResponse status(@PathVariable String razorpayOrderId) {
        return payments.statusByRazorpayOrder(razorpayOrderId);
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return Map.of("razorpayEnabled", payments.razorpayConfigured(), "codEnabled", true);
    }
}
