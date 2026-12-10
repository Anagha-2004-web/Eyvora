package com.eyvora.notification.repository;

import com.eyvora.notification.entity.EmailNotification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmailNotificationRepository extends JpaRepository<EmailNotification, Long> {

    /**
     * Admin outbox view. Both filters are optional; a {@code null} value means
     * "all". Ordered newest first so the demo shows the most recent email.
     */
    @Query("""
            select n from EmailNotification n
            where (:status is null or n.status = :status)
              and (:type is null or n.notificationType = :type)
            order by n.notificationId desc
            """)
    Page<EmailNotification> search(@Param("status") String status,
                                   @Param("type") String type,
                                   Pageable pageable);

    long countByStatus(String status);
}
