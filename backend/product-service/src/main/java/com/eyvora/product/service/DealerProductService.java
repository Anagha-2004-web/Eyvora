package com.eyvora.product.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.dealer.context.DealerContext;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.product.dto.ProductRequest;
import com.eyvora.product.dto.ProductResponse;
import com.eyvora.product.dto.ProductStatusRequest;
import com.eyvora.product.dto.ProductSummaryResponse;
import com.eyvora.product.entity.Product;
import com.eyvora.product.entity.ProductSpec;
import com.eyvora.product.repository.ProductRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/**
 * Dealer-scoped catalogue management.
 *
 * <p>Every read and write resolves the owning dealer from the signed-in
 * account. A product owned by another shop is reported as 404, so the API
 * never reveals that it exists.</p>
 */
@Service
public class DealerProductService {

    private static final String TRYON_MISSING = "missing";
    private static final String TRYON_PENDING = "pending_review";

    private final ProductRepository products;
    private final ProductService productService;
    private final DealerContext dealerContext;
    private final UploadStorageService uploads;

    public DealerProductService(ProductRepository products,
                                ProductService productService,
                                DealerContext dealerContext,
                                UploadStorageService uploads) {
        this.products = products;
        this.productService = productService;
        this.dealerContext = dealerContext;
        this.uploads = uploads;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductSummaryResponse> list(String q, Boolean active, int page, int size) {
        Dealer dealer = dealerContext.requireDealer();
        int safeSize = Math.min(Math.max(size, 1), 100);
        Specification<Product> spec = Specification
                .where(ProductSpecifications.dealerId(dealer.getDealerId()))
                .and(ProductSpecifications.search(q))
                .and(ProductSpecifications.active(active));
        Page<Product> result = products.findAll(spec, PageRequest.of(
                Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "pid")));
        return PageResponse.from(result.map(product -> productService.toSummary(product, dealer)));
    }

    @Transactional(readOnly = true)
    public ProductResponse get(Integer pid) {
        return productService.toDetail(requireOwned(pid));
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        Dealer dealer = dealerContext.requireDealer();
        Product product = new Product();
        product.setDealerId(dealer.getDealerId());
        product.setSellerUid(CurrentUser.uid());
        product.setActive(Boolean.TRUE.equals(request.active()));
        product.setFeatured(false);
        product.setTryOnStatus(TRYON_MISSING);
        productService.apply(product, request);
        // Dealers can never self-promote to the home page.
        product.setFeatured(false);
        return productService.toDetail(products.save(product));
    }

    @Transactional
    public ProductResponse update(Integer pid, ProductRequest request) {
        Product product = requireOwned(pid);
        productService.apply(product, request);
        product.setFeatured(false);
        return productService.toDetail(products.save(product));
    }

    @Transactional
    public ProductResponse updateStatus(Integer pid, ProductStatusRequest request) {
        Product product = requireOwned(pid);
        if (request.active() != null) {
            product.setActive(request.active());
        }
        // featured is deliberately ignored for dealer accounts.
        return productService.toDetail(products.save(product));
    }

    /** Soft delete: hide the listing but keep order history intact. */
    @Transactional
    public ProductResponse hide(Integer pid) {
        Product product = requireOwned(pid);
        product.setActive(false);
        return productService.toDetail(products.save(product));
    }

    @Transactional
    public ProductResponse uploadTryOn(Integer pid, MultipartFile file) {
        Dealer dealer = dealerContext.requireDealer();
        Product product = requireOwned(pid);
        UploadStorageService.UploadedAsset asset =
                uploads.storeTryOn(dealer.getDealerId(), pid, file);
        product.setTryOnAssetUrl(asset.publicUrl());
        product.setTryOnStatus(TRYON_PENDING);
        ProductSpec spec = product.getSpec();
        if (spec != null) {
            spec.setTryOnOverlayUrl(asset.publicUrl());
        }
        return productService.toDetail(products.save(product));
    }

    private Product requireOwned(Integer pid) {
        Dealer dealer = dealerContext.requireDealer();
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        if (product.getDealerId() == null
                || !product.getDealerId().equals(dealer.getDealerId())) {
            throw ApiException.notFound("Product not found.");
        }
        return product;
    }
}
