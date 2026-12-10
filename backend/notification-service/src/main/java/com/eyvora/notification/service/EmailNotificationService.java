package com.eyvora.notification.service;

import com.eyvora.notification.dto.PaymentEmailData;
import com.eyvora.notification.dto.PaymentEmailItem;
import com.eyvora.notification.entity.EmailNotification;
import com.eyvora.notification.config.MailSettings;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Entry point used by the auth and order flows.
 *
 * <p>Notifications are queued with an {@code afterCommit} hook, so an email is
 * only ever attempted once the surrounding business transaction has actually
 * committed. The send itself is asynchronous and fully exception-isolated:
 * nothing here can fail registration, order creation or payment verification.</p>
 */
@Service
public class EmailNotificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

    private final EmailDeliveryService delivery;
    private final EmailTemplateBuilder templates;
    private final MailSettings settings;

    public EmailNotificationService(EmailDeliveryService delivery, EmailTemplateBuilder templates,
                                    MailSettings settings) {
        this.delivery = delivery;
        this.templates = templates;
        this.settings = settings;
    }

    /** Called once, right after a new account row is created. */
    public void welcomeAfterRegistration(Integer uid, String name, String email) {
        if (uid == null || email == null || email.isBlank()) {
            return;
        }
        String recipient = email.trim();
        afterCommit("welcome:" + uid, () -> delivery.deliver(
                EmailNotification.TYPE_WELCOME,
                "welcome:" + uid,
                uid,
                null,
                recipient,
                "Welcome to Eyvora!",
                templates.welcome(name, settings.storeUrl())
        ));
    }

    /** Called only from the verified online-order path, after the order commits. */
    public void paymentConfirmed(PaymentEmailData data) {
        if (data == null || data.orderId() == null || data.email() == null || data.email().isBlank()) {
            return;
        }
        String recipient = data.email().trim();
        afterCommit("payment:" + data.orderId(), () -> delivery.deliver(
                EmailNotification.TYPE_PAYMENT,
                "payment:" + data.orderId(),
                data.userUid(),
                data.orderId(),
                recipient,
                "Payment Successful \u2013 Eyvora Order #" + data.orderId(),
                templates.paymentConfirmation(data, settings.storeUrl())
        ));
    }

    /** COD order confirmation for the customer. */
    public void orderPlaced(Integer orderId, Integer uid, String customerName, String email,
                            String paymentMethod, BigDecimal total, String shippingAddress,
                            List<PaymentEmailItem> items) {
        if (orderId == null || email == null || email.isBlank()) {
            return;
        }
        String recipient = email.trim();
        afterCommit("order:" + orderId, () -> delivery.deliver(
                EmailNotification.TYPE_ORDER,
                "order:" + orderId,
                uid,
                orderId,
                recipient,
                "Order #" + orderId + " confirmed \u2013 Eyvora",
                templates.orderConfirmation(orderId, customerName, paymentMethod, total, shippingAddress,
                        items, settings.storeUrl())
        ));
    }

    /** New-order alert to exactly one dealer for exactly its own shipment leg. */
    public void dealerOrderPlaced(Integer subOrderId, Integer orderId, String dealerName, String dealerEmail,
                                  String customerName, BigDecimal subtotal, List<PaymentEmailItem> items) {
        if (subOrderId == null || dealerEmail == null || dealerEmail.isBlank()) {
            return;
        }
        String recipient = dealerEmail.trim();
        afterCommit("dealer-order:" + subOrderId, () -> delivery.deliver(
                EmailNotification.TYPE_DEALER_ORDER,
                "dealer-order:" + subOrderId,
                null,
                orderId,
                recipient,
                "New order #" + orderId + " for " + dealerName,
                templates.dealerNewOrder(orderId, subOrderId, dealerName, customerName, subtotal,
                        items, settings.storeUrl())
        ));
    }

    /** Tracking email to the customer when one dealer leg is marked shipped. */
    public void shipmentDispatched(Integer subOrderId, Integer orderId, Integer uid,
                                   String customerName, String email, String dealerName,
                                   String courier, String trackingNumber, String trackingUrl,
                                   LocalDate estimatedDelivery) {
        if (subOrderId == null || email == null || email.isBlank()) {
            return;
        }
        String recipient = email.trim();
        afterCommit("shipment:" + subOrderId, () -> delivery.deliver(
                EmailNotification.TYPE_SHIPMENT,
                "shipment:" + subOrderId,
                uid,
                orderId,
                recipient,
                "Your Eyvora order #" + orderId + " has shipped",
                templates.shipmentDispatched(orderId, customerName, dealerName, courier, trackingNumber,
                        trackingUrl, estimatedDelivery, settings.storeUrl())
        ));
    }

    private void afterCommit(String label, Runnable action) {
        Runnable safe = () -> {
            try {
                action.run();
            } catch (Exception e) {
                log.warn("Could not queue {} email: {}", label, e.getClass().getSimpleName());
                log.debug("Email queue failure", e);
            }
        };
        try {
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        safe.run();
                    }
                });
            } else {
                safe.run();
            }
        } catch (Exception e) {
            // Never let booking the notification break the business operation.
            log.warn("Could not schedule {} email: {}", label, e.getClass().getSimpleName());
        }
    }
}
