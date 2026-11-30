package com.eyvora.user.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PrescriptionResponse(
        Integer prescriptionId,
        String label,
        BigDecimal rightSph,
        BigDecimal rightCyl,
        Integer rightAxis,
        BigDecimal rightAdd,
        BigDecimal leftSph,
        BigDecimal leftCyl,
        Integer leftAxis,
        BigDecimal leftAdd,
        BigDecimal pd,
        String notes,
        Boolean isDefault,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
