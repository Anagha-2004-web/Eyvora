package com.eyvora.eyvi.repository;

import com.eyvora.eyvi.entity.Lead;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LeadRepository extends JpaRepository<Lead, Long> {

    Optional<Lead> findByDedupeKey(String dedupeKey);

    @Query("""
            select l from Lead l
            where (:status is null or l.status = :status)
            order by l.leadId desc
            """)
    Page<Lead> search(@Param("status") String status, Pageable pageable);

    long countByStatus(String status);
}
