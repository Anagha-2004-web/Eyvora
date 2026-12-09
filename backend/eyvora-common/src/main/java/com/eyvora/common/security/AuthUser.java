package com.eyvora.common.security;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

public record AuthUser(Integer uid, String email, String role) {

    public boolean isAdmin() {
        return Roles.isAdmin(role);
    }

    public boolean isSuperAdmin() {
        return Roles.SUPER_ADMIN.equalsIgnoreCase(role);
    }

    public boolean isDealer() {
        return Roles.isDealer(role);
    }

    public boolean isCustomer() {
        return Roles.isCustomer(role);
    }

    /**
     * Granted authorities. The canonical role is always present; aliases are
     * added too so pre-marketplace annotations such as
     * {@code @PreAuthorize("hasRole('ADMIN')")} keep working for super admins.
     */
    public List<String> authorities() {
        Set<String> granted = new LinkedHashSet<>();
        if (isAdmin()) {
            granted.add(Roles.authority(Roles.SUPER_ADMIN));
            granted.add(Roles.authority(Roles.ADMIN));
        } else if (isDealer()) {
            granted.add(Roles.authority(Roles.DEALER));
            granted.add(Roles.authority(Roles.SELLER));
        } else {
            granted.add(Roles.authority(Roles.CUSTOMER));
            granted.add(Roles.authority(Roles.USER));
        }
        return List.copyOf(granted);
    }
}
