package com.eyvora.product.repository;

import com.eyvora.product.entity.ProductImage;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductImageRepository extends JpaRepository<ProductImage, Integer> {

    List<ProductImage> findByProduct_PidOrderBySortOrderAscImageIdAsc(Integer pid);
}
