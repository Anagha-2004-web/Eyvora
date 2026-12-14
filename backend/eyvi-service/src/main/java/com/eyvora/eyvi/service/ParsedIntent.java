package com.eyvora.eyvi.service;

import java.util.Map;

public record ParsedIntent(
        String intent,
        Map<String, Object> entities,
        String reply,
        boolean requiresAuth
) {
}
