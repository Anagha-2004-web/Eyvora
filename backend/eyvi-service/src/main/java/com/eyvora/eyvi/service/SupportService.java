package com.eyvora.eyvi.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.eyvi.config.EyviProperties;
import com.eyvora.eyvi.dto.ContactRequest;
import com.eyvora.eyvi.dto.ContactResponse;
import com.eyvora.eyvi.dto.ContactUpdateRequest;
import com.eyvora.eyvi.dto.FaqItem;
import com.eyvora.eyvi.dto.SupportConfigResponse;
import com.eyvora.eyvi.dto.SupportContactResponse;
import com.eyvora.eyvi.entity.SupportContact;
import com.eyvora.eyvi.repository.SupportContactRepository;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Contact Us storage and the public support configuration.
 *
 * <p>The same message cannot create two tickets within the dedupe window; the
 * original reference is returned instead of pretending a new ticket exists.</p>
 */
@Service
public class SupportService {

    public static final List<String> CATEGORIES = List.of(
            "Product Enquiry",
            "Order Support",
            "Payment Issue",
            "Return/Replacement",
            "Technical Support",
            "Other");

    public static final List<String> INTERESTS = List.of(
            "Spectacles", "Sunglasses", "Contact Lens");

    public static final List<String> PURPOSES = List.of(
            "Personal", "Daily", "Office", "Fashion", "Prescription");

    private static final long CONTACT_DEDUPE_WINDOW_MS = 15L * 60L * 1000L;

    private static final String RESPONSE_TIME =
            "We usually reply within one business day.";

    private static final List<FaqItem> FAQS = List.of(
            new FaqItem("How long does delivery take?",
                    "Orders are dispatched within 1-2 business days. Delivery usually takes "
                            + "3-7 business days across India. Multi-shop orders show a separate "
                            + "tracking timeline for each shipment."),
            new FaqItem("Can I return or exchange a frame?",
                    "Yes. Unused frames in their original condition can be returned within "
                            + "14 days of delivery. Start from your Orders page or contact us "
                            + "with your order number."),
            new FaqItem("Do you accept prescriptions?",
                    "Yes. Add your prescription during checkout or upload it from your profile. "
                            + "Our opticians verify it before the lenses are made."),
            new FaqItem("How does virtual try-on work?",
                    "Virtual try-on uses your camera to track your face in real time and overlays "
                            + "real frames. Fit feedback is a visual estimate, not an optical "
                            + "measurement. Photos never leave your device."),
            new FaqItem("How do I track my order?",
                    "Open Orders in your account to see live status and tracking. Eyvi can also "
                            + "look it up for you once you are signed in."),
            new FaqItem("Is payment secure?",
                    "Payments are handled by Razorpay. Eyvora never sees or stores your card "
                            + "details. Cash on Delivery is available on eligible orders."));

    private static final Map<String, String> STATUS_ALIASES = Map.of(
            "open", SupportContact.STATUS_OPEN,
            "in_progress", SupportContact.STATUS_IN_PROGRESS,
            "in-progress", SupportContact.STATUS_IN_PROGRESS,
            "in progress", SupportContact.STATUS_IN_PROGRESS,
            "resolved", SupportContact.STATUS_RESOLVED);

    private final SupportContactRepository contacts;
    private final EyviProperties properties;

    public SupportService(SupportContactRepository contacts, EyviProperties properties) {
        this.contacts = contacts;
        this.properties = properties;
    }

    public SupportConfigResponse config() {
        EyviProperties.Support support = properties.getSupport();
        return new SupportConfigResponse(
                support.getEmail(),
                support.getWhatsapp(),
                support.getWhatsappDisplay(),
                support.getHours(),
                RESPONSE_TIME,
                FAQS,
                CATEGORIES,
                INTERESTS,
                PURPOSES);
    }

