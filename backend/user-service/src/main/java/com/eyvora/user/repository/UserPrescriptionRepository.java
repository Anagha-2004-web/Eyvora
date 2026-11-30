package com.eyvora.user.repository;

import com.eyvora.user.entity.UserPrescription;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserPrescriptionRepository extends JpaRepository<UserPrescription, Integer> {

    List<UserPrescription> findByUserUidOrderByDefaultPrescriptionDescPrescriptionIdDesc(Integer userUid);

    Optional<UserPrescription> findByPrescriptionIdAndUserUid(Integer prescriptionId, Integer userUid);

    long countByUserUid(Integer userUid);

    Optional<UserPrescription> findFirstByUserUidOrderByPrescriptionIdDesc(Integer userUid);

    @Modifying
    @Query("update UserPrescription p set p.defaultPrescription = false where p.userUid = :uid and p.defaultPrescription = true")
    void clearDefaultForUser(@Param("uid") Integer uid);
}
