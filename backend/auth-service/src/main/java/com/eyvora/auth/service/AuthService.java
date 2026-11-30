package com.eyvora.auth.service;

import com.eyvora.auth.dto.AuthResponse;
import com.eyvora.auth.dto.LoginRequest;
import com.eyvora.auth.dto.RegisterRequest;
import com.eyvora.auth.security.JwtService;
import com.eyvora.common.exception.ApiException;
import com.eyvora.notification.service.EmailNotificationService;
import com.eyvora.user.dto.UserResponse;
import com.eyvora.user.entity.User;
import com.eyvora.user.service.UserService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailNotificationService notifications;

    public AuthService(UserService userService, PasswordEncoder passwordEncoder, JwtService jwtService,
                       EmailNotificationService notifications) {
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.notifications = notifications;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw ApiException.badRequest("Password and confirmation do not match.");
        }
        User user = userService.create(
                request.name(),
                request.phoneNumber(),
                request.email(),
                request.password()
        );
        // Runs after the registration transaction commits, on a background thread.
        // A mail failure never affects signup.
        notifications.welcomeAfterRegistration(user.getUid(), user.getName(), user.getEmail());
        return issue(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userService.findByIdentifier(request.identifier());
        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid email/phone or password.");
        }
        if (!Boolean.TRUE.equals(user.getActive())) {
            throw ApiException.forbidden("This account has been deactivated. Please contact support.");
        }
        return issue(user);
    }

    @Transactional(readOnly = true)
    public UserResponse me() {
        return userService.me();
    }

    private AuthResponse issue(User user) {
        String token = jwtService.generate(user);
        return AuthResponse.bearer(token, jwtService.expirySeconds(), userService.toResponse(user));
    }
}
