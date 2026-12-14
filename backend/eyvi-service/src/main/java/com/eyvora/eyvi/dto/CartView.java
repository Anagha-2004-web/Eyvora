package com.eyvora.eyvi.dto;

import java.math.BigDecimal;
import java.util.List;

public record CartView(
        List<CartLine> items,
        BigDecimal subtotal,
        int itemCount,
        int totalQuantity,
        boolean checkoutReady,
        String checkoutMessage
) {
}
