package com.eyvora.eyvi.controller;

import com.eyvora.eyvi.dto.LeadRequest;
import com.eyvora.eyvi.dto.LeadResponse;
import com.eyvora.eyvi.service.LeadService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public lead capture for the multi-step WhatsApp style form. The service
 * validates every answer again on the server and deduplicates retries.
 */
@RestController
@RequestMapping("/api/lead")
public class LeadController {

    private final LeadService leads;

    public LeadController(LeadService leads) {
        this.leads = leads;
    }

    @PostMapping
    public LeadResponse submit(@Valid @RequestBody LeadRequest request) {
        return leads.submit(request);
    }
}
