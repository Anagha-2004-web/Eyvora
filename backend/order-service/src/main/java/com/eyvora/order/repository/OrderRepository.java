package com.eyvora.order.repository;

import com.eyvora.order.entity.Order;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderRepository extends JpaRepository<Order, Integer> {

    @Query("""
            select distinct o from Order o
            left join fetch o.items
            where o.orderId = :orderId and o.userUid = :uid
            """)
    Optional<Order> findDetailForUser(@Param("orderId") Integer orderId, @Param("uid") Integer uid);

    @Query("""
            select distinct o from Order o
            left join fetch o.items
            where o.orderId = :orderId
            """)
    Optional<Order> findDetailById(@Param("orderId") Integer orderId);

    List<Order> findByUserUidOrderByOrderIdDesc(Integer userUid);

    Page<Order> findAllByOrderByOrderIdDesc(Pageable pageable);

    Page<Order> findByStatusOrderByOrderIdDesc(String status, Pageable pageable);

    long countByStatus(String status);

    @Query("select coalesce(sum(o.totalAmount), 0) from Order o where o.paymentStatus = 'paid'")
    java.math.BigDecimal sumPaidRevenue();
}
