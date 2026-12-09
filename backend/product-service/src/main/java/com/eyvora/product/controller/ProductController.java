package com.eyvora.product.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.product.dto.ProductResponse;
import com.eyvora.product.dto.ProductSummaryResponse;
import com.eyvora.product.service.ProductService;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService products;

    public ProductController(ProductService products) {
        this.products = products;
    }

    @GetMapping
    public PageResponse<ProductSummaryResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer categoryId,
            @RequestParam(required = false) Integer brandId,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Boolean inStock,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(required = false) String gender,
            @RequestParam(required = false) String shape,
            @RequestParam(required = false) String frameSize,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(required = false) String sort
    ) {
        return products.list(q, categoryId, brandId, city, minPrice, maxPrice, inStock, featured,
                gender, shape, frameSize, true, page, size, sort);
    }

    @GetMapping("/featured")
    public List<ProductSummaryResponse> featured(@RequestParam(defaultValue = "8") int limit) {
        return products.featured(limit);
    }

    @GetMapping("/{pid}")
    public ProductResponse get(@PathVariable Integer pid) {
        return products.getPublic(pid);
    }
}
