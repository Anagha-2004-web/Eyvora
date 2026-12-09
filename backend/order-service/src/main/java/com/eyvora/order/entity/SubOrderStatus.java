package com.eyvora.order.entity;

import com.eyvora.common.exception.ApiException;
import java.util.Map;
import java.util.Set;

/**
 * Status vocabulary for a per-dealer sub-order.
 *
 * <p>Transitions are validated in one place so the dealer UI and the admin UI
 * can never skip steps (for example packing an order that was never
 * confirmed).</p>
 */
public final class SubOrderStatus {

    public static final String PENDING = "pending";
    public static final String CONFIRMED = "confirmed";
    public static final String PACKED = "packed";
    public static final String SHIPPED = "shipped";
    public static final String OUT_FOR_DELIVERY = "out_for_delivery";
    public static final String DELIVERED = "delivered";
    public static final String CANCELLED = "cancelled";

    private static final Map<String, Set<String>> ALLOWED = Map.of(
            PENDING, Set.of(CONFIRMED, CANCELLED),
            CONFIRMED, Set.of(PACKED, CANCELLED),
            PACKED, Set.of(SHIPPED, CANCELLED),
            SHIPPED, Set.of(OUT_FOR_DELIVERY, DELIVERED),
            OUT_FOR_DELIVERY, Set.of(DELIVERED),
            DELIVERED, Set.of(),
            CANCELLED, Set.of());

    private SubOrderStatus() {
    }

    public static boolean isTerminal(String status) {
        return DELIVERED.equalsIgnoreCase(status) || CANCELLED.equalsIgnoreCase(status);
    }

    public static void requireTransition(String from, String to) {
        String current = from == null ? PENDING : from.trim().toLowerCase();
        String target = to == null ? "" : to.trim().toLowerCase();
        if (!ALLOWED.getOrDefault(current, Set.of()).contains(target)) {
            throw ApiException.conflict("Cannot move this shipment from " + current + " to " + target + ".");
        }
    }
}
