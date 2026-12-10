package com.eyvora.dealer.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.dealer.DealerStatus;
import com.eyvora.dealer.dto.AdminDealerResponse;
import com.eyvora.dealer.dto.UpdateDealerApprovalRequest;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.dealer.repository.DealerRepository;
import java.time.LocalDateTime;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Super-admin dealer queue and lifecycle actions.
 *
 * <p>Changing {@code approval_status} is enough to go live or dark: the
 * storefront only lists products whose dealer is approved, and the dealer
 * fulfilment APIs require an approved shop.</p>
 */
@Service
public class DealerAdminService {

    private static final Set<String> VALID_STATUSES = Set.of(
            DealerStatus.PENDING,
            DealerStatus.APPROVED,
            DealerStatus.REJECTED,
            DealerStatus.SUSPENDED);

    private final DealerRepository dealers;

    public DealerAdminService(DealerRepository dealers) {
        this.dealers = dealers;
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminDealerResponse> list(String status, String q, int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        String statusFilter = normalize(status);
        String needle = (q == null || q.isBlank()) ? null : "%" + q.trim().toLowerCase() + "%";
        Page<Dealer> result = dealers.search(statusFilter, needle, pageable);
        return PageResponse.from(result.map(this::toResponse));
    }

    @Transactional
    public AdminDealerResponse updateApproval(Integer dealerId, UpdateDealerApprovalRequest request) {
        Dealer dealer = dealers.findById(dealerId)
                .orElseThrow(() -> ApiException.notFound("Dealer not found."));
        String target = request.status() == null ? "" : request.status().trim().toLowerCase();
        if (!VALID_STATUSES.contains(target)) {
            throw ApiException.badRequest("Unknown dealer status: " + request.status());
        }
        String reason = trimTo(request.reason(), 255);
        if ((DealerStatus.REJECTED.equals(target) || DealerStatus.SUSPENDED.equals(target))
                && reason == null) {
            throw ApiException.badRequest("A reason is required when rejecting or suspending a shop.");
        }

        dealer.setApprovalStatus(target);
        if (DealerStatus.APPROVED.equals(target)) {
            dealer.setRejectionReason(null);
            dealer.setApprovedAt(LocalDateTime.now());
            dealer.setApprovedBy(CurrentUser.uid());
        } else {
            dealer.setRejectionReason(reason);
            if (DealerStatus.REJECTED.equals(target) || DealerStatus.PENDING.equals(target)) {
                dealer.setApprovedAt(null);
                dealer.setApprovedBy(null);
            }
        }
        return toResponse(dealers.save(dealer));
    }

    private AdminDealerResponse toResponse(Dealer dealer) {
        return new AdminDealerResponse(
                dealer.getDealerId(),
                dealer.getUserUid(),
                dealer.getShopName(),
                dealer.getSlug(),
                dealer.getLegalName(),
                dealer.getCity(),
                dealer.getState(),
                dealer.getPincode(),
                dealer.getGstNumber(),
                dealer.getContactEmail(),
                dealer.getPhone(),
                dealer.getApprovalStatus(),
                dealer.getRejectionReason(),
                dealer.getCommissionRate(),
                dealer.getLogoUrl(),
                dealer.getApprovedAt(),
                dealer.getApprovedBy(),
                dealer.getCreatedAt()
        );
    }

    private String normalize(String value) {
        return (value == null || value.isBlank()) ? null : value.trim().toLowerCase();
    }

    private String trimTo(String value, int max) {
        if (value == null) return null;
        String trimmed = value.trim();
        if (trimmed.isEmpty()) return null;
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }
}
