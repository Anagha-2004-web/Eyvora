package com.eyvora.eyvi.repository;

import com.eyvora.eyvi.entity.SupportContact;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SupportContactRepository extends JpaRepository<SupportContact, Long> {

    Optional<SupportContact> findByDedupeKey(String dedupeKey);

    @Query("""
            select c from SupportContact c
            where (:status is null or c.status = :status)
            order by c.contactId desc
            """)
    Page<SupportContact> search(@Param("status") String status, Pageable pageable);

    long countByStatus(String status);
}
