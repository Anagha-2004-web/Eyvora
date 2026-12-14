package com.eyvora.eyvi.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record ShipmentView(
        Integer subOrderId,
        String dealerName,
        String status,
        String courierPartner,
        String trackingNumber,
        String trackingUrl,
        LocalDate estimatedDelivery,
        LocalDateTime shippedAt,
        LocalDateTime deliveredAt,
        String cancellationReason
) {
}
