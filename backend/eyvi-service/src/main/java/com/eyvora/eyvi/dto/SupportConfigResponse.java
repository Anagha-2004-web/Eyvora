package com.eyvora.eyvi.dto;

import java.util.List;

/**
 * Public support metadata. Email and WhatsApp come from backend configuration
 * only, so no secret is ever baked into the frontend bundle.
 */
public record SupportConfigResponse(
        String email,
        String whatsapp,
        String whatsappDisplay,
        String hours,
        String responseTime,
        List<FaqItem> faqs,
        List<String> categories,
        List<String> interests,
        List<String> purposes
) {
}
