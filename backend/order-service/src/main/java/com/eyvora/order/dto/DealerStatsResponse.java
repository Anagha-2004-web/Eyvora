package com.eyvora.order.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Headline numbers for the dealer home tab. Money values only count shipments
 * that reached {@code delivered}; in-flight legs are not treated as revenue.
 */
public record DealerStatsResponse(
        long totalProducts,
        long activeProducts,
        long lowStockProducts,
        long totalShipments,
        long pendingShipments,
        long shippedShipments,
        long deliveredShipments,
        long cancelledShipments,
        BigDecimal grossSales,
        BigDecimal netEarnings,
        BigDecimal commissionPaid,
        List<DealerSubOrderResponse> recentShipments
) {
}
