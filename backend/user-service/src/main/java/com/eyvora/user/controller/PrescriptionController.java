package com.eyvora.user.controller;

import com.eyvora.common.api.MessageResponse;
import com.eyvora.user.dto.PrescriptionResponse;
import com.eyvora.user.dto.SavePrescriptionRequest;
import com.eyvora.user.service.PrescriptionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/prescriptions")
public class PrescriptionController {

    private final PrescriptionService prescriptions;

    public PrescriptionController(PrescriptionService prescriptions) {
        this.prescriptions = prescriptions;
    }

    @GetMapping
    public List<PrescriptionResponse> list() {
        return prescriptions.myPrescriptions();
    }

    @GetMapping("/{id}")
    public PrescriptionResponse get(@PathVariable Integer id) {
        return prescriptions.myPrescription(id);
    }

    @PostMapping
    public ResponseEntity<PrescriptionResponse> create(@Valid @RequestBody SavePrescriptionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(prescriptions.create(request));
    }

    @PutMapping("/{id}")
    public PrescriptionResponse update(@PathVariable Integer id,
                                       @Valid @RequestBody SavePrescriptionRequest request) {
        return prescriptions.update(id, request);
    }

    @PostMapping("/{id}/default")
    public PrescriptionResponse makeDefault(@PathVariable Integer id) {
        return prescriptions.setDefault(id);
    }

    @DeleteMapping("/{id}")
    public MessageResponse delete(@PathVariable Integer id) {
        return prescriptions.delete(id);
    }
}
