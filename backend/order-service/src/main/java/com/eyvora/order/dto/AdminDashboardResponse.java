package com.eyvora.order.dto;

import java.math.BigDecimal;

public record AdminDashboardResponse(
        long totalProducts,
        long activeProducts,
        long totalUsers,
        long totalOrders,
        long pendingOrders,
        long processingOrders,
        long shippedOrders,
        long deliveredOrders,
        long cancelledOrders,
        BigDecimal paidRevenue
) {
}
