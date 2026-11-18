package com.eyvora.common.security;

public final class Roles {

    public static final String USER = "user";
    public static final String ADMIN = "admin";
    public static final String SELLER = "seller";

    private Roles() {
    }

    public static String authority(String role) {
        return "ROLE_" + (role == null ? USER : role).toUpperCase();
    }
}
