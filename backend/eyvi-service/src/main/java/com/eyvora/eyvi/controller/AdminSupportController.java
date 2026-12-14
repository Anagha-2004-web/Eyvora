package com.eyvora.eyvi.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.eyvi.dto.ContactUpdateRequest;
import com.eyvora.eyvi.dto.LeadAdminResponse;
import com.eyvora.eyvi.dto.LeadUpdateRequest;
import com.eyvora.eyvi.dto.SupportContactResponse;
import com.eyvora.eyvi.service.LeadService;
import com.eyvora.eyvi.service.SupportService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Super-admin triage for contact messages and captured leads.
 */
@RestController
@RequestMapping("/api/admin/support")
@PreAuthorize("hasRole('ADMIN')")
public class AdminSupportController {

    private final SupportService support;
    private final LeadService leads;

    public AdminSupportController(SupportService support, LeadService leads) {
        this.support = support;
        this.leads = leads;
    }

    @GetMapping("/contacts")
    public PageResponse<SupportContactResponse> contacts(
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size) {
        return support.list(status, page, size);
    }

    @GetMapping("/contacts/{id}")
    public SupportContactResponse contact(@PathVariable Long id) {
        return support.get(id);
    }

    @PatchMapping("/contacts/{id}")
    public SupportContactResponse updateContact(
            @PathVariable Long id,
            @Valid @RequestBody ContactUpdateRequest request) {
        return support.update(id, request);
    }

    @GetMapping("/leads")
    public PageResponse<LeadAdminResponse> leads(
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size) {
        return leads.list(status, page, size);
    }

    @PatchMapping("/leads/{id}")
    public LeadAdminResponse updateLead(
            @PathVariable Long id,
            @Valid @RequestBody LeadUpdateRequest request) {
        return leads.update(id, request);
    }
}
