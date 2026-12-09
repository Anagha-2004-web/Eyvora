package com.eyvora.product.controller;

import com.eyvora.dealer.DealerStatus;
import com.eyvora.dealer.repository.DealerRepository;
import com.eyvora.product.dto.DealerSummaryResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public directory of live shops.
 *
 * <p>The storefront uses it for the "Sold by" label and the city filter. Only
 * approved dealers are listed; pending, rejected and suspended shops stay
 * private to the admin queue. Contact details and GSTIN are never exposed.</p>
 */
@RestController
@RequestMapping("/api/dealers")
public class DealerDirectoryController {

    private final DealerRepository dealers;

    public DealerDirectoryController(DealerRepository dealers) {
        this.dealers = dealers;
    }

    @GetMapping
    public List<DealerSummaryResponse> list() {
        return dealers.findByApprovalStatusOrderByShopNameAsc(DealerStatus.APPROVED).stream()
                .map(dealer -> new DealerSummaryResponse(
                        dealer.getDealerId(),
                        dealer.getShopName(),
                        dealer.getSlug(),
                        dealer.getCity(),
                        dealer.getState(),
                        dealer.getLogoUrl()))
                .toList();
    }
}
