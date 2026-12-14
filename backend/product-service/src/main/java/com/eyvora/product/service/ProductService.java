package com.eyvora.product.service;

import com.eyvora.common.api.PageResponse;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.util.Money;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.dealer.repository.DealerRepository;
import com.eyvora.product.dto.PriceStockRequest;
import com.eyvora.product.dto.ProductImageRequest;
import com.eyvora.product.dto.ProductImageResponse;
import com.eyvora.product.dto.ProductRequest;
import com.eyvora.product.dto.ProductResponse;
import com.eyvora.product.dto.ProductSpecRequest;
import com.eyvora.product.dto.ProductSpecResponse;
import com.eyvora.product.dto.ProductStatusRequest;
import com.eyvora.product.dto.ProductSummaryResponse;
import com.eyvora.product.entity.Brand;
import com.eyvora.product.entity.Category;
import com.eyvora.product.entity.Product;
import com.eyvora.product.entity.ProductImage;
import com.eyvora.product.entity.ProductSpec;
import com.eyvora.product.repository.BrandRepository;
import com.eyvora.product.repository.ProductRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductService {

    private final ProductRepository products;
    private final CategoryService categories;
    private final BrandRepository brands;
    private final DealerRepository dealers;

    public ProductService(ProductRepository products,
                          CategoryService categories,
                          BrandRepository brands,
                          DealerRepository dealers) {
        this.products = products;
        this.categories = categories;
        this.brands = brands;
        this.dealers = dealers;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductSummaryResponse> list(
            String q,
            Integer categoryId,
            Integer brandId,
            String city,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStock,
            Boolean featured,
            String gender,
            String shape,
            String frameSize,
            Boolean activeOnly,
            int page,
            int size,
            String sort
    ) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        Sort sortBy = parseSort(sort);
        Specification<Product> spec = Specification.where(ProductSpecifications.active(activeOnly))
                .and(Boolean.TRUE.equals(activeOnly) ? ProductSpecifications.liveSeller() : null)
                .and(ProductSpecifications.categoryId(categoryId))
                .and(ProductSpecifications.brandId(brandId))
                .and(ProductSpecifications.dealerCity(city))
                .and(ProductSpecifications.search(q))
                .and(ProductSpecifications.minPrice(minPrice))
                .and(ProductSpecifications.maxPrice(maxPrice))
                .and(ProductSpecifications.inStock(inStock))
                .and(ProductSpecifications.featured(featured))
                .and(ProductSpecifications.gender(gender))
                .and(ProductSpecifications.shape(shape))
                .and(ProductSpecifications.size(frameSize));

        Page<Product> result = products.findAll(spec, PageRequest.of(Math.max(page, 0), safeSize, sortBy));
        Map<Integer, Dealer> dealerMap = dealersByIds(result.getContent());
        return PageResponse.from(result.map(product -> toSummary(product, dealerMap.get(product.getDealerId()))));
    }

    @Transactional(readOnly = true)
    public ProductResponse getPublic(Integer pid) {
        Product product = products.findActiveDetailByPid(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        if (product.getDealerId() != null) {
            Dealer dealer = dealerOf(product.getDealerId());
            if (dealer == null || !dealer.isApproved()) {
                throw ApiException.notFound("Product not found.");
            }
        }
        return toDetail(product, product.getDealerId() == null ? null : dealerOf(product.getDealerId()));
    }

    @Transactional(readOnly = true)
    public ProductResponse getAdmin(Integer pid) {
        Product product = products.findDetailByPid(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        return toDetail(product);
    }

    @Transactional(readOnly = true)
    public List<ProductSummaryResponse> featured(int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 24);
        List<Product> candidates = products.findByActiveTrueAndFeaturedTrueOrderByUpdatedAtDesc();
        Map<Integer, Dealer> dealerMap = dealersByIds(candidates);
        List<Product> top = candidates.stream()
                .filter(product -> product.getDealerId() == null
                        || (dealerMap.get(product.getDealerId()) != null
                            && dealerMap.get(product.getDealerId()).isApproved()))
                .limit(safeLimit)
                .toList();
        return top.stream()
                .map(product -> toSummary(product, dealerMap.get(product.getDealerId())))
                .toList();
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        Product product = new Product();
        apply(product, request);
        return toDetail(products.save(product));
    }

    @Transactional
    public ProductResponse update(Integer pid, ProductRequest request) {
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        apply(product, request);
        return toDetail(products.save(product));
    }

    @Transactional
    public ProductResponse updatePriceStock(Integer pid, PriceStockRequest request) {
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        product.setPrice(Money.amount(request.price()));
        product.setCompareAtPrice(request.compareAtPrice() == null ? null : Money.amount(request.compareAtPrice()));
        validateCompareAtPrice(product.getPrice(), product.getCompareAtPrice());
        product.setStock(request.stock());
        return toDetail(products.save(product));
    }

    @Transactional
    public ProductResponse updateStatus(Integer pid, ProductStatusRequest request) {
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        if (request.active() != null) {
            product.setActive(request.active());
        }
        if (request.featured() != null) {
            product.setFeatured(request.featured());
        }
        return toDetail(products.save(product));
    }

    @Transactional
    public void delete(Integer pid) {
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        products.delete(product);
    }

    @Transactional
    public ProductResponse addImage(Integer pid, ProductImageRequest request) {
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        String url = request.imageUrl().trim();
        boolean duplicate = product.getImages().stream()
                .anyMatch(image -> image.getImageUrl() != null && image.getImageUrl().equalsIgnoreCase(url));
        if (duplicate) {
            throw ApiException.conflict("This image is already in the product gallery.");
        }
        ProductImage image = new ProductImage();
        image.setProduct(product);
        image.setImageUrl(url);
        image.setAltText(trimToNull(request.altText()));
        image.setSortOrder(request.sortOrder() == null ? product.getImages().size() : request.sortOrder());
        product.getImages().add(image);
        products.save(product);
        return toDetail(products.findDetailByPid(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found.")));
    }

    @Transactional
    public ProductResponse removeImage(Integer pid, Integer imageId) {
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        boolean removed = product.getImages().removeIf(image ->
                image.getImageId() != null && image.getImageId().equals(imageId));
        if (!removed) {
            throw ApiException.notFound("Gallery image not found.");
        }
        products.save(product);
        return toDetail(products.findDetailByPid(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found.")));
    }

    void apply(Product product, ProductRequest request) {
        Category category = request.categoryId() == null ? null : categories.require(request.categoryId());
        if (request.brandId() != null) {
            Brand brand = brands.findById(request.brandId())
                    .orElseThrow(() -> ApiException.notFound("Brand not found."));
            product.setBrand(brand);
        }
        product.setName(request.name().trim());
        product.setDescription(trimToNull(request.description()));
        product.setCategory(category);
        product.setPrice(Money.amount(request.price()));
        product.setCompareAtPrice(request.compareAtPrice() == null ? null : Money.amount(request.compareAtPrice()));
        validateCompareAtPrice(product.getPrice(), product.getCompareAtPrice());
        product.setStock(request.stock() == null ? 0 : request.stock());
        product.setImageUrl(trimToNull(request.imageUrl()));
        product.setActive(request.active() == null ? Boolean.TRUE.equals(product.getActive()) || product.getPid() == null : request.active());
        product.setFeatured(request.featured() == null ? Boolean.TRUE.equals(product.getFeatured()) : request.featured());
        if (request.spec() != null) {
            applySpec(product, request.spec());
        }
    }

    private void applySpec(Product product, ProductSpecRequest request) {
        ProductSpec spec = product.getSpec();
        if (spec == null) {
            spec = new ProductSpec();
            spec.setProduct(product);
            product.setSpec(spec);
        }
        spec.setFrameShape(trimToNull(request.frameShape()));
        spec.setFrameMaterial(trimToNull(request.frameMaterial()));
        spec.setFrameColor(trimToNull(request.frameColor()));
        spec.setLensType(trimToNull(request.lensType()));
        spec.setGender(request.gender() == null || request.gender().isBlank() ? "unisex" : request.gender().trim().toLowerCase());
        spec.setFrameSize(trimToNull(request.frameSize()));
        spec.setFrameWidthMm(request.frameWidthMm());
        spec.setLensWidthMm(request.lensWidthMm());
        spec.setBridgeMm(request.bridgeMm());
        spec.setTempleMm(request.templeMm());
        spec.setWeightGrams(request.weightGrams());
        spec.setTryOnOverlayUrl(trimToNull(request.tryOnOverlayUrl()));
        spec.setTryOnScale(request.tryOnScale() == null ? BigDecimal.ONE : request.tryOnScale());
        spec.setTryOnOffsetY(request.tryOnOffsetY() == null ? BigDecimal.ZERO : request.tryOnOffsetY());
    }

    private void validateCompareAtPrice(BigDecimal price, BigDecimal compareAtPrice) {
        if (compareAtPrice != null && price != null && compareAtPrice.compareTo(BigDecimal.ZERO) > 0
                && compareAtPrice.compareTo(price) <= 0) {
            throw ApiException.badRequest("Compare-at price must be greater than the selling price when provided.");
        }
    }

    public ProductSummaryResponse toSummary(Product product) {
        return toSummary(product, dealerOf(product.getDealerId()));
    }

    public ProductSummaryResponse toSummary(Product product, Dealer dealer) {
        BigDecimal price = Money.amount(product.getPrice());
        Integer stock = product.getStock() == null ? 0 : product.getStock();
        boolean priceAvailable = price.signum() > 0;
        boolean inStock = stock > 0;
        ProductSpec spec = product.getSpec();
        return new ProductSummaryResponse(
                product.getPid(),
                product.getName(),
                product.getCategoryId(),
                product.getCategoryName(),
                product.getBrandId(),
                product.getBrandName(),
                product.getDealerId(),
                dealer == null ? null : dealer.getShopName(),
                dealer == null ? null : dealer.getCity(),
                price,
                product.getCompareAtPrice(),
                stock,
                product.getImageUrl(),
                product.getActive(),
                product.getFeatured(),
                Boolean.TRUE.equals(product.getActive()) && priceAvailable && inStock,
                priceAvailable,
                inStock,
                spec == null ? null : spec.getFrameShape(),
                spec == null ? null : spec.getFrameColor(),
                spec == null ? null : spec.getFrameSize(),
                product.getTryOnAssetUrl(),
                product.getTryOnStatus()
        );
    }

    public ProductResponse toDetail(Product product) {
        return toDetail(product, dealerOf(product.getDealerId()));
    }

    public ProductResponse toDetail(Product product, Dealer dealer) {
        BigDecimal price = Money.amount(product.getPrice());
        Integer stock = product.getStock() == null ? 0 : product.getStock();
        boolean priceAvailable = price.signum() > 0;
        boolean inStock = stock > 0;
        return new ProductResponse(
                product.getPid(),
                product.getName(),
                product.getDescription(),
                product.getCategoryId(),
                product.getCategoryName(),
                product.getBrandId(),
                product.getBrandName(),
                product.getDealerId(),
                dealer == null ? null : dealer.getShopName(),
                dealer == null ? null : dealer.getCity(),
                price,
                product.getCompareAtPrice(),
                stock,
                product.getImageUrl(),
                gallery(product),
                imageRecords(product),
                product.getActive(),
                product.getFeatured(),
                Boolean.TRUE.equals(product.getActive()) && priceAvailable && inStock,
                priceAvailable,
                inStock,
                product.getTryOnAssetUrl(),
                product.getTryOnStatus(),
                toSpecResponse(product.getSpec()),
                product.getCreatedAt(),
                product.getUpdatedAt()
        );
    }

    private Dealer dealerOf(Integer dealerId) {
        return dealerId == null ? null : dealers.findById(dealerId).orElse(null);
    }

    private Map<Integer, Dealer> dealersByIds(List<Product> products) {
        Set<Integer> ids = new LinkedHashSet<>();
        for (Product product : products) {
            if (product.getDealerId() != null) {
                ids.add(product.getDealerId());
            }
        }
        if (ids.isEmpty()) {
            // HashMap (unlike Map.of) tolerates a null key lookup: legacy
            // products have dealer_id = NULL and callers do dealerMap.get(null).
            return new HashMap<>();
        }
        Map<Integer, Dealer> map = new HashMap<>();
        for (Dealer dealer : dealers.findAllById(ids)) {
            map.put(dealer.getDealerId(), dealer);
        }
        return map;
    }

    private ProductSpecResponse toSpecResponse(ProductSpec spec) {
        if (spec == null) {
            return null;
        }
        return new ProductSpecResponse(
                spec.getFrameShape(),
                spec.getFrameMaterial(),
                spec.getFrameColor(),
                spec.getLensType(),
                spec.getGender(),
                spec.getFrameSize(),
                spec.getFrameWidthMm(),
                spec.getLensWidthMm(),
                spec.getBridgeMm(),
                spec.getTempleMm(),
                spec.getWeightGrams(),
                spec.getTryOnOverlayUrl(),
                spec.getTryOnScale(),
                spec.getTryOnOffsetY()
        );
    }

    private List<ProductImageResponse> imageRecords(Product product) {
        if (product.getImages() == null || product.getImages().isEmpty()) {
            return List.of();
        }
        return product.getImages().stream()
                .map(image -> new ProductImageResponse(
                        image.getImageId(),
                        image.getImageUrl(),
                        image.getAltText(),
                        image.getSortOrder()))
                .toList();
    }

    private List<String> gallery(Product product) {
        Set<String> urls = new LinkedHashSet<>();
        if (product.getImageUrl() != null && !product.getImageUrl().isBlank()) {
            urls.add(product.getImageUrl().trim());
        }
        if (product.getImages() != null) {
            for (ProductImage image : product.getImages()) {
                if (image.getImageUrl() != null && !image.getImageUrl().isBlank()) {
                    urls.add(image.getImageUrl().trim());
                }
            }
        }
        return new ArrayList<>(urls);
    }

    private Sort parseSort(String sort) {
        if (sort == null || sort.isBlank() || "latest".equalsIgnoreCase(sort)) {
            return Sort.by(Sort.Direction.DESC, "pid");
        }
        return switch (sort.toLowerCase()) {
            case "price_asc" -> Sort.by(Sort.Direction.ASC, "price").and(Sort.by(Sort.Direction.DESC, "pid"));
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "price").and(Sort.by(Sort.Direction.DESC, "pid"));
            case "name_asc" -> Sort.by(Sort.Direction.ASC, "name");
            case "featured" -> Sort.by(Sort.Direction.DESC, "featured").and(Sort.by(Sort.Direction.DESC, "pid"));
            default -> Sort.by(Sort.Direction.DESC, "pid");
        };
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
