package com.eyvora.user.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.AuthUser;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.common.security.Roles;
import com.eyvora.user.dto.ChangePasswordRequest;
import com.eyvora.user.dto.UpdateProfileRequest;
import com.eyvora.user.dto.UserResponse;
import com.eyvora.user.entity.User;
import com.eyvora.user.repository.UserRepository;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    public static String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    public static String normalizePhone(String phone) {
        return phone == null ? null : phone.replaceAll("[^0-9+]", "");
    }

    @Transactional
    public User create(String name, String phone, String email, String rawPassword) {
        String normalizedEmail = normalizeEmail(email);
        String normalizedPhone = normalizePhone(phone);
        if (users.existsByEmailIgnoreCase(normalizedEmail)) {
            throw ApiException.conflict("An account with this email already exists.");
        }
        if (users.existsByPhoneNumber(normalizedPhone)) {
            throw ApiException.conflict("An account with this phone number already exists.");
        }
        User user = new User();
        user.setName(name.trim());
        user.setPhoneNumber(normalizedPhone);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(Roles.CUSTOMER);
        user.setActive(true);
        return users.save(user);
    }

    @Transactional(readOnly = true)
    public User require(Integer uid) {
        return users.findById(uid)
                .orElseThrow(() -> ApiException.notFound("User account not found."));
    }

    @Transactional(readOnly = true)
    public User findByIdentifier(String identifier) {
        String value = identifier == null ? "" : identifier.trim();
        if (value.contains("@")) {
            return users.findByEmailIgnoreCase(value.toLowerCase(Locale.ROOT)).orElse(null);
        }
        String phone = normalizePhone(value);
        User byPhone = users.findByPhoneNumber(phone).orElse(null);
        if (byPhone != null) {
            return byPhone;
        }
        return users.findByEmailIgnoreCase(value.toLowerCase(Locale.ROOT)).orElse(null);
    }

    @Transactional(readOnly = true)
    public UserResponse me() {
        return toResponse(require(CurrentUser.uid()));
    }

    @Transactional
    public UserResponse updateProfile(UpdateProfileRequest request) {
        User user = require(CurrentUser.uid());
        String email = normalizeEmail(request.email());
        String phone = normalizePhone(request.phoneNumber());

        users.findByEmailIgnoreCase(email)
                .filter(other -> !other.getUid().equals(user.getUid()))
                .ifPresent(other -> {
                    throw ApiException.conflict("This email is already used by another account.");
                });
        users.findByPhoneNumber(phone)
                .filter(other -> !other.getUid().equals(user.getUid()))
                .ifPresent(other -> {
                    throw ApiException.conflict("This phone number is already used by another account.");
                });

        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPhoneNumber(phone);
        return toResponse(users.save(user));
    }

    @Transactional
    public void changePassword(ChangePasswordRequest request) {
        User user = require(CurrentUser.uid());
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Your current password is incorrect.");
        }
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw ApiException.badRequest("New password and confirmation do not match.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Choose a password different from your current one.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        users.save(user);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> adminList(String q, int page, int size) {
        String query = (q == null || q.isBlank()) ? null : q.trim();
        int safeSize = Math.min(Math.max(size, 1), 100);
        Page<User> result = users.search(query,
                PageRequest.of(Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "uid")));
        return PageResponse.from(result.map(this::toResponse));
    }

    @Transactional
    public UserResponse setActive(Integer uid, boolean active) {
        User actor = require(CurrentUser.uid());
        if (!active && actor.getUid().equals(uid)) {
            throw ApiException.conflict("You cannot deactivate your own account.");
        }
        User user = require(uid);
        if (!active && user.isAdmin() && users.countByRoles(Roles.ADMIN_ROLES) <= 1) {
            throw ApiException.conflict("At least one active administrator must remain.");
        }
        user.setActive(active);
        return toResponse(users.save(user));
    }

    @Transactional
    public UserResponse setRole(Integer uid, String role) {
        User actor = require(CurrentUser.uid());
        String normalized = Roles.canonical(role);
        if (!Roles.CUSTOMER.equals(normalized)
                && !Roles.DEALER.equals(normalized)
                && !Roles.SUPER_ADMIN.equals(normalized)) {
            throw ApiException.badRequest("Invalid role.");
        }
        User user = require(uid);
        if (actor.getUid().equals(uid) && !normalized.equalsIgnoreCase(user.getRole())) {
            throw ApiException.conflict("You cannot change your own role.");
        }
        if (user.isAdmin() && !Roles.SUPER_ADMIN.equals(normalized)
                && users.countByRoles(Roles.ADMIN_ROLES) <= 1) {
            throw ApiException.conflict("At least one administrator must remain.");
        }
        user.setRole(normalized);
        return toResponse(users.save(user));
    }

    public UserResponse toResponse(User user) {
        return new UserResponse(
                user.getUid(),
                user.getName(),
                user.getPhoneNumber(),
                user.getEmail(),
                user.getRole(),
                user.getActive(),
                user.getCreatedAt()
        );
    }

    public AuthUser toAuthUser(User user) {
        return new AuthUser(user.getUid(), user.getEmail(), user.getRole());
    }
}
