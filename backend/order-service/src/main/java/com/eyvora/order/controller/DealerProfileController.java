package com.eyvora.order.controller;

import com.eyvora.dealer.context.DealerContext;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.order.dto.DealerProfileResponse;
import com.eyvora.order.dto.DealerStatsResponse;
import com.eyvora.order.service.DealerOrderService;
import com.eyvora.product.repository.ProductRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dealer")
public class DealerProfileController {

    private final DealerContext dealerContext;
    private final ProductRepository products;
    private final DealerOrderService dealerOrders;

    public DealerProfileController(DealerContext dealerContext, ProductRepository products,
                                   DealerOrderService dealerOrders) {
        this.dealerContext = dealerContext;
        this.products = products;
        this.dealerOrders = dealerOrders;
    }

    @GetMapping("/stats")
    public DealerStatsResponse stats() {
        return dealerOrders.stats();
    }

    @GetMapping("/me")
    public DealerProfileResponse me() {
        Dealer dealer = dealerContext.requireDealer();
        return new DealerProfileResponse(
                dealer.getDealerId(),
                dealer.getShopName(),
                dealer.getSlug(),
                dealer.getCity(),
                dealer.getState(),
                dealer.getApprovalStatus(),
                dealer.getCommissionRate(),
                dealer.getContactEmail(),
                dealer.getPhone(),
                dealer.getGstNumber(),
                products.countByDealerId(dealer.getDealerId()),
                dealer.getRejectionReason()
        );
    }
}
