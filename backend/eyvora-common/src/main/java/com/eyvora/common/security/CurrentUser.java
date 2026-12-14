package com.eyvora.common.security;

import com.eyvora.common.exception.ApiException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {

    private CurrentUser() {
    }

    public static AuthUser require() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof AuthUser user)) {
            throw ApiException.unauthorized("Please sign in to continue.");
        }
        return user;
    }

    public static Integer uid() {
        return require().uid();
    }

    /**
     * Returns the signed-in uid, or {@code null} for an anonymous request.
     * Used by public endpoints (such as the assistant) that must still expose
     * personal data only when a valid JWT is present.
     */
    public static Integer uidOrNull() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof AuthUser user)) {
            return null;
        }
        return user.uid();
    }
}
