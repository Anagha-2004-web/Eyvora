package com.eyvora.order.controller;

import com.eyvora.common.api.PageResponse;
import com.eyvora.order.dto.DealerSubOrderResponse;
import com.eyvora.order.dto.UpdateSubOrderStatusRequest;
import com.eyvora.order.service.DealerOrderService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dealer/orders")
public class DealerOrderController {

    private final DealerOrderService dealerOrders;

    public DealerOrderController(DealerOrderService dealerOrders) {
        this.dealerOrders = dealerOrders;
    }

    @GetMapping
    public PageResponse<DealerSubOrderResponse> list(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return dealerOrders.mySubOrders(status, page, size);
    }

    @GetMapping("/{subOrderId}")
    public DealerSubOrderResponse get(@PathVariable Integer subOrderId) {
        return dealerOrders.mySubOrder(subOrderId);
    }

    @PatchMapping("/{subOrderId}/status")
    public DealerSubOrderResponse updateStatus(@PathVariable Integer subOrderId,
                                               @Valid @RequestBody UpdateSubOrderStatusRequest request) {
        return dealerOrders.updateStatus(subOrderId, request);
    }
}
