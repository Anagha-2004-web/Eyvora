package com.eyvora.cart.controller;

import com.eyvora.cart.dto.AddCartItemRequest;
import com.eyvora.cart.dto.CartItemResponse;
import com.eyvora.cart.dto.CartResponse;
import com.eyvora.cart.dto.UpdateCartItemRequest;
import com.eyvora.cart.service.CartService;
import com.eyvora.common.api.MessageResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public CartResponse get() {
        return cartService.getMyCart();
    }

    @PostMapping("/items")
    public ResponseEntity<CartItemResponse> add(@Valid @RequestBody AddCartItemRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(cartService.add(request));
    }

    @PutMapping("/items/{cartId}")
    public CartItemResponse update(@PathVariable Integer cartId,
                                   @Valid @RequestBody UpdateCartItemRequest request) {
        return cartService.updateQuantity(cartId, request);
    }

    @DeleteMapping("/items/{cartId}")
    public MessageResponse remove(@PathVariable Integer cartId) {
        cartService.remove(cartId);
        return new MessageResponse("Item removed from cart.");
    }

    @DeleteMapping
    public MessageResponse clear() {
        cartService.clearMyCart();
        return new MessageResponse("Cart cleared.");
    }
}
