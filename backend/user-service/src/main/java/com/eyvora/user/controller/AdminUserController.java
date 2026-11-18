package com.eyvora.user.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.user.dto.UpdateUserRoleRequest;
import com.eyvora.user.dto.UpdateUserStatusRequest;
import com.eyvora.user.dto.UserResponse;
import com.eyvora.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

    private final UserService userService;

    public AdminUserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public PageResponse<UserResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return userService.adminList(q, page, size);
    }

    @PatchMapping("/{uid}/status")
    public UserResponse setStatus(@PathVariable Integer uid,
                                  @Valid @RequestBody UpdateUserStatusRequest request) {
        return userService.setActive(uid, request.active());
    }

    @PatchMapping("/{uid}/role")
    public UserResponse setRole(@PathVariable Integer uid,
                                @Valid @RequestBody UpdateUserRoleRequest request) {
        return userService.setRole(uid, request.role());
    }
}
