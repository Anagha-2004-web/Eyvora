package com.eyvora.order.controller;

import com.eyvora.dealer.context.DealerContext;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.order.dto.DealerProfileResponse;
import com.eyvora.product.repository.ProductRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dealer")
public class DealerProfileController {

    private final DealerContext dealerContext;
    private final ProductRepository products;

    public DealerProfileController(DealerContext dealerContext, ProductRepository products) {
        this.dealerContext = dealerContext;
        this.products = products;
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
                products.countByDealerId(dealer.getDealerId())
        );
    }
}
