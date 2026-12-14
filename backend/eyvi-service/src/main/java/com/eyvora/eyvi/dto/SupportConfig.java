package com.eyvora.eyvi.dto;

import java.util.LinkedHashMap;
import java.util.Map;

public record SupportConfig(
        String email,
        String whatsapp,
        String whatsappDisplay,
        String hours
) {
    public Map<String, Object> asMap() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("email", email == null ? "" : email);
        map.put("whatsapp", whatsapp == null ? "" : whatsapp);
        map.put("whatsappDisplay", whatsappDisplay == null ? "" : whatsappDisplay);
        map.put("hours", hours == null ? "" : hours);
        return map;
    }
}
