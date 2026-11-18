package com.eyvora.product.dto;

public record ProductStatusRequest(
        Boolean active,
        Boolean featured
) {
}
