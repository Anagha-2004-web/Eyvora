package com.eyvora.dealer;

/**
 * Lifecycle of a dealer shop.
 *
 * <p>Only an {@link #APPROVED} dealer may sell: the storefront query and the
 * dealer-scoped APIs treat every other state as "not live".</p>
 */
public final class DealerStatus {

    public static final String PENDING = "pending";
    public static final String APPROVED = "approved";
    public static final String REJECTED = "rejected";
    public static final String SUSPENDED = "suspended";

    private DealerStatus() {
    }

    public static boolean isLive(String status) {
        return APPROVED.equalsIgnoreCase(status);
    }
}
