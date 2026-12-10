package com.eyvora.order.dto;

import java.math.BigDecimal;

/** Summary of the signed-in dealer's shop, used by the dealer dashboard. */
public record DealerProfileResponse(
        Integer dealerId,
        String shopName,
        String slug,
        String city,
        String state,
        String approvalStatus,
        BigDecimal commissionRate,
        String contactEmail,
        String phone,
        String gstNumber,
        long productCount,
        String rejectionReason
) {
}
