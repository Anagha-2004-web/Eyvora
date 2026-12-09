package com.eyvora.order.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Customer-facing view of one dealer's shipment leg. Commission is
 * intentionally not exposed here.
 */
public record SubOrderResponse(
        Integer subOrderId,
        Integer dealerId,
        String dealerName,
        String status,
        BigDecimal subtotal,
        String trackingNumber,
        String courierPartner,
        String trackingUrl,
        LocalDate estimatedDelivery,
        LocalDateTime shippedAt,
        LocalDateTime deliveredAt,
        LocalDateTime cancelledAt,
        String cancellationReason,
        List<OrderItemResponse> items,
        List<ShipmentEventResponse> events
) {
}
