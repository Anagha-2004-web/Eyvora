package com.eyvora.product.dto;

/** Public shop card used by the storefront "Sold by" label and city filter. */
public record DealerSummaryResponse(
        Integer dealerId,
        String shopName,
        String slug,
        String city,
        String state,
        String logoUrl
) {
}
