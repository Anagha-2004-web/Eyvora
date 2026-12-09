package com.eyvora.order.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

/**
 * Append-only timeline for a sub-order. The customer UI renders it as the
 * shipment tracker; the dealer sees it as their fulfilment history.
 */
@Entity
@Table(name = "shipment_events")
@Getter
@Setter
@NoArgsConstructor
public class ShipmentEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "event_id")
    private Long eventId;

    @Column(name = "sub_order_id", nullable = false)
    private Integer subOrderId;

    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "note", length = 255)
    private String note;

    @Column(name = "actor_uid")
    private Integer actorUid;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
