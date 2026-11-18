package com.eyvora.product.repository;

import com.eyvora.product.entity.Category;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CategoryRepository extends JpaRepository<Category, Integer> {

    Optional<Category> findByNameIgnoreCase(String name);

    List<Category> findAllByOrderByNameAsc();

    @Query("select distinct c from Category c, Product p where p.category = c and p.active = true order by c.name")
    List<Category> findWithActiveProducts();
}
