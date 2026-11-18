package com.eyvora.product.repository;

import com.eyvora.product.entity.ProductSpec;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductSpecRepository extends JpaRepository<ProductSpec, Integer> {
}
