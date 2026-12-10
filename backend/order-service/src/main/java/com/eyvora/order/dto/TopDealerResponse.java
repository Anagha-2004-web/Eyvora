package com.eyvora.order.dto;

import java.math.BigDecimal;

/** One row of the super-admin "top dealers" table. */
public record TopDealerResponse(
        Integer dealerId,
        String shopName,
        String city,
        long subOrders,
        BigDecimal grossSales,
        BigDecimal commission
) {
}