    // No outer transaction: a concurrent duplicate insert fails on the unique
    // dedupe key without poisoning the transaction that reads the winner back.
    public ContactResponse submit(ContactRequest request) {
        String category = normaliseCategory(request.category());
        String fullName = SupportRefs.collapse(request.fullName());
        String email = request.email().trim();
        String message = request.message().trim();
        String phone = request.phone() == null || request.phone().isBlank()
                ? null
                : request.phone().trim();
        if (phone != null) {
            String digits = phone.replaceAll("\\D", "");
            if (digits.length() < 7 || digits.length() > 15) {
                throw ApiException.badRequest("Please enter a valid phone number (7-15 digits).");
            }
        }

        String dedupeKey = SupportRefs.bucketKey(
                CONTACT_DEDUPE_WINDOW_MS,
                email.toLowerCase(Locale.ROOT),
                category.toLowerCase(Locale.ROOT),
                SupportRefs.collapse(message).toLowerCase(Locale.ROOT));

        var existing = contacts.findByDedupeKey(dedupeKey);
        if (existing.isPresent()) {
            return duplicate(existing.get());
        }

        SupportContact contact = new SupportContact();
        contact.setReference(SupportRefs.contact());
        contact.setUserUid(CurrentUser.uidOrNull());
        contact.setFullName(fullName);
        contact.setEmail(email);
        contact.setPhone(phone);
        contact.setCategory(category);
        contact.setMessage(message);
        contact.setStatus(SupportContact.STATUS_OPEN);
        contact.setDedupeKey(dedupeKey);

        try {
            contacts.saveAndFlush(contact);
        } catch (DataIntegrityViolationException raced) {
            // A double-click or retry can race the same dedupe key. Return the
            // row that won instead of failing the request.
            SupportContact stored = contacts.findByDedupeKey(dedupeKey)
                    .orElseThrow(() -> ApiException.badRequest(
                            "We could not save your message. Please try again."));
            return duplicate(stored);
        }

        return new ContactResponse(
                contact.getReference(),
                false,
                contact.getStatus(),
                "Thanks — your message is with our support team.");
    }

    public PageResponse<SupportContactResponse> list(String status, int page, int size) {
        String normalised = normaliseStatusOrNull(status);
        PageRequest pageable = PageRequest.of(Math.max(0, page), clampSize(size));
        return PageResponse.from(contacts.search(normalised, pageable).map(this::toResponse));
    }

    public SupportContactResponse get(Long id) {
        return toResponse(find(id));
    }

    @Transactional
    public SupportContactResponse update(Long id, ContactUpdateRequest request) {
        SupportContact contact = find(id);
        contact.setStatus(normaliseStatus(request.status()));
        if (request.adminNote() != null) {
            contact.setAdminNote(request.adminNote().trim().isEmpty()
                    ? null
                    : request.adminNote().trim());
        }
        return toResponse(contacts.save(contact));
    }

    private SupportContact find(Long id) {
        return contacts.findById(id)
                .orElseThrow(() -> ApiException.notFound("Contact message not found."));
    }

    private ContactResponse duplicate(SupportContact contact) {
        return new ContactResponse(
                contact.getReference(),
                true,
                contact.getStatus(),
                "We already received this message. Your reference is "
                        + contact.getReference() + ".");
    }

    private SupportContactResponse toResponse(SupportContact contact) {
        return new SupportContactResponse(
                contact.getContactId(),
                contact.getReference(),
                contact.getUserUid(),
                contact.getFullName(),
                contact.getEmail(),
                contact.getPhone(),
                contact.getCategory(),
                contact.getMessage(),
                contact.getStatus(),
                contact.getAdminNote(),
                contact.getCreatedAt(),
                contact.getUpdatedAt());
    }

    private String normaliseCategory(String value) {
        String wanted = SupportRefs.collapse(value);
        for (String category : CATEGORIES) {
            if (category.equalsIgnoreCase(wanted)
                    || category.replace("/", "").equalsIgnoreCase(wanted.replace("/", ""))) {
                return category;
            }
        }
        throw ApiException.badRequest("Please choose a valid subject.");
    }

    private String normaliseStatus(String value) {
        String status = STATUS_ALIASES.get(SupportRefs.lower(value));
        if (status == null) {
            throw ApiException.badRequest("Invalid contact status.");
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
