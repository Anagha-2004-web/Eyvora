package com.eyvora.order.repository;

import com.eyvora.order.entity.SubOrder;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubOrderRepository extends JpaRepository<SubOrder, Integer> {

    Page<SubOrder> findByDealerIdOrderBySubOrderIdDesc(Integer dealerId, Pageable pageable);

    Page<SubOrder> findByDealerIdAndStatusOrderBySubOrderIdDesc(Integer dealerId, String status, Pageable pageable);

    Optional<SubOrder> findBySubOrderIdAndDealerId(Integer subOrderId, Integer dealerId);

    long countByDealerId(Integer dealerId);
}
