package com.eyvora.dealer.context;

import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.dealer.DealerStatus;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.dealer.repository.DealerRepository;
import org.springframework.stereotype.Component;

/**
 * Resolves the dealer that owns the current request.
 *
 * <p>The dealer id is always taken from the authenticated user; a client can
 * never pass a {@code dealerId} and read another shop's data.</p>
 */
@Component
public class DealerContext {

    private final DealerRepository dealers;

    public DealerContext(DealerRepository dealers) {
        this.dealers = dealers;
    }

    public Dealer requireDealer() {
        Integer uid = CurrentUser.uid();
        return dealers.findByUserUid(uid)
                .orElseThrow(() -> ApiException.forbidden("No dealer profile is linked to this account."));
    }

    public Dealer requireApprovedDealer() {
        Dealer dealer = requireDealer();
        if (!DealerStatus.isLive(dealer.getApprovalStatus())) {
            throw ApiException.forbidden(
                    "Your shop is " + dealer.getApprovalStatus() + " and cannot sell right now.");
        }
        return dealer;
    }

    public Integer requireApprovedDealerId() {
        return requireApprovedDealer().getDealerId();
    }
}
