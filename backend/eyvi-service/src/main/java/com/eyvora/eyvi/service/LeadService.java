package com.eyvora.eyvi.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.eyvi.dto.LeadAdminResponse;
import com.eyvora.eyvi.dto.LeadRequest;
import com.eyvora.eyvi.dto.LeadResponse;
import com.eyvora.eyvi.dto.LeadUpdateRequest;
import com.eyvora.eyvi.entity.Lead;
import com.eyvora.eyvi.repository.LeadRepository;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * WhatsApp lead capture for the multi-step style form.
 *
 * <p>The same number and answers cannot create duplicate leads within 24 hours;
 * the original reference is returned so the UI never claims a second success.</p>
 */
@Service
public class LeadService {

    private static final long LEAD_DEDUPE_WINDOW_MS = 24L * 60L * 60L * 1000L;

    private static final Map<String, String> STATUS_ALIASES = Map.of(
            "new", Lead.STATUS_NEW,
            "contacted", Lead.STATUS_CONTACTED,
            "qualified", Lead.STATUS_QUALIFIED,
            "converted", Lead.STATUS_QUALIFIED,
            "closed", Lead.STATUS_CLOSED);

    private final LeadRepository leads;

    public LeadService(LeadRepository leads) {
        this.leads = leads;
    }

    // No outer transaction: a concurrent duplicate insert fails on the unique
    // dedupe key without poisoning the transaction that reads the winner back.
    public LeadResponse submit(LeadRequest request) {
        String interest = normaliseInterest(request.interest());
        String purpose = normalisePurpose(request.purpose());
        String countryCode = normaliseCountryCode(request.countryCode());
        String number = normaliseNumber(request.whatsappNumber());

        String dedupeKey = SupportRefs.bucketKey(
                LEAD_DEDUPE_WINDOW_MS,
                countryCode,
                number,
                interest.toLowerCase(java.util.Locale.ROOT),
                purpose.toLowerCase(java.util.Locale.ROOT));

        var existing = leads.findByDedupeKey(dedupeKey);
        if (existing.isPresent()) {
            return duplicate(existing.get());
        }

        Lead lead = new Lead();
        lead.setReference(SupportRefs.lead());
        lead.setUserUid(CurrentUser.uidOrNull());
        lead.setInterest(interest);
        lead.setPurpose(purpose);
        lead.setCountryCode(countryCode);
        lead.setWhatsappNumber(number);
        lead.setStatus(Lead.STATUS_NEW);
        lead.setDedupeKey(dedupeKey);

        try {
            leads.saveAndFlush(lead);
        } catch (DataIntegrityViolationException raced) {
            Lead stored = leads.findByDedupeKey(dedupeKey)
                    .orElseThrow(() -> ApiException.badRequest(
                            "We could not save your details. Please try again."));
            return duplicate(stored);
        }

        return new LeadResponse(
                lead.getReference(),
                false,
                lead.getStatus(),
                "Thank you! We've received your preferences and will contact you on WhatsApp shortly.");
    }

    public PageResponse<LeadAdminResponse> list(String status, int page, int size) {
        String normalised = normaliseStatusOrNull(status);
        PageRequest pageable = PageRequest.of(Math.max(0, page), clampSize(size));
        return PageResponse.from(leads.search(normalised, pageable).map(this::toResponse));
    }

    @Transactional
    public LeadAdminResponse update(Long id, LeadUpdateRequest request) {
        Lead lead = leads.findById(id)
                .orElseThrow(() -> ApiException.notFound("Lead not found."));
        lead.setStatus(normaliseStatus(request.status()));
        return toResponse(leads.save(lead));
    }

    private LeadResponse duplicate(Lead lead) {
        return new LeadResponse(
                lead.getReference(),
                true,
                lead.getStatus(),
                "We already have your details. Your reference is " + lead.getReference() + ".");
    }

    private LeadAdminResponse toResponse(Lead lead) {
        return new LeadAdminResponse(
                lead.getLeadId(),
                lead.getReference(),
                lead.getUserUid(),
                lead.getInterest(),
                lead.getPurpose(),
                lead.getCountryCode(),
                lead.getWhatsappNumber(),
                lead.getStatus(),
                lead.getCreatedAt(),
                lead.getUpdatedAt());
    }

    private String normaliseInterest(String value) {
        String wanted = SupportRefs.lower(value).replace("_", "").replace("-", "").replace(" ", "");
        if ("spectacles".equals(wanted) || "eyeglasses".equals(wanted) || "frames".equals(wanted)) {
            return "Spectacles";
        }
        if ("sunglasses".equals(wanted) || "sunglass".equals(wanted) || "sunnies".equals(wanted)) {
            return "Sunglasses";
        }
        if ("contactlens".equals(wanted) || "contactlenses".equals(wanted)
                || "lens".equals(wanted) || "lenses".equals(wanted) || "contacts".equals(wanted)) {
            return "Contact Lens";
        }
        throw ApiException.badRequest("Please choose what you are looking for.");
    }

    private String normalisePurpose(String value) {
        String wanted = SupportRefs.lower(value).replace("_", "").replace("-", "").replace(" ", "");
        for (String purpose : List.of("Personal", "Daily", "Office", "Fashion", "Prescription")) {
            if (purpose.toLowerCase(java.util.Locale.ROOT).equals(wanted)) {
                return purpose;
            }
        }
        throw ApiException.badRequest("Please choose what the eyewear is for.");
    }

    private String normaliseCountryCode(String value) {
        String code = value == null ? "" : value.trim().replaceAll("\\s+", "");
        if (!code.startsWith("+")) {
            code = "+" + code;
        }
        if (!code.matches("^\\+[0-9]{1,4}$")) {
            throw ApiException.badRequest("Please choose a valid country code.");
        }
        return code;
    }

    private String normaliseNumber(String value) {
        String digits = value == null ? "" : value.replaceAll("[^0-9]", "");
        if (digits.length() < 7 || digits.length() > 15) {
            throw ApiException.badRequest("WhatsApp number must be 7-15 digits.");
        }
        return digits;
    }

    private String normaliseStatus(String value) {
        String status = STATUS_ALIASES.get(SupportRefs.lower(value));
        if (status == null) {
            throw ApiException.badRequest("Invalid lead status.");
        }
        return status;
    }

    private String normaliseStatusOrNull(String value) {
        if (value == null || value.isBlank() || "all".equalsIgnoreCase(value.trim())) {
            return null;
        }
        return normaliseStatus(value);
    }

    private int clampSize(int size) {
        return Math.max(1, Math.min(100, size));
    }
}
