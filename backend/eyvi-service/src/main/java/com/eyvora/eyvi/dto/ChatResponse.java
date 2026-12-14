package com.eyvora.eyvi.dto;

import java.util.List;
import java.util.Map;

public record ChatResponse(
        String reply,
        String intent,
        boolean authRequired,
        List<ProductCard> products,
        CartView cart,
        List<OrderView> orders,
        OrderView order,
        List<ActionLink> actions,
        Map<String, Object> meta
) {
    public static ChatResponse text(String reply, String intent) {
        return new ChatResponse(reply, intent, false, List.of(), null, List.of(), null,
                List.of(), Map.of());
    }
}
