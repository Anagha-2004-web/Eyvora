package com.eyvora.eyvi.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Runtime configuration for Eyvi.
 *
 * <p>The LLM adapter is provider-agnostic: any OpenAI-compatible
 * chat-completions endpoint works (Gemini, OpenAI, Groq, a local Ollama
 * server, ...). The API key lives only here, in the backend process, and is
 * never returned to the browser.</p>
 */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.eyvi")
public class EyviProperties {

    private Llm llm = new Llm();
    private Support support = new Support();

    @Getter
    @Setter
    public static class Llm {
        private boolean enabled = true;
        private String baseUrl = "https://generativelanguage.googleapis.com/v1beta/openai";
        private String apiKey = "";
        private String model = "gemini-2.5-flash";
        private int timeoutMs = 20000;
        private double temperature = 0.3;
    }

    @Getter
    @Setter
    public static class Support {
        private String email = "hello@eyvora.local";
        private String whatsapp = "";
        private String whatsappDisplay = "";
        private String hours = "Mon-Sat, 10am-7pm IST";
    }
}
