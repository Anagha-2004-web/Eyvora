package com.eyvora.cart.dto;

import java.math.BigDecimal;
import java.util.List;

public record CheckoutSnapshot(
        Integer uid,
        List<CheckoutLine> items,
        BigDecimal subtotal,
        int totalQuantity
) {
}
