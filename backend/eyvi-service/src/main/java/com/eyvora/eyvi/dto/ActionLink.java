package com.eyvora.eyvi.dto;

/**
 * A clickable action rendered by the chat UI. {@code action} tells the client
 * what to do; {@code href} is the fallback route for links.
 */
public record ActionLink(String label, String href, String action) {
}
