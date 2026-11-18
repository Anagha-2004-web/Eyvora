package com.eyvora.cart.repository;

import com.eyvora.cart.entity.CartItem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CartItemRepository extends JpaRepository<CartItem, Integer> {

    List<CartItem> findByUidOrderByAddedAtDesc(Integer uid);

    Optional<CartItem> findByUidAndProductPid(Integer uid, Integer productPid);

    Optional<CartItem> findByCartIdAndUid(Integer cartId, Integer uid);

    void deleteByUid(Integer uid);

    long countByUid(Integer uid);
}
