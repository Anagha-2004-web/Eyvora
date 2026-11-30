package com.eyvora.user.service;

import com.eyvora.common.api.MessageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.user.dto.PrescriptionResponse;
import com.eyvora.user.dto.SavePrescriptionRequest;
import com.eyvora.user.entity.UserPrescription;
import com.eyvora.user.repository.UserPrescriptionRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PrescriptionService {

    private final UserPrescriptionRepository prescriptions;

    public PrescriptionService(UserPrescriptionRepository prescriptions) {
        this.prescriptions = prescriptions;
    }

    @Transactional(readOnly = true)
    public List<PrescriptionResponse> myPrescriptions() {
        return prescriptions.findByUserUidOrderByDefaultPrescriptionDescPrescriptionIdDesc(CurrentUser.uid())
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public PrescriptionResponse myPrescription(Integer id) {
        return toResponse(requireOwned(CurrentUser.uid(), id));
    }

    @Transactional
    public PrescriptionResponse create(SavePrescriptionRequest request) {
        Integer uid = CurrentUser.uid();
        validate(request);
        boolean first = prescriptions.countByUserUid(uid) == 0;
        boolean makeDefault = first || Boolean.TRUE.equals(request.makeDefault());
        if (makeDefault) {
            prescriptions.clearDefaultForUser(uid);
        }
        UserPrescription entity = new UserPrescription();
        entity.setUserUid(uid);
        apply(entity, request);
        entity.setDefaultPrescription(makeDefault);
        return toResponse(prescriptions.save(entity));
    }

    @Transactional
    public PrescriptionResponse update(Integer id, SavePrescriptionRequest request) {
        Integer uid = CurrentUser.uid();
        validate(request);
        UserPrescription entity = requireOwned(uid, id);
        if (Boolean.TRUE.equals(request.makeDefault())) {
            prescriptions.clearDefaultForUser(uid);
            entity.setDefaultPrescription(true);
        }
        apply(entity, request);
        return toResponse(prescriptions.save(entity));
    }

    @Transactional
    public PrescriptionResponse setDefault(Integer id) {
        Integer uid = CurrentUser.uid();
        UserPrescription entity = requireOwned(uid, id);
        prescriptions.clearDefaultForUser(uid);
        entity.setDefaultPrescription(true);
        return toResponse(prescriptions.save(entity));
    }

    @Transactional
    public MessageResponse delete(Integer id) {
        Integer uid = CurrentUser.uid();
        UserPrescription entity = requireOwned(uid, id);
        boolean wasDefault = Boolean.TRUE.equals(entity.getDefaultPrescription());
        prescriptions.delete(entity);
        if (wasDefault) {
            prescriptions.findFirstByUserUidOrderByPrescriptionIdDesc(uid).ifPresent(next -> {
                next.setDefaultPrescription(true);
                prescriptions.save(next);
            });
        }
        return new MessageResponse("Prescription deleted.");
    }

    @Transactional(readOnly = true)
    public PrescriptionResponse requireOwnedResponse(Integer uid, Integer id) {
        return toResponse(requireOwned(uid, id));
    }

    private UserPrescription requireOwned(Integer uid, Integer id) {
        if (id == null) {
            throw ApiException.badRequest("Prescription id is required.");
        }
        return prescriptions.findByPrescriptionIdAndUserUid(id, uid)
                .orElseThrow(() -> ApiException.notFound("Saved prescription not found."));
    }

    private void validate(SavePrescriptionRequest request) {
        if (request == null) {
            throw ApiException.badRequest("Prescription details are required.");
        }
        if (!hasAnyPower(request)) {
            throw ApiException.badRequest("Enter at least one lens power value (sphere, cylinder or addition).");
        }
        requireAxisForCylinder(request.rightCyl(), request.rightAxis(), "right");
        requireAxisForCylinder(request.leftCyl(), request.leftAxis(), "left");
    }

    private boolean hasAnyPower(SavePrescriptionRequest request) {
        return request.rightSph() != null || request.rightCyl() != null || request.rightAdd() != null
                || request.leftSph() != null || request.leftCyl() != null || request.leftAdd() != null;
    }

    private void requireAxisForCylinder(BigDecimal cylinder, Integer axis, String eye) {
        if (cylinder != null && cylinder.compareTo(BigDecimal.ZERO) != 0 && axis == null) {
            throw ApiException.badRequest("Enter the " + eye + " eye axis for the cylinder value.");
        }
    }

    private void apply(UserPrescription entity, SavePrescriptionRequest request) {
        String label = request.label() == null ? "" : request.label().trim();
        entity.setLabel(label.isEmpty() ? "My prescription" : label);
        entity.setRightSph(request.rightSph());
        entity.setRightCyl(request.rightCyl());
        entity.setRightAxis(request.rightAxis());
        entity.setRightAdd(request.rightAdd());
        entity.setLeftSph(request.leftSph());
        entity.setLeftCyl(request.leftCyl());
        entity.setLeftAxis(request.leftAxis());
        entity.setLeftAdd(request.leftAdd());
        entity.setPd(request.pd());
        String notes = request.notes() == null ? null : request.notes().trim();
        entity.setNotes(notes == null || notes.isEmpty() ? null : notes);
    }

    public PrescriptionResponse toResponse(UserPrescription entity) {
        return new PrescriptionResponse(
                entity.getPrescriptionId(),
                entity.getLabel(),
                entity.getRightSph(),
                entity.getRightCyl(),
                entity.getRightAxis(),
                entity.getRightAdd(),
                entity.getLeftSph(),
                entity.getLeftCyl(),
                entity.getLeftAxis(),
                entity.getLeftAdd(),
                entity.getPd(),
                entity.getNotes(),
                entity.getDefaultPrescription(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
