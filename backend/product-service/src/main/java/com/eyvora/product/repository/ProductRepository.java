package com.eyvora.product.repository;

import com.eyvora.product.entity.Product;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, Integer>, JpaSpecificationExecutor<Product> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.pid = :pid")
    Optional<Product> findWithLockByPid(@Param("pid") Integer pid);

    @Query("""
            select distinct p from Product p
            left join fetch p.category
            left join fetch p.spec
            left join fetch p.images
            where p.pid = :pid
            """)
    Optional<Product> findDetailByPid(@Param("pid") Integer pid);

    @Query("""
            select distinct p from Product p
            left join fetch p.category
            left join fetch p.spec
            left join fetch p.images
            where p.pid = :pid and p.active = true
            """)
    Optional<Product> findActiveDetailByPid(@Param("pid") Integer pid);

    List<Product> findByPidIn(List<Integer> pids);

    List<Product> findByActiveTrueAndFeaturedTrueOrderByUpdatedAtDesc();

    long countByCategory_CatId(Integer catId);

    List<Product> findByDealerIdOrderByPidAsc(Integer dealerId);

    long countByDealerId(Integer dealerId);

    long countByDealerIdAndActiveTrue(Integer dealerId);

    long countByDealerIdAndStockLessThanEqual(Integer dealerId, Integer stock);

    long countByTryOnStatus(String tryOnStatus);
}
