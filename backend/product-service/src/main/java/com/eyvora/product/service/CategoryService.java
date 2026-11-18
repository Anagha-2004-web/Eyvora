package com.eyvora.product.service;

import com.eyvora.common.exception.ApiException;
import com.eyvora.product.dto.CategoryRequest;
import com.eyvora.product.dto.CategoryResponse;
import com.eyvora.product.entity.Category;
import com.eyvora.product.repository.CategoryRepository;
import com.eyvora.product.repository.ProductRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CategoryService {

    private final CategoryRepository categories;
    private final ProductRepository products;

    public CategoryService(CategoryRepository categories, ProductRepository products) {
        this.categories = categories;
        this.products = products;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> list() {
        return categories.findAllByOrderByNameAsc().stream().map(this::toResponse).toList();
    }

    /**
     * Storefront categories: only categories that currently contain at least one
     * active product, so empty legacy categories are not shown in navigation.
     */
    @Transactional(readOnly = true)
    public List<CategoryResponse> listPublic() {
        return categories.findWithActiveProducts().stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponse get(Integer id) {
        return toResponse(require(id));
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        String name = normalizeName(request.name());
        categories.findByNameIgnoreCase(name).ifPresent(existing -> {
            throw ApiException.conflict("A category with this name already exists.");
        });
        Category category = new Category();
        category.setName(name);
        category.setDescription(trimToNull(request.description()));
        return toResponse(categories.save(category));
    }

    @Transactional
    public CategoryResponse update(Integer id, CategoryRequest request) {
        Category category = require(id);
        String name = normalizeName(request.name());
        categories.findByNameIgnoreCase(name)
                .filter(other -> !other.getCatId().equals(id))
                .ifPresent(other -> {
                    throw ApiException.conflict("A category with this name already exists.");
                });
        category.setName(name);
        category.setDescription(trimToNull(request.description()));
        return toResponse(categories.save(category));
    }

    @Transactional
    public void delete(Integer id) {
        Category category = require(id);
        if (products.countByCategory_CatId(id) > 0) {
            throw ApiException.conflict("This category contains products and cannot be deleted.");
        }
        categories.delete(category);
    }

    @Transactional(readOnly = true)
    public Category require(Integer id) {
        return categories.findById(id)
                .orElseThrow(() -> ApiException.notFound("Category not found."));
    }

    public CategoryResponse toResponse(Category category) {
        return new CategoryResponse(
                category.getCatId(),
                category.getName(),
                category.getDescription(),
                category.getCreatedAt()
        );
    }

    private String normalizeName(String name) {
        return name == null ? null : name.trim();
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
