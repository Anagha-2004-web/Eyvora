package com.eyvora.product.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record ProductRequest(
        @NotBlank(message = "Product name is required")
        @Size(max = 100, message = "Product name must be at most 100 characters")
        String name,

        @Size(max = 5000, message = "Description is too long")
        String description,

        Integer categoryId,

        Integer brandId,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.00", message = "Price cannot be negative")
        BigDecimal price,

        @DecimalMin(value = "0.00", message = "Compare-at price cannot be negative")
        BigDecimal compareAtPrice,

        @NotNull(message = "Stock is required")
        @Min(value = 0, message = "Stock cannot be negative")
        Integer stock,

        @Size(max = 255, message = "Image URL must be at most 255 characters")
        String imageUrl,

        Boolean active,
        Boolean featured,

        @Valid
        ProductSpecRequest spec
) {
}
