package com.eyvora.common.api;

import java.time.Instant;
import java.util.List;

public record ApiError(
        Instant timestamp,
        int status,
        String code,
        String message,
        List<FieldError> errors,
        String path
) {
    public record FieldError(String field, String message) {
    }
}
