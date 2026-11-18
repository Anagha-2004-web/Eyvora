package com.eyvora.payment.service;

import com.eyvora.common.exception.ApiException;
import com.eyvora.common.util.Money;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.Utils;
import java.math.BigDecimal;
import org.json.JSONObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class RazorpayClientService {

    private static final Logger log = LoggerFactory.getLogger(RazorpayClientService.class);

    @Value("${app.razorpay.key-id:}")
    private String keyId;

    @Value("${app.razorpay.key-secret:}")
    private String keySecret;

    @Value("${app.razorpay.currency:INR}")
    private String currency;

    public boolean isConfigured() {
        return keyId != null && !keyId.isBlank() && keySecret != null && !keySecret.isBlank();
    }

    public String keyId() {
        ensureConfigured();
        return keyId.trim();
    }

    public String currency() {
        return (currency == null || currency.isBlank()) ? "INR" : currency.trim().toUpperCase();
    }

    public String createOrder(String receipt, BigDecimal amount) {
        ensureConfigured();
        try {
            RazorpayClient client = new RazorpayClient(keyId.trim(), keySecret.trim());
            JSONObject options = new JSONObject();
            options.put("amount", Money.toPaise(amount));
            options.put("currency", currency());
            options.put("receipt", receipt);
            options.put("payment_capture", 1);
            Order order = client.orders.create(options);
            return order.get("id");
        } catch (Exception e) {
            log.error("Failed to create Razorpay order", e);
            throw ApiException.serviceUnavailable("Unable to initiate online payment right now. Please try again or choose Cash on Delivery.");
        }
    }

    public boolean verifySignature(String razorpayOrderId, String razorpayPaymentId, String razorpaySignature) {
        ensureConfigured();
        try {
            JSONObject options = new JSONObject();
            options.put("razorpay_order_id", razorpayOrderId);
            options.put("razorpay_payment_id", razorpayPaymentId);
            options.put("razorpay_signature", razorpaySignature);
            return Utils.verifyPaymentSignature(options, keySecret.trim());
        } catch (Exception e) {
            log.warn("Razorpay signature verification failed: {}", e.getMessage());
            return false;
        }
    }

    private void ensureConfigured() {
        if (!isConfigured()) {
            throw ApiException.serviceUnavailable("Online payment is not configured yet. Please choose Cash on Delivery.");
        }
    }
}
