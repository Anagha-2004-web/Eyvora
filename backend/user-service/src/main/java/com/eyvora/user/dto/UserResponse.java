package com.eyvora.user.dto;

import java.time.LocalDateTime;

public record UserResponse(
        Integer uid,
        String name,
        String phoneNumber,
        String email,
        String role,
        Boolean active,
        LocalDateTime createdAt
) {
}
