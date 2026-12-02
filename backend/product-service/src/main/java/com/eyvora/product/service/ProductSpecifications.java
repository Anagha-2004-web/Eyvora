package com.eyvora.product.service;

import com.eyvora.product.entity.Product;
import jakarta.persistence.criteria.JoinType;
import java.math.BigDecimal;
import org.springframework.data.jpa.domain.Specification;

public final class ProductSpecifications {

    private ProductSpecifications() {
    }

    public static Specification<Product> active(Boolean active) {
        if (active == null) {
            return null;
        }
        return (root, query, cb) -> cb.equal(root.get("active"), active);
    }

    public static Specification<Product> featured(Boolean featured) {
        if (featured == null) {
            return null;
        }
        return (root, query, cb) -> cb.equal(root.get("featured"), featured);
    }

    public static Specification<Product> categoryId(Integer categoryId) {
        if (categoryId == null) {
            return null;
        }
        return (root, query, cb) -> cb.equal(root.get("category").get("catId"), categoryId);
    }

    public static Specification<Product> search(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        String like = "%" + q.trim().toLowerCase() + "%";
        return (root, query, cb) -> {
            var category = root.join("category", JoinType.LEFT);
            var spec = root.join("spec", JoinType.LEFT);
            return cb.or(
                    cb.like(cb.lower(root.get("name")), like),
                    cb.like(cb.lower(cb.coalesce(root.get("description"), "")), like),
                    cb.like(cb.lower(cb.coalesce(category.get("name"), "")), like),
                    cb.like(cb.lower(cb.coalesce(spec.get("frameShape"), "")), like),
                    cb.like(cb.lower(cb.coalesce(spec.get("frameColor"), "")), like),
                    cb.like(cb.lower(cb.coalesce(spec.get("frameMaterial"), "")), like)
            );
        };
    }

    public static Specification<Product> minPrice(BigDecimal minPrice) {
        if (minPrice == null) {
            return null;
        }
        return (root, query, cb) -> cb.greaterThanOrEqualTo(root.get("price"), minPrice);
    }

    public static Specification<Product> maxPrice(BigDecimal maxPrice) {
        if (maxPrice == null) {
            return null;
        }
        return (root, query, cb) -> cb.lessThanOrEqualTo(root.get("price"), maxPrice);
    }

    public static Specification<Product> inStock(Boolean inStock) {
        if (inStock == null) {
            return null;
        }
        return (root, query, cb) -> inStock
                ? cb.greaterThan(root.get("stock"), 0)
                : cb.lessThanOrEqualTo(root.get("stock"), 0);
    }

    public static Specification<Product> gender(String gender) {
        if (gender == null || gender.isBlank()) {
            return null;
        }
        String value = gender.trim().toLowerCase();
        return (root, query, cb) -> cb.equal(cb.lower(root.join("spec", JoinType.LEFT).get("gender")), value);
    }

    public static Specification<Product> shape(String shape) {
        if (shape == null || shape.isBlank()) {
            return null;
        }
        String value = shape.trim().toLowerCase();
        return (root, query, cb) -> cb.equal(cb.lower(root.join("spec", JoinType.LEFT).get("frameShape")), value);
    }

    public static Specification<Product> size(String size) {
        if (size == null || size.isBlank()) {
            return null;
        }
        String value = "%" + size.trim().toLowerCase() + "%";
        return (root, query, cb) -> cb.like(
                cb.lower(cb.coalesce(root.join("spec", JoinType.LEFT).get("frameSize"), "")), value);
    }
}
