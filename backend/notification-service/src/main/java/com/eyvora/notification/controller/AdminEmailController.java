package com.eyvora.notification.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.notification.dto.EmailOutboxResponse;
import com.eyvora.notification.dto.EmailOutboxSummaryResponse;
import com.eyvora.notification.service.EmailOutboxService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Super-admin view of every transactional email the platform rendered.
 *
 * <p>Read-only on purpose: the demo never re-sends or edits a stored email.</p>
 */
@RestController
@RequestMapping("/api/admin/emails")
@PreAuthorize("hasRole('ADMIN')")
public class AdminEmailController {

    private final EmailOutboxService outbox;

    public AdminEmailController(EmailOutboxService outbox) {
        this.outbox = outbox;
    }

    @GetMapping
    public PageResponse<EmailOutboxSummaryResponse> list(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return outbox.list(status, type, page, size);
    }

    @GetMapping("/{notificationId}")
    public EmailOutboxResponse get(@PathVariable Long notificationId) {
        return outbox.get(notificationId);
    }
}
