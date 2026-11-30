package com.eyvora.notification.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Resolved mail settings. Credentials come only from environment variables
 * (mapped in application.yml); nothing is hardcoded.
 */
@Component
public class MailSettings {

    private final boolean enabled;
    private final String host;
    private final String username;
    private final String from;
    private final String fromName;
    private final String storeUrl;

    public MailSettings(
            @Value("${app.mail.enabled:true}") boolean enabled,
            @Value("${spring.mail.host:}") String host,
            @Value("${spring.mail.username:}") String username,
            @Value("${app.mail.from:}") String from,
            @Value("${app.mail.from-name:Eyvora}") String fromName,
            @Value("${app.mail.store-url:http://localhost:5173}") String storeUrl) {
        this.enabled = enabled;
        this.host = host == null ? "" : host.trim();
        this.username = username == null ? "" : username.trim();
        this.from = from == null ? "" : from.trim();
        this.fromName = (fromName == null || fromName.isBlank()) ? "Eyvora" : fromName.trim();
        this.storeUrl = (storeUrl == null || storeUrl.isBlank()) ? "http://localhost:5173" : storeUrl.trim();
    }

    /**
     * Mail is opt-in: it is active only when explicitly enabled and a host plus
     * a sender address are configured. Otherwise the app runs exactly as before
     * and every send becomes a no-op.
     */
    public boolean isEnabled() {
        return enabled && !host.isEmpty() && !fromAddress().isEmpty();
    }

    public String host() {
        return host;
    }

    public String fromAddress() {
        return from.isEmpty() ? username : from;
    }

    public String fromName() {
        return fromName;
    }

    public String storeUrl() {
        return storeUrl;
    }
}
