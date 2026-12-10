package com.eyvora.order.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Super-admin dashboard. Order counters keep their original meaning; the
 * marketplace block adds dealer oversight and split-order economics.
 */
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
        BigDecimal paidRevenue,
        long totalDealers,
        long approvedDealers,
        long pendingDealers,
        long suspendedDealers,
        BigDecimal marketplaceGmv,
        BigDecimal commissionEarned,
        long pendingTryOns,
        List<TopDealerResponse> topDealers
) {
}
