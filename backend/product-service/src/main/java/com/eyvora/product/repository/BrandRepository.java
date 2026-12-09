package com.eyvora.product.repository;

import com.eyvora.product.entity.Brand;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BrandRepository extends JpaRepository<Brand, Integer> {

    Optional<Brand> findBySlug(String slug);

    Optional<Brand> findByNameIgnoreCase(String name);

    List<Brand> findByActiveTrueOrderByNameAsc();
}
