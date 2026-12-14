package com.eyvora.eyvi.service;

import com.eyvora.eyvi.config.EyviProperties;
import com.eyvora.eyvi.dto.ChatContext;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Provider-agnostic adapter for any OpenAI-compatible chat-completions
 * endpoint (Gemini, OpenAI, Groq, a local Ollama server, ...).
 *
 * <p>The key is read from backend configuration only. On any problem - no key,
 * timeout, non-2xx response, malformed JSON - this returns an empty result and
 * the deterministic {@link IntentParser} takes over, so the assistant never
 * fails hard.</p>
 */
@Component
public class LlmClient {

    private static final Logger log = LoggerFactory.getLogger(LlmClient.class);

    private static final String SYSTEM_PROMPT = """
            You are Eyvi, the official personal AI eyewear stylist for Eyvora, a premium
            Indian eyewear store. You are warm, concise and helpful. You never invent
            products, prices, stock levels, offers, couriers or delivery dates.

            Return ONLY a single JSON object, no markdown, with this shape:
            {
              "intent": "ONE_OF_THE_ALLOWED_INTENTS",
              "entities": {
                "category": "spectacles" | "sunglasses" | "contact_lens",
                "shape": "round" | "oval" | "square" | "heart" | "diamond" | "oblong",
                "query": "style keyword such as aviator, cat-eye, rimless, titanium",
                "minPrice": number,
                "maxPrice": number,
                "lightweight": boolean,
                "office": boolean,
                "oversized": boolean,
                "excludeSeen": boolean,
                "productId": number,
                "orderId": number,
                "cartId": number,
                "quantity": number
              },
              "reply": "a short friendly sentence, or null"
            }

            Allowed intents: GREETING, SMALL_TALK, UNKNOWN, PRODUCT_SEARCH,
            EXPLORE_PRODUCTS, FIND_FACE_SHAPE, TRY_ON, CART_VIEW, CART_ADD,
            CART_REMOVE, CART_UPDATE, ORDER_LIST, ORDER_DETAIL, ORDER_TRACK,
            ORDER_CANCEL, PAYMENT_STATUS, PRESCRIPTION_HELP, SIZE_HELP,
            CONTACT_SUPPORT.

            Use PRODUCT_SEARCH for any shopping or style request. Use TRY_ON only
            when the user wants to see a frame on their face. Personal intents
            (cart and orders) must be used for "my cart", "my order", tracking,
            payment status and cancellations. Omit entity keys you cannot infer.
            """;

    private final EyviProperties properties;
    private final ObjectMapper mapper;
    private final HttpClient http;

    public LlmClient(EyviProperties properties, ObjectMapper mapper) {
        this.properties = properties;
        this.mapper = mapper;
        this.http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.max(1000, properties.getLlm().getTimeoutMs())))
                .build();
    }

    public boolean isConfigured() {
        EyviProperties.Llm llm = properties.getLlm();
        return llm.isEnabled()
                && llm.getApiKey() != null
                && !llm.getApiKey().isBlank()
                && llm.getBaseUrl() != null
                && !llm.getBaseUrl().isBlank();
    }

    public Optional<ParsedIntent> interpret(String message, ChatContext context) {
        if (!isConfigured()) {
            return Optional.empty();
        }
        try {
            String body = mapper.writeValueAsString(requestBody(message, context));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint()))
                    .timeout(Duration.ofMillis(Math.max(1000, properties.getLlm().getTimeoutMs())))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + properties.getLlm().getApiKey())
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response =
                    http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Eyvi LLM responded with HTTP {}; using deterministic fallback.",
                        response.statusCode());
                return Optional.empty();
            }
            return parse(response.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (Exception e) {
            log.warn("Eyvi LLM unavailable ({}); using deterministic fallback.", e.getMessage());
            return Optional.empty();
        }
    }

    private String endpoint() {
        String base = properties.getLlm().getBaseUrl().trim();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + "/chat/completions";
    }

    private Map<String, Object> requestBody(String message, ChatContext context) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", properties.getLlm().getModel());
        body.put("temperature", properties.getLlm().getTemperature());
        body.put("messages", java.util.List.of(
                Map.of("role", "system", "content", SYSTEM_PROMPT),
                Map.of("role", "user", "content", userContent(message, context))));
        body.put("response_format", Map.of("type", "json_object"));
        return body;
    }

    private String userContent(String message, ChatContext context) {
        StringBuilder content = new StringBuilder("Customer message: ").append(message);
        if (context != null) {
            if (context.faceShape() != null && !context.faceShape().isBlank()) {
                content.append("\nKnown face shape: ").append(context.faceShape());
            }
            if (context.lastIntent() != null && !context.lastIntent().isBlank()) {
                content.append("\nPrevious intent: ").append(context.lastIntent());
            }
            if (context.pendingProductId() != null) {
                content.append("\nFrame under discussion (pid): ").append(context.pendingProductId());
            }
            if (!context.safeSeenProductIds().isEmpty()) {
                content.append("\nAlready shown product ids: ").append(context.safeSeenProductIds());
            }
        }
        return content.toString();
    }

    private Optional<ParsedIntent> parse(String body) {
        try {
            JsonNode root = mapper.readTree(body);
            JsonNode content = root.path("choices").path(0).path("message").path("content");
            if (content.isMissingNode() || content.isNull()) {
                return Optional.empty();
            }
            String text = stripFences(content.asText("").trim());
            if (!text.startsWith("{")) {
                int start = text.indexOf('{');
                int end = text.lastIndexOf('}');
                if (start < 0 || end <= start) {
                    return Optional.empty();
                }
                text = text.substring(start, end + 1);
            }
            JsonNode parsed = mapper.readTree(text);
            String intent = parsed.path("intent").asText("").trim().toUpperCase();
            if (!Intents.ALL.contains(intent)) {
                return Optional.empty();
            }
            Map<String, Object> entities = new LinkedHashMap<>();
            JsonNode entityNode = parsed.path("entities");
            if (entityNode.isObject()) {
                entityNode.fields().forEachRemaining(entry -> {
                    JsonNode value = entry.getValue();
                    if (value != null && !value.isNull()) {
                        entities.put(entry.getKey(), mapper.convertValue(value, Object.class));
                    }
                });
            }
            String reply = parsed.path("reply").isNull() ? null : parsed.path("reply").asText(null);
            if (reply != null && reply.isBlank()) {
                reply = null;
            }
            return Optional.of(new ParsedIntent(intent, entities, reply, Intents.requiresAuth(intent)));
        } catch (Exception e) {
            log.debug("Eyvi LLM reply was not valid JSON: {}", e.getMessage());
            return Optional.empty();
        }
    }

    private String stripFences(String text) {
        String cleaned = text;
        if (cleaned.startsWith("```")) {
            int firstNewline = cleaned.indexOf('\n');
            if (firstNewline >= 0) {
                cleaned = cleaned.substring(firstNewline + 1);
            }
            if (cleaned.endsWith("```")) {
                cleaned = cleaned.substring(0, cleaned.length() - 3);
            }
        }
        return cleaned.trim();
    }
}
