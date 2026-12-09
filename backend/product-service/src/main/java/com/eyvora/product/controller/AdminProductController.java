package com.eyvora.product.controller;

import com.eyvora.common.api.MessageResponse;
import com.eyvora.common.api.PageResponse;
import com.eyvora.product.dto.PriceStockRequest;
import com.eyvora.product.dto.ProductImageRequest;
import com.eyvora.product.dto.ProductRequest;
import com.eyvora.product.dto.ProductResponse;
import com.eyvora.product.dto.ProductStatusRequest;
import com.eyvora.product.dto.ProductSummaryResponse;
import com.eyvora.product.service.ProductService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/products")
@PreAuthorize("hasRole('ADMIN')")
public class AdminProductController {

    private final ProductService products;

    public AdminProductController(ProductService products) {
        this.products = products;
    }

    @GetMapping
    public PageResponse<ProductSummaryResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer categoryId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Boolean inStock,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort
    ) {
        return products.list(q, categoryId, null, null, minPrice, maxPrice, inStock, featured,
                null, null, null, active, page, size, sort);
    }

    @GetMapping("/{pid}")
    public ProductResponse get(@PathVariable Integer pid) {
        return products.getAdmin(pid);
    }

    @PostMapping
    public ResponseEntity<ProductResponse> create(@Valid @RequestBody ProductRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(products.create(request));
    }

    @PutMapping("/{pid}")
    public ProductResponse update(@PathVariable Integer pid, @Valid @RequestBody ProductRequest request) {
        return products.update(pid, request);
    }

    @PatchMapping("/{pid}/price-stock")
    public ProductResponse updatePriceStock(@PathVariable Integer pid,
                                            @Valid @RequestBody PriceStockRequest request) {
        return products.updatePriceStock(pid, request);
    }

    @PatchMapping("/{pid}/status")
    public ProductResponse updateStatus(@PathVariable Integer pid,
                                        @RequestBody ProductStatusRequest request) {
        return products.updateStatus(pid, request);
    }

    @DeleteMapping("/{pid}")
    public MessageResponse delete(@PathVariable Integer pid) {
        products.delete(pid);
        return new MessageResponse("Product deleted.");
    }

    @PostMapping("/{pid}/images")
    public ResponseEntity<ProductResponse> addImage(@PathVariable Integer pid,
                                                    @Valid @RequestBody ProductImageRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(products.addImage(pid, request));
    }

    @DeleteMapping("/{pid}/images/{imageId}")
    public ProductResponse removeImage(@PathVariable Integer pid, @PathVariable Integer imageId) {
        return products.removeImage(pid, imageId);
    }
}
