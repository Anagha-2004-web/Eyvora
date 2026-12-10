package com.eyvora.dealer.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Super-admin view of a shop in the approval queue. */
public record AdminDealerResponse(
        Integer dealerId,
        Integer userUid,
        String shopName,
        String slug,
        String legalName,
        String city,
        String state,
        String pincode,
        String gstNumber,
        String contactEmail,
        String phone,
        String approvalStatus,
        String rejectionReason,
        BigDecimal commissionRate,
        String logoUrl,
        LocalDateTime approvedAt,
        Integer approvedBy,
        LocalDateTime createdAt
) {
}
