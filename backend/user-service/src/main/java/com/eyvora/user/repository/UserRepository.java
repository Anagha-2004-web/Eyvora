package com.eyvora.user.repository;

import com.eyvora.user.entity.User;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Integer> {

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByPhoneNumber(String phoneNumber);

    Optional<User> findByEmailIgnoreCaseOrPhoneNumber(String email, String phoneNumber);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    long countByRoleIgnoreCase(String role);

    @Query("select count(u) from User u where lower(u.role) in :roles")
    long countByRoles(@Param("roles") Collection<String> roles);

    @Query("""
            select u from User u
            where :q is null
               or lower(u.name) like lower(concat('%', :q, '%'))
               or lower(u.email) like lower(concat('%', :q, '%'))
               or u.phoneNumber like concat('%', :q, '%')
            """)
    Page<User> search(@Param("q") String q, Pageable pageable);
}
