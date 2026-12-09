package com.eyvora.order.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Dealer-facing view of a shipment. Includes the customer's delivery details,
 * the prescription snapshot and this shop's payout snapshot.
 */
public record DealerSubOrderResponse(
        Integer subOrderId,
        Integer orderId,
        Integer dealerId,
        String dealerName,
        String status,
        String customerName,
        String customerPhone,
        BigDecimal subtotal,
        BigDecimal commissionRate,
        BigDecimal commissionAmount,
        BigDecimal dealerEarning,
        String trackingNumber,
        String courierPartner,
        String trackingUrl,
        LocalDate estimatedDelivery,
        LocalDateTime shippedAt,
        LocalDateTime deliveredAt,
        LocalDateTime cancelledAt,
        String cancellationReason,
        LocalDateTime orderDate,
        String paymentStatus,
        String paymentMethod,
        String shippingAddress,
        String prescriptionSnapshot,
        List<OrderItemResponse> items,
        List<ShipmentEventResponse> events
) {
}
