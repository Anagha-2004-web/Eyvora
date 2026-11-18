package com.eyvora.order.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.order.dto.AdminDashboardResponse;
import com.eyvora.order.dto.OrderResponse;
import com.eyvora.order.dto.OrderSummaryResponse;
import com.eyvora.order.dto.UpdateOrderStatusRequest;
import com.eyvora.order.dto.UpdatePaymentStatusRequest;
import com.eyvora.order.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOrderController {

    private final OrderService orders;

    public AdminOrderController(OrderService orders) {
        this.orders = orders;
    }

    @GetMapping("/dashboard")
    public AdminDashboardResponse dashboard() {
        return orders.dashboard();
    }

    @GetMapping("/orders")
    public PageResponse<OrderSummaryResponse> list(@RequestParam(required = false) String status,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size) {
        return orders.adminOrders(status, page, size);
    }

    @GetMapping("/orders/{orderId}")
    public OrderResponse get(@PathVariable Integer orderId) {
        return orders.adminOrder(orderId);
    }

    @PatchMapping("/orders/{orderId}/status")
    public OrderResponse updateStatus(@PathVariable Integer orderId,
                                      @Valid @RequestBody UpdateOrderStatusRequest request) {
        return orders.adminUpdateStatus(orderId, request);
    }

    @PatchMapping("/orders/{orderId}/payment-status")
    public OrderResponse updatePaymentStatus(@PathVariable Integer orderId,
                                             @Valid @RequestBody UpdatePaymentStatusRequest request) {
        return orders.adminUpdatePaymentStatus(orderId, request);
    }
}
