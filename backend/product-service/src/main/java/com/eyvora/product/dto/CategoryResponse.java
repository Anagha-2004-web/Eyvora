package com.eyvora.product.dto;

import java.time.LocalDateTime;

public record CategoryResponse(
        Integer catId,
        String name,
        String description,
        LocalDateTime createdAt
) {
}
