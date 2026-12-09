package com.eyvora.config;

import com.eyvora.common.security.Roles;
import com.eyvora.dealer.DealerStatus;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.dealer.repository.DealerRepository;
import com.eyvora.product.entity.Brand;
import com.eyvora.product.entity.Product;
import com.eyvora.product.repository.BrandRepository;
import com.eyvora.product.repository.ProductRepository;
import com.eyvora.user.entity.User;
import com.eyvora.user.repository.UserRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the demo marketplace: three approved shops, their logins, and the
 * ownership/brand/try-on state of the existing 100-product catalogue.
 *
 * <p>This is a college-demo bootstrap, not production data loading. It runs
 * once: if any dealer already exists the whole step is skipped. It is gated by
 * {@code app.demo.marketplace.enabled} (env {@code DEMO_SEED_MARKETPLACE}) so a
 * real deployment can turn it off.</p>
 */
@Component
@Order(3)
public class DemoMarketplaceBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoMarketplaceBootstrap.class);

    /** Frame ids with no clean transparent cutout yet; they stay out of try-on. */
    private static final Set<Integer> MISSING_TRYON = Set.of(
            4, 8, 11, 19, 30, 38, 40, 42, 47, 55, 59, 71);

    private static final String DEMO_PASSWORD = "Dealer12345";

    @Value("${app.demo.marketplace.enabled:false}")
    private boolean enabled;

    private final UserRepository users;
    private final DealerRepository dealers;
    private final BrandRepository brands;
    private final ProductRepository products;
    private final PasswordEncoder passwordEncoder;

    public DemoMarketplaceBootstrap(UserRepository users,
                                    DealerRepository dealers,
                                    BrandRepository brands,
                                    ProductRepository products,
                                    PasswordEncoder passwordEncoder) {
        this.users = users;
        this.dealers = dealers;
        this.brands = brands;
        this.products = products;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled) {
            log.info("Demo marketplace seeding is disabled (app.demo.marketplace.enabled=false).");
            return;
        }
        if (dealers.count() > 0) {
            log.info("Demo marketplace already seeded ({} dealers); skipping.", dealers.count());
            return;
        }

        List<Brand> brandList = brands.findByActiveTrueOrderByNameAsc();
        if (brandList.isEmpty()) {
            log.warn("No brands found; run V13__brands.sql before enabling the demo marketplace seed.");
            return;
        }

        Dealer sharma = createDealer(new ShopSeed(
                "Sharma Opticals", "sharma-opticals", "Rohit Sharma",
                "dealer1@eyvora.local", "9000000011",
                "14, 5th Cross, Jayanagar", "Bengaluru", "Karnataka", "560041",
                "29ABCDE1234F1Z5", new BigDecimal("12.00")));
        Dealer lensLoft = createDealer(new ShopSeed(
                "Lens Loft", "lens-loft", "Meera Iyer",
                "dealer2@eyvora.local", "9000000012",
                "7, Hill Road, Bandra West", "Mumbai", "Maharashtra", "400050",
                "27ABCDE1234F1Z5", new BigDecimal("15.00")));
        Dealer visionPoint = createDealer(new ShopSeed(
                "Vision Point", "vision-point", "Arjun Verma",
                "dealer3@eyvora.local", "9000000013",
                "22, Connaught Place", "New Delhi", "Delhi", "110001",
                "07ABCDE1234F1Z5", new BigDecimal("10.00")));

        int assigned = assignCatalogue(sharma, lensLoft, visionPoint, brandList);
        log.info("Demo marketplace seeded: 3 shops, {} products assigned, password for demo dealers is '{}'.",
                assigned, DEMO_PASSWORD);
    }

    private Dealer createDealer(ShopSeed seed) {
        User user = users.findByEmailIgnoreCase(seed.email())
                .orElseGet(() -> createDealerUser(seed));
        if (!Roles.isDealer(user.getRole())) {
            user.setRole(Roles.DEALER);
            user.setActive(true);
            users.save(user);
        }

        Dealer dealer = new Dealer();
        dealer.setUserUid(user.getUid());
        dealer.setShopName(seed.shopName());
        dealer.setSlug(seed.slug());
        dealer.setLegalName(seed.shopName() + " Pvt Ltd");
        dealer.setAddressLine1(seed.addressLine1());
        dealer.setCity(seed.city());
        dealer.setState(seed.state());
        dealer.setPincode(seed.pincode());
        dealer.setGstNumber(seed.gstNumber());
        dealer.setContactEmail(seed.email());
        dealer.setPhone(seed.phone());
        dealer.setApprovalStatus(DealerStatus.APPROVED);
        dealer.setCommissionRate(seed.commissionRate());
        dealer.setApprovedAt(LocalDateTime.now());
        return dealers.save(dealer);
    }

    private User createDealerUser(ShopSeed seed) {
        User user = new User();
        user.setName(seed.ownerName());
        user.setPhoneNumber(seed.phone());
        user.setEmail(seed.email());
        user.setPasswordHash(passwordEncoder.encode(DEMO_PASSWORD));
        user.setRole(Roles.DEALER);
        user.setActive(true);
        return users.save(user);
    }

    /**
     * Splits the existing catalogue across the three shops by product id and
     * round-robins the brands, keeping the 88 working try-on cutouts live.
     */
    private int assignCatalogue(Dealer sharma, Dealer lensLoft, Dealer visionPoint, List<Brand> brandList) {
        int assigned = 0;
        for (Product product : products.findAll()) {
            int pid = product.getPid();
            Dealer owner = pid <= 37 ? sharma : pid <= 71 ? lensLoft : visionPoint;

            product.setDealerId(owner.getDealerId());
            product.setBrand(brandList.get(Math.floorMod(pid, brandList.size())));

            if (MISSING_TRYON.contains(pid)) {
                product.setTryOnStatus("missing");
                product.setTryOnAssetUrl(null);
            } else {
                product.setTryOnStatus("approved");
                product.setTryOnAssetUrl("/frames/" + pid + ".png");
            }
            products.save(product);
            assigned++;
        }
        return assigned;
    }

    private record ShopSeed(
            String shopName,
            String slug,
            String ownerName,
            String email,
            String phone,
            String addressLine1,
            String city,
            String state,
            String pincode,
            String gstNumber,
            BigDecimal commissionRate) {
    }
}
