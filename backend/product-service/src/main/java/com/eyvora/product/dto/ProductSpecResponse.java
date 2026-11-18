package com.eyvora.product.dto;

import java.math.BigDecimal;

public record ProductSpecResponse(
        String frameShape,
        String frameMaterial,
        String frameColor,
        String lensType,
        String gender,
        String frameSize,
        Integer frameWidthMm,
        Integer lensWidthMm,
        Integer bridgeMm,
        Integer templeMm,
        Integer weightGrams,
        String tryOnOverlayUrl,
        BigDecimal tryOnScale,
        BigDecimal tryOnOffsetY
) {
}
