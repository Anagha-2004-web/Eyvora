package com.eyvora.product.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.product.dto.ProductRequest;
import com.eyvora.product.dto.ProductResponse;
import com.eyvora.product.dto.ProductStatusRequest;
import com.eyvora.product.dto.ProductSummaryResponse;
import com.eyvora.product.service.DealerProductService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/dealer/products")
public class DealerProductController {

    private final DealerProductService dealerProducts;

    public DealerProductController(DealerProductService dealerProducts) {
        this.dealerProducts = dealerProducts;
    }

    @GetMapping
    public PageResponse<ProductSummaryResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return dealerProducts.list(q, active, page, size);
    }

    @GetMapping("/{pid}")
    public ProductResponse get(@PathVariable Integer pid) {
        return dealerProducts.get(pid);
    }

    @PostMapping
    public ResponseEntity<ProductResponse> create(@Valid @RequestBody ProductRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(dealerProducts.create(request));
    }

    @PutMapping("/{pid}")
    public ProductResponse update(@PathVariable Integer pid, @Valid @RequestBody ProductRequest request) {
        return dealerProducts.update(pid, request);
    }

    @PatchMapping("/{pid}/status")
    public ProductResponse updateStatus(@PathVariable Integer pid,
                                        @RequestBody ProductStatusRequest request) {
        return dealerProducts.updateStatus(pid, request);
    }

    @DeleteMapping("/{pid}")
    public ProductResponse hide(@PathVariable Integer pid) {
        return dealerProducts.hide(pid);
    }

    @PostMapping(path = "/{pid}/tryon", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProductResponse uploadTryOn(@PathVariable Integer pid,
                                       @RequestPart("file") MultipartFile file) {
        return dealerProducts.uploadTryOn(pid, file);
    }
}
