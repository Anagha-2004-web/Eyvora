package com.eyvora.order.service;

import com.eyvora.order.dto.ShipmentEventResponse;
import com.eyvora.order.entity.ShipmentEvent;
import com.eyvora.order.entity.SubOrder;
import com.eyvora.order.repository.ShipmentEventRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ShipmentEventService {

    private final ShipmentEventRepository events;

    public ShipmentEventService(ShipmentEventRepository events) {
        this.events = events;
    }

    @Transactional
    public void record(SubOrder subOrder, String status, String note, Integer actorUid) {
        if (subOrder == null || subOrder.getSubOrderId() == null || status == null) {
            return;
        }
        ShipmentEvent event = new ShipmentEvent();
        event.setSubOrderId(subOrder.getSubOrderId());
        event.setStatus(status);
        event.setNote(trimTo(note, 255));
        event.setActorUid(actorUid);
        events.save(event);
    }

    @Transactional(readOnly = true)
    public List<ShipmentEventResponse> timeline(Integer subOrderId) {
        return events.findBySubOrderIdOrderByEventIdAsc(subOrderId).stream()
                .map(e -> new ShipmentEventResponse(e.getStatus(), e.getNote(), e.getCreatedAt()))
                .toList();
    }

    private String trimTo(String value, int max) {
        if (value == null) return null;
        String v = value.trim();
        if (v.isEmpty()) return null;
        return v.length() <= max ? v : v.substring(0, max);
    }
}
