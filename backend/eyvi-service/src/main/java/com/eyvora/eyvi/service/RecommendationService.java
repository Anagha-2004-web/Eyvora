package com.eyvora.eyvi.service;

import com.eyvora.eyvi.dto.ProductCard;
import com.eyvora.product.dto.ProductResponse;
import com.eyvora.product.dto.ProductSpecResponse;
import com.eyvora.product.dto.ProductSummaryResponse;
import com.eyvora.product.service.ProductService;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Ranks real catalogue products for a shopping request.
 *
 * <p>Eyvi never invents a product. Every field on a {@link ProductCard} comes
 * from {@link ProductService}. Style metadata is inferred from the real product
 * name and category only, because the demo catalogue has no populated
 * {@code product_specs} rows yet. Rationales therefore describe styling, not
 * stored measurements.</p>
 */
@Service
public class RecommendationService {

    private static final Logger log = LoggerFactory.getLogger(RecommendationService.class);

    private static final Set<Integer> FRAME_CATEGORIES = Set.of(6, 7, 10, 11);
    private static final Set<Integer> SPECTACLE_CATEGORIES = Set.of(6, 7, 10);
    private static final Set<Integer> SUNGLASS_CATEGORIES = Set.of(8);
    private static final Set<Integer> CONTACT_CATEGORIES = Set.of(9);
    private static final Set<Integer> ALL_EYEWEAR_CATEGORIES = Set.of(6, 7, 8, 9, 10, 11);

    private static final List<String> LIGHTWEIGHT_WORDS =
            List.of("titanium", "air", "slim", "rimless", "minimal", "feather", "ultra", "light");
    private static final List<String> OFFICE_WORDS =
            List.of("executive", "minimal", "titanium", "rimless", "slim", "classic", "professional", "metal");
    private static final List<String> OVERSIZED_WORDS =
            List.of("oversized", "bold", "large", "wide", "statement");

    private static final List<String> ROUND_WORDS = List.of("round", "circle", "circular");
    private static final List<String> SQUARE_WORDS = List.of("square", "rectangle", "rectangular");
    private static final List<String> CAT_EYE_WORDS = List.of("cat-eye", "cat eye", "cateye");
    private static final List<String> AVIATOR_WORDS = List.of("aviator", "pilot");
    private static final List<String> WAYFARER_WORDS = List.of("wayfarer");
    private static final List<String> GEOMETRIC_WORDS = List.of("geometric", "hexagon");
    private static final List<String> RIMLESS_WORDS = List.of("rimless", "frameless");
    private static final List<String> BROWLINE_WORDS = List.of("browline", "clubmaster");
    private static final List<String> OVAL_WORDS = List.of("oval");

    private final ProductService products;

    public RecommendationService(ProductService products) {
        this.products = products;
    }

    public List<ProductCard> recommend(EyviSearch search) {
        int limit = Math.min(Math.max(search.limit() <= 0 ? 6 : search.limit(), 1), 12);
        Set<Integer> allowedCategories = categoryIds(search.category());

        List<ProductSummaryResponse> candidates = products.list(
                null, null, null, null,
                search.minPrice(), search.maxPrice(),
                true, null, null, null, null,
                true, 0, 100, "featured").content();

        List<Scored> scored = new ArrayList<>();
        for (ProductSummaryResponse product : candidates) {
            if (product.categoryId() == null || !allowedCategories.contains(product.categoryId())) {
                continue;
            }
            int score = score(product, search);
            scored.add(new Scored(product, score));
        }

        scored.sort(Comparator
                .comparingInt(Scored::score).reversed()
                .thenComparing(scoredItem -> Boolean.TRUE.equals(scoredItem.product().featured()) ? 0 : 1)
                .thenComparing(scoredItem -> scoredItem.product().pid()));

        List<ProductCard> cards = new ArrayList<>();
        for (Scored item : scored) {
            if (cards.size() >= limit) {
                break;
            }
            cards.add(toCard(item.product(), rationale(item.product(), search)));
        }
        return cards;
    }

    public List<ProductCard> explore(String category, int limit) {
        return recommend(new EyviSearch(
                category == null || category.isBlank() ? "all" : category,
                null, null, null, null, false, false, false, List.of(),
                Math.min(Math.max(limit, 1), 12)));
    }

