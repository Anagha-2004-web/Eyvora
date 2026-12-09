package com.eyvora.order.dto;

import java.time.LocalDateTime;

public record ShipmentEventResponse(
        String status,
        String note,
        LocalDateTime createdAt
) {
}
