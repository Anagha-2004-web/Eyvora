package com.eyvora.auth.controller;

import com.eyvora.auth.dto.AuthResponse;
import com.eyvora.auth.dto.LoginRequest;
import com.eyvora.auth.dto.RegisterRequest;
import com.eyvora.auth.service.AuthService;
import com.eyvora.common.api.MessageResponse;
import com.eyvora.user.dto.UserResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/logout")
    public MessageResponse logout() {
        // JWT is stateless. The client removes the token. No token table is used.
        return new MessageResponse("Signed out successfully.");
    }

    @GetMapping("/me")
    public UserResponse me() {
        return authService.me();
    }
}
