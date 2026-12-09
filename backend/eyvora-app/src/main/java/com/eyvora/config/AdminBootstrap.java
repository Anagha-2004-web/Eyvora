package com.eyvora.config;

import com.eyvora.common.security.Roles;
import com.eyvora.user.entity.User;
import com.eyvora.user.repository.UserRepository;
import com.eyvora.user.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(2)
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.bootstrap.admin-email:}")
    private String adminEmail;

    @Value("${app.bootstrap.admin-password:}")
    private String adminPassword;

    @Value("${app.bootstrap.admin-name:Eyvora Admin}")
    private String adminName;

    @Value("${app.bootstrap.admin-phone:}")
    private String adminPhone;

    public AdminBootstrap(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        long admins = users.countByRoles(Roles.ADMIN_ROLES);
        if (admins > 0) {
            return;
        }
        if (isBlank(adminEmail) || isBlank(adminPassword)) {
            log.warn("No admin account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD to bootstrap the first admin, or create one manually after migrations.");
            return;
        }

        String email = UserService.normalizeEmail(adminEmail);
        String phone = isBlank(adminPhone) ? generateBootstrapPhone() : UserService.normalizePhone(adminPhone);
        if (phone == null || phone.isBlank()) {
            phone = "0000000000";
        }

        if (users.existsByEmailIgnoreCase(email)) {
            User existing = users.findByEmailIgnoreCase(email).orElseThrow();
            existing.setRole(Roles.SUPER_ADMIN);
            existing.setActive(true);
            if (existing.getPasswordHash() == null || existing.getPasswordHash().isBlank()) {
                existing.setPasswordHash(passwordEncoder.encode(adminPassword));
            }
            users.save(existing);
            log.info("Promoted existing user '{}' to admin (password unchanged if already set).", email);
            return;
        }

        // Ensure unique phone if placeholder collides
        String candidatePhone = phone;
        int suffix = 1;
        while (users.existsByPhoneNumber(candidatePhone)) {
            candidatePhone = phone + suffix;
            suffix++;
        }

        User admin = new User();
        admin.setName(isBlank(adminName) ? "Eyvora Admin" : adminName.trim());
        admin.setEmail(email);
        admin.setPhoneNumber(candidatePhone);
        admin.setPasswordHash(passwordEncoder.encode(adminPassword));
        admin.setRole(Roles.SUPER_ADMIN);
        admin.setActive(true);
        users.save(admin);
        log.info("Bootstrapped initial admin account for '{}'.", email);
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

    private String generateBootstrapPhone() {
        return "9000000000";
    }
}
