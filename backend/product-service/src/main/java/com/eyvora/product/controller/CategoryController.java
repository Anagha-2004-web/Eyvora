package com.eyvora.product.controller;

import com.eyvora.product.dto.CategoryResponse;
import com.eyvora.product.service.CategoryService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {

    private final CategoryService categories;

    public CategoryController(CategoryService categories) {
        this.categories = categories;
    }

    @GetMapping
    public List<CategoryResponse> list() {
        return categories.listPublic();
    }

    @GetMapping("/{id}")
    public CategoryResponse get(@PathVariable Integer id) {
        return categories.get(id);
    }
}
