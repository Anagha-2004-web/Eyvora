package com.eyvora.eyvi.dto;

import java.util.List;

public record EyviConfigResponse(
        String welcome,
        List<String> quickActions,
        SupportConfig support,
        boolean llmEnabled
) {
}
