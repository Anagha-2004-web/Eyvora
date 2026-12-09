package com.eyvora.product.catalog;

import java.math.BigDecimal;

public record ProductSnapshot(
        Integer pid,
        String name,
        String imageUrl,
        BigDecimal price,
        Integer stock,
        Integer dealerId,
        String brandName,
        boolean active
) {
    public boolean purchasable() {
        return active && price != null && price.signum() > 0 && stock != null && stock > 0;
    }
}
