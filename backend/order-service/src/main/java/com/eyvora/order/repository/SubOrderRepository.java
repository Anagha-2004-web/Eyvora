package com.eyvora.order.repository;

import com.eyvora.order.entity.SubOrder;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SubOrderRepository extends JpaRepository<SubOrder, Integer> {

    Page<SubOrder> findByDealerIdOrderBySubOrderIdDesc(Integer dealerId, Pageable pageable);

    Page<SubOrder> findByDealerIdAndStatusOrderBySubOrderIdDesc(Integer dealerId, String status, Pageable pageable);

    Optional<SubOrder> findBySubOrderIdAndDealerId(Integer subOrderId, Integer dealerId);

    long countByDealerId(Integer dealerId);

    long countByDealerIdAndStatus(Integer dealerId, String status);

    long countByDealerIdAndStatusIn(Integer dealerId, List<String> statuses);

    List<SubOrder> findTop5ByDealerIdOrderBySubOrderIdDesc(Integer dealerId);

    @Query("select coalesce(sum(s.subtotal), 0) from SubOrder s "
            + "where s.dealerId = :dealerId and s.status = 'delivered'")
    BigDecimal sumDeliveredSubtotal(@Param("dealerId") Integer dealerId);

    @Query("select coalesce(sum(s.dealerEarning), 0) from SubOrder s "
            + "where s.dealerId = :dealerId and s.status = 'delivered'")
    BigDecimal sumDeliveredEarnings(@Param("dealerId") Integer dealerId);

    @Query("select coalesce(sum(s.subtotal), 0) from SubOrder s where s.status <> 'cancelled'")
    BigDecimal sumMarketplaceGmv();

    @Query("select coalesce(sum(s.commissionAmount), 0) from SubOrder s where s.status = 'delivered'")
    BigDecimal sumDeliveredCommission();

    @Query("""
            select s.dealerId, s.dealerName, count(s),
                   coalesce(sum(s.subtotal), 0), coalesce(sum(s.commissionAmount), 0)
            from SubOrder s
            where s.status <> 'cancelled'
            group by s.dealerId, s.dealerName
            order by count(s) desc, coalesce(sum(s.subtotal), 0) desc
            """)
    List<Object[]> topDealers(Pageable pageable);
}
