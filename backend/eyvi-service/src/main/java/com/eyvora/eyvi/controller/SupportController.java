package com.eyvora.eyvi.controller;

import com.eyvora.eyvi.dto.ContactRequest;
import com.eyvora.eyvi.dto.ContactResponse;
import com.eyvora.eyvi.dto.SupportConfigResponse;
import com.eyvora.eyvi.service.SupportService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public support endpoints used by the About / Contact Us page and the footer.
 * They are anonymous so guests can reach support, but they only ever expose
 * configured contact details and the message the visitor just submitted.
 */
@RestController
@RequestMapping("/api/support")
public class SupportController {

    private final SupportService support;

    public SupportController(SupportService support) {
        this.support = support;
    }

    @GetMapping("/config")
    public SupportConfigResponse config() {
        return support.config();
    }

    @PostMapping("/contact")
    public ContactResponse contact(@Valid @RequestBody ContactRequest request) {
        return support.submit(request);
    }
}
