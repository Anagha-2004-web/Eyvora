package com.eyvora.product.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record ProductSpecRequest(
        @Size(max = 30) String frameShape,
        @Size(max = 50) String frameMaterial,
        @Size(max = 40) String frameColor,
        @Size(max = 40) String lensType,
        @Pattern(regexp = "men|women|unisex|kids", message = "Gender must be men, women, unisex, or kids")
        String gender,
        @Size(max = 20) String frameSize,
        @Min(1) Integer frameWidthMm,
        @Min(1) Integer lensWidthMm,
        @Min(1) Integer bridgeMm,
        @Min(1) Integer templeMm,
        @Min(1) Integer weightGrams,
        @Size(max = 500) String tryOnOverlayUrl,
        @DecimalMin(value = "0.100") @DecimalMax(value = "5.000") BigDecimal tryOnScale,
        @DecimalMin(value = "-1.000") @DecimalMax(value = "1.000") BigDecimal tryOnOffsetY
) {
}
