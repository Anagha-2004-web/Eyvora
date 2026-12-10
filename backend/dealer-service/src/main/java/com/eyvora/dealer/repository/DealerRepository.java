package com.eyvora.dealer.repository;

import com.eyvora.dealer.entity.Dealer;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DealerRepository extends JpaRepository<Dealer, Integer> {

    Optional<Dealer> findByUserUid(Integer userUid);

    Optional<Dealer> findBySlug(String slug);

    List<Dealer> findByApprovalStatusOrderByShopNameAsc(String approvalStatus);

    /**
     * Admin queue search. Both filters are optional; {@code q} matches shop
     * name, city or contact email.
     */
    @Query("""
            select d from Dealer d
            where (:status is null or d.approvalStatus = :status)
              and (:q is null
                   or lower(d.shopName) like :q
                   or lower(d.city) like :q
                   or lower(d.contactEmail) like :q)
            order by d.createdAt desc, d.dealerId desc
            """)
    Page<Dealer> search(@Param("status") String status,
                        @Param("q") String q,
                        Pageable pageable);

    long countByApprovalStatus(String approvalStatus);

    boolean existsBySlug(String slug);

    boolean existsByGstNumber(String gstNumber);

    boolean existsByUserUid(Integer userUid);
}
