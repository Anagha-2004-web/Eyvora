package com.eyvora.dealer.repository;

import com.eyvora.dealer.entity.Dealer;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DealerRepository extends JpaRepository<Dealer, Integer> {

    Optional<Dealer> findByUserUid(Integer userUid);

    Optional<Dealer> findBySlug(String slug);

    List<Dealer> findByApprovalStatusOrderByShopNameAsc(String approvalStatus);

    boolean existsBySlug(String slug);

    boolean existsByGstNumber(String gstNumber);

    boolean existsByUserUid(Integer userUid);
}
