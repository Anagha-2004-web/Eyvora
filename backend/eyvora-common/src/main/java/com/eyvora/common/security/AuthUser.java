package com.eyvora.common.security;

import java.util.List;

public record AuthUser(Integer uid, String email, String role) {

    public boolean isAdmin() {
        return Roles.ADMIN.equalsIgnoreCase(role);
    }

    public List<String> authorities() {
        return List.of(Roles.authority(role));
    }
}
