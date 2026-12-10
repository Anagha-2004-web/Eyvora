package com.eyvora.dealer.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.dealer.dto.AdminDealerResponse;
import com.eyvora.dealer.dto.UpdateDealerApprovalRequest;
import com.eyvora.dealer.service.DealerAdminService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Super-admin marketplace oversight: dealer queue and approvals. */
@RestController
@RequestMapping("/api/admin/dealers")
@PreAuthorize("hasRole('ADMIN')")
public class AdminDealerController {

    private final DealerAdminService dealerAdmin;

    public AdminDealerController(DealerAdminService dealerAdmin) {
        this.dealerAdmin = dealerAdmin;
    }

    @GetMapping
    public PageResponse<AdminDealerResponse> list(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return dealerAdmin.list(status, q, page, size);
    }

    @PatchMapping("/{dealerId}/approval")
    public AdminDealerResponse updateApproval(@PathVariable Integer dealerId,
                                              @Valid @RequestBody UpdateDealerApprovalRequest request) {
        return dealerAdmin.updateApproval(dealerId, request);
    }
}
