package com.eyvora.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdateUserRoleRequest(
        @NotBlank
        @Pattern(regexp = "user|admin|seller", message = "Role must be user, admin or seller")
        String role
) {
}
