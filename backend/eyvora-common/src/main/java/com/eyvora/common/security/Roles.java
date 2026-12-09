package com.eyvora.common.security;

import java.util.List;
import java.util.Locale;

/**
 * Role vocabulary for the marketplace.
 *
 * <p>Canonical roles are {@code customer}, {@code dealer} and
 * {@code super_admin}. The pre-marketplace names ({@code user}, {@code admin},
 * {@code seller}) remain valid on input and in old database rows so the app can
 * be migrated in place without breaking existing sessions.</p>
 */
public final class Roles {

    public static final String CUSTOMER = "customer";
    public static final String DEALER = "dealer";
    public static final String SUPER_ADMIN = "super_admin";

    /** Legacy aliases kept for backwards compatibility. */
    public static final String USER = "user";
    public static final String ADMIN = "admin";
    public static final String SELLER = "seller";

    /** Roles that authenticate as an administrator. */
    public static final List<String> ADMIN_ROLES = List.of(SUPER_ADMIN, ADMIN);

    /** Roles that authenticate as a dealer shop. */
    public static final List<String> DEALER_ROLES = List.of(DEALER, SELLER);

    private Roles() {
    }

    public static boolean isAdmin(String role) {
        return SUPER_ADMIN.equalsIgnoreCase(role) || ADMIN.equalsIgnoreCase(role);
    }

    public static boolean isDealer(String role) {
        return DEALER.equalsIgnoreCase(role) || SELLER.equalsIgnoreCase(role);
    }

    public static boolean isCustomer(String role) {
        return role == null || role.isBlank() || CUSTOMER.equalsIgnoreCase(role) || USER.equalsIgnoreCase(role);
    }

    /**
     * Maps a legacy or mixed-case role onto its canonical marketplace value.
     * Unknown values are returned lower-cased so validation can reject them.
     */
    public static String canonical(String role) {
        if (role == null || role.isBlank()) {
            return CUSTOMER;
        }
        String value = role.trim().toLowerCase(Locale.ROOT);
        return switch (value) {
            case USER -> CUSTOMER;
            case ADMIN -> SUPER_ADMIN;
            case SELLER -> DEALER;
            default -> value;
        };
    }

    public static String authority(String role) {
        String value = (role == null || role.isBlank()) ? CUSTOMER : role.trim();
        return "ROLE_" + value.toUpperCase(Locale.ROOT);
    }
}
