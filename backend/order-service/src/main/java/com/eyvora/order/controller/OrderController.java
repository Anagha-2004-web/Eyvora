package com.eyvora.order.controller;

import com.eyvora.order.dto.OrderResponse;
import com.eyvora.order.dto.OrderSummaryResponse;
import com.eyvora.order.dto.PlaceOrderRequest;
import com.eyvora.order.service.OrderService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orders;

    public OrderController(OrderService orders) {
        this.orders = orders;
    }

    @PostMapping
    public ResponseEntity<OrderResponse> place(@Valid @RequestBody PlaceOrderRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(orders.place(request));
    }

    @GetMapping
    public List<OrderSummaryResponse> myOrders() {
        return orders.myOrders();
    }

    @GetMapping("/{orderId}")
    public OrderResponse myOrder(@PathVariable Integer orderId) {
        return orders.myOrder(orderId);
    }

    @PostMapping("/{orderId}/cancel")
    public OrderResponse cancel(@PathVariable Integer orderId, @RequestBody(required = false) Map<String, String> body) {
        String reason = body == null ? null : body.get("reason");
        return orders.cancelMyOrder(orderId, reason);
    }
}
