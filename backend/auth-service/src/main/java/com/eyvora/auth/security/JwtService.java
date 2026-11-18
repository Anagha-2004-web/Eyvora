package com.eyvora.auth.security;

import com.eyvora.user.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    @Value("${app.jwt.secret}")
    private String secret;

    @Value("${app.jwt.expiry-minutes:120}")
    private long expiryMinutes;

    private SecretKey key;

    @PostConstruct
    void init() {
        byte[] bytes = secret == null ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes (256 bits).");
        }
        this.key = Keys.hmacShaKeyFor(bytes);
    }

    public String generate(User user) {
        Instant now = Instant.now();
        Instant expiry = now.plusSeconds(expirySeconds());
        return Jwts.builder()
                .subject(String.valueOf(user.getUid()))
                .claim("uid", user.getUid())
                .claim("email", user.getEmail())
                .claim("role", user.getRole())
                .issuer("eyvora")
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(key)
                .compact();
    }

    public Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .requireIssuer("eyvora")
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public long expirySeconds() {
        return expiryMinutes * 60;
    }

    public long expiryMinutes() {
        return expiryMinutes;
    }
}