    /** A single real product, used when the conversation refers to a frame. */
    public ProductCard card(Integer pid, String rationale) {
        if (pid == null) {
            return null;
        }
        try {
            ProductResponse detail = products.getPublic(pid);
            return fromDetail(detail, rationale);
        } catch (RuntimeException e) {
            log.debug("Product {} is not publicly available: {}", pid, e.getMessage());
            return null;
        }
    }

    /** Alternative frames for the virtual try-on feedback screen. */
    public List<ProductCard> alternatives(String category, String faceShape, List<Integer> exclude, int limit) {
        return recommend(new EyviSearch(category, faceShape, null, null, null,
                false, false, false, exclude, limit));
    }

    private Set<Integer> categoryIds(String category) {
        if (category == null || category.isBlank()) {
            return FRAME_CATEGORIES;
        }
        return switch (category.toLowerCase(Locale.ROOT)) {
            case "spectacles", "eyeglasses", "glasses" -> SPECTACLE_CATEGORIES;
            case "sunglasses", "sunglass", "sun" -> SUNGLASS_CATEGORIES;
            case "contact_lens", "contact-lens", "contact lenses" -> CONTACT_CATEGORIES;
            case "all", "everything" -> ALL_EYEWEAR_CATEGORIES;
            default -> FRAME_CATEGORIES;
        };
    }

    private int score(ProductSummaryResponse product, EyviSearch search) {
        String name = lower(product.name());
        int score = 0;

        if (search.query() != null && !search.query().isBlank() && name.contains(lower(search.query()))) {
            score += 40;
        }
        if (search.faceShape() != null) {
            Set<String> primary = primaryShapesForFace(search.faceShape());
            Set<String> secondary = secondaryShapesForFace(search.faceShape());
            Set<String> inferred = inferredShapes(name);
            if (inferred.stream().anyMatch(primary::contains)) {
                score += 32;
            } else if (inferred.stream().anyMatch(secondary::contains)) {
                score += 16;
            }
        }
        if (search.lightweight() && containsAny(name, LIGHTWEIGHT_WORDS)) {
            score += 26;
        }
        if (search.office() && containsAny(name, OFFICE_WORDS)) {
            score += 22;
        }
        if (search.office() && containsAny(name, List.of("bold", "oversized", "retro", "statement"))) {
            score -= 10;
        }
        if (search.oversized() && containsAny(name, OVERSIZED_WORDS)) {
            score += 26;
        }
        if (Boolean.TRUE.equals(product.featured())) {
            score += 6;
        }
        if (product.inStock()) {
            score += 4;
        }
        if (product.priceAvailable()) {
            score += 2;
        }
        if (product.tryOnAssetUrl() != null && !product.tryOnAssetUrl().isBlank()) {
            score += 2;
        }
        if (search.safeExcludeIds().contains(product.pid())) {
            score -= 500;
        }
        return score;
    }

    private Set<String> primaryShapesForFace(String faceShape) {
        return switch (lower(faceShape)) {
            case "round" -> Set.of("square", "geometric", "wayfarer", "browline");
            case "square" -> Set.of("round", "oval", "cat-eye", "rimless");
            case "heart" -> Set.of("cat-eye", "oval", "rimless");
            case "diamond" -> Set.of("cat-eye", "oval", "rimless", "browline");
            case "oblong" -> Set.of("oversized", "square", "wayfarer", "browline");
            default -> Set.of("round", "square", "oval", "cat-eye", "aviator",
                    "wayfarer", "geometric", "rimless", "browline", "oversized");
        };
    }

    private Set<String> secondaryShapesForFace(String faceShape) {
        return switch (lower(faceShape)) {
            case "round" -> Set.of("aviator", "cat-eye", "oversized");
            case "square" -> Set.of("aviator", "browline", "oversized");
            case "heart" -> Set.of("aviator", "round", "browline");
            case "diamond" -> Set.of("aviator", "round", "square");
            case "oblong" -> Set.of("aviator", "geometric", "rimless");
            default -> Set.of();
        };
    }

