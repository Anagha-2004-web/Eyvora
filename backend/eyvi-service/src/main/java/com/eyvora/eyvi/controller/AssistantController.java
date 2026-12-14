package com.eyvora.eyvi.controller;

import com.eyvora.eyvi.dto.ChatRequest;
import com.eyvora.eyvi.dto.ChatResponse;
import com.eyvora.eyvi.dto.EyviConfigResponse;
import com.eyvora.eyvi.dto.ProductCard;
import com.eyvora.eyvi.service.EyviChatService;
import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public Eyvi endpoints. The routes are anonymous at the security layer so the
 * widget loads for visitors; personal intents are still protected inside
 * {@link EyviChatService} with the current JWT.
 */
@RestController
@RequestMapping("/api/assistant")
public class AssistantController {

    private final EyviChatService eyvi;

    public AssistantController(EyviChatService eyvi) {
        this.eyvi = eyvi;
    }

    @GetMapping("/config")
    public EyviConfigResponse config() {
        return eyvi.config();
    }

    @PostMapping("/chat")
    public ChatResponse chat(@Valid @RequestBody ChatRequest request) {
        return eyvi.chat(request);
    }

    /**
     * Live product recommendations for face-shape results and try-on
     * alternatives. Prices, images and availability always come from the
     * catalogue, never from the assistant.
     *
     * @param shape    round / oval / square / heart / diamond / oblong
     * @param category spectacles / sunglasses / contact_lens / all
     * @param limit    maximum number of cards (1-12)
     * @param exclude  optional comma-separated product ids to avoid repeats
     */
    @GetMapping("/recommendations")
    public List<ProductCard> recommendations(
            @RequestParam(name = "shape", required = false) String shape,
            @RequestParam(name = "category", required = false) String category,
            @RequestParam(name = "limit", required = false) Integer limit,
            @RequestParam(name = "exclude", required = false) String exclude) {
        return eyvi.recommendProducts(category, shape, limit, parseIds(exclude));
    }

    private List<Integer> parseIds(String exclude) {
        if (exclude == null || exclude.isBlank()) {
            return List.of();
        }
        List<Integer> ids = new ArrayList<>();
        for (String part : exclude.split(",")) {
            String value = part.trim();
            if (value.isEmpty()) {
                continue;
            }
            try {
                ids.add(Integer.valueOf(value));
            } catch (NumberFormatException ignored) {
                // Ignore malformed ids rather than failing the whole request.
            }
        }
        return ids;
    }
}
