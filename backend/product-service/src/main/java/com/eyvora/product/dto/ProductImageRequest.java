package com.eyvora.product.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProductImageRequest(
        @NotBlank(message = "Image URL is required")
        @Size(max = 500, message = "Image URL must be at most 500 characters")
        String imageUrl,

        @Size(max = 150, message = "Alt text must be at most 150 characters")
        String altText,

        @Min(value = 0, message = "Sort order cannot be negative")
        Integer sortOrder
) {
}