    private Set<String> inferredShapes(String name) {
        Set<String> shapes = new LinkedHashSet<>();
        if (containsAny(name, ROUND_WORDS)) shapes.add("round");
        if (containsAny(name, SQUARE_WORDS)) shapes.add("square");
        if (containsAny(name, CAT_EYE_WORDS)) shapes.add("cat-eye");
        if (containsAny(name, AVIATOR_WORDS)) shapes.add("aviator");
        if (containsAny(name, WAYFARER_WORDS)) shapes.add("wayfarer");
        if (containsAny(name, GEOMETRIC_WORDS)) shapes.add("geometric");
        if (containsAny(name, RIMLESS_WORDS)) shapes.add("rimless");
        if (containsAny(name, BROWLINE_WORDS)) shapes.add("browline");
        if (containsAny(name, OVAL_WORDS)) shapes.add("oval");
        if (containsAny(name, OVERSIZED_WORDS)) shapes.add("oversized");
        return shapes;
    }

    private String rationale(ProductSummaryResponse product, EyviSearch search) {
        List<String> parts = new ArrayList<>();
        String faceShape = lower(search.faceShape());
        if (!faceShape.isBlank()) {
            String shapeLine = switch (faceShape) {
                case "round" -> "Angular edges add definition to a round face.";
                case "square" -> "Softer curves balance a strong, angular jawline.";
                case "heart" -> "A slightly wider brow line flatters a heart-shaped face.";
                case "diamond" -> "Brow and temple detail balances narrower cheekbones.";
                case "oblong" -> "A little extra depth helps balance a longer face.";
                case "oval" -> "Oval faces suit most shapes, and this keeps the balance clean.";
                default -> null;
            };
            if (shapeLine != null) {
                parts.add(shapeLine);
            }
        }
        if (search.query() != null && !search.query().isBlank()) {
            parts.add("Selected for your interest in " + search.query().trim().toLowerCase(Locale.ROOT) + " frames.");
        }
        if (search.office()) {
            parts.add("A restrained, professional look that works for office days.");
        }
        if (search.lightweight()) {
            parts.add("Named for a light, easy-to-wear build.");
        }
        if (search.oversized()) {
            parts.add("A statement silhouette with extra presence.");
        }
        if (parts.isEmpty()) {
            parts.add("A popular pick from our " + safe(product.categoryName(), "eyewear") + " collection.");
        }
        if (product.tryOnAssetUrl() != null && "approved".equalsIgnoreCase(safe(product.tryOnStatus(), ""))) {
            parts.add("You can try it on virtually.");
        }
        return String.join(" ", parts);
    }

    private ProductCard toCard(ProductSummaryResponse summary, String rationale) {
        try {
            ProductResponse detail = products.getPublic(summary.pid());
            return fromDetail(detail, rationale);
        } catch (RuntimeException e) {
            return new ProductCard(
                    summary.pid(),
                    summary.name(),
                    summary.categoryName(),
                    summary.dealerName(),
                    summary.price(),
                    summary.priceAvailable(),
                    summary.inStock(),
                    summary.imageUrl(),
                    null,
                    summary.frameShape(),
                    summary.frameSize(),
                    rationale,
                    summary.tryOnAssetUrl(),
                    tryOnReady(summary.tryOnAssetUrl(), summary.tryOnStatus())
            );
        }
    }

    private ProductCard fromDetail(ProductResponse detail, String rationale) {
        ProductSpecResponse spec = detail.spec();
        String frameShape = spec != null && spec.frameShape() != null ? spec.frameShape() : null;
        String frameSize = spec != null && spec.frameSize() != null ? spec.frameSize() : null;
        return new ProductCard(
                detail.pid(),
                detail.name(),
                detail.categoryName(),
                detail.dealerName(),
                detail.price(),
                detail.priceAvailable(),
                detail.inStock(),
                detail.imageUrl(),
                detail.description(),
                frameShape,
                frameSize,
                rationale,
                detail.tryOnAssetUrl(),
                tryOnReady(detail.tryOnAssetUrl(), detail.tryOnStatus())
        );
    }

    private boolean tryOnReady(String assetUrl, String status) {
        return assetUrl != null && !assetUrl.isBlank() && "approved".equalsIgnoreCase(safe(status, ""));
    }

    private boolean containsAny(String text, List<String> needles) {
        for (String needle : needles) {
            if (text.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private String lower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }

    private String safe(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private record Scored(ProductSummaryResponse product, int score) {
    }
}
