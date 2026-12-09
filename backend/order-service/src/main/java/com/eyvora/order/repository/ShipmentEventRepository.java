package com.eyvora.order.repository;

import com.eyvora.order.entity.ShipmentEvent;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShipmentEventRepository extends JpaRepository<ShipmentEvent, Long> {

    List<ShipmentEvent> findBySubOrderIdOrderByEventIdAsc(Integer subOrderId);
}
