package com.eyvora.product.controller;

import com.eyvora.product.dto.BrandResponse;
import com.eyvora.product.repository.BrandRepository;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public brand list; dealers and the storefront both filter by brand id. */
@RestController
@RequestMapping("/api/brands")
public class BrandController {

    private final BrandRepository brands;

    public BrandController(BrandRepository brands) {
        this.brands = brands;
    }

    @GetMapping
    public List<BrandResponse> list() {
        return brands.findByActiveTrueOrderByNameAsc().stream()
                .map(brand -> new BrandResponse(
                        brand.getBrandId(),
                        brand.getName(),
                        brand.getSlug(),
                        brand.getLogoUrl()))
                .toList();
    }
}
