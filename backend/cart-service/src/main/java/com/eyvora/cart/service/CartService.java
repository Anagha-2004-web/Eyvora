package com.eyvora.cart.service;

import com.eyvora.cart.dto.AddCartItemRequest;
import com.eyvora.cart.dto.CartItemResponse;
import com.eyvora.cart.dto.CartResponse;
import com.eyvora.cart.dto.CheckoutLine;
import com.eyvora.cart.dto.CheckoutSnapshot;
import com.eyvora.cart.dto.UpdateCartItemRequest;
import com.eyvora.cart.entity.CartItem;
import com.eyvora.cart.repository.CartItemRepository;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.security.CurrentUser;
import com.eyvora.common.util.Money;
import com.eyvora.product.catalog.ProductCatalog;
import com.eyvora.product.catalog.ProductSnapshot;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CartService {

    private static final int MAX_QTY_PER_ITEM = 10;

    private final CartItemRepository cartItems;
    private final ProductCatalog products;

    public CartService(CartItemRepository cartItems, ProductCatalog products) {
        this.cartItems = cartItems;
        this.products = products;
    }

    @Transactional(readOnly = true)
    public CartResponse getMyCart() {
        Integer uid = CurrentUser.uid();
        List<CartItem> items = cartItems.findByUidOrderByAddedAtDesc(uid);
        if (items.isEmpty()) {
            return new CartResponse(List.of(), 0, 0, Money.amount(BigDecimal.ZERO), false,
                    "Your cart is empty.");
        }
        Map<Integer, ProductSnapshot> snapshots = products.snapshots(
                items.stream().map(CartItem::getProductPid).distinct().toList());
        List<CartItemResponse> responses = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        int totalQty = 0;
        boolean checkoutReady = true;
        String checkoutMessage = null;

        for (CartItem item : items) {
            ProductSnapshot snapshot = snapshots.get(item.getProductPid());
            if (snapshot == null) {
                responses.add(new CartItemResponse(item.getCartId(), item.getProductPid(), "Unavailable product", null,
                        Money.amount(BigDecimal.ZERO), item.getQuantity(), Money.amount(BigDecimal.ZERO), 0, false, false, false, false,
                        "This product is no longer available.", null));
                checkoutReady = false;
                checkoutMessage = "Some items in your cart are unavailable. Please review your cart.";
                continue;
            }
            BigDecimal unitPrice = Money.amount(snapshot.price());
            boolean priceAvailable = unitPrice.signum() > 0;
            int stock = snapshot.stock() == null ? 0 : snapshot.stock();
            boolean inStock = stock > 0 && stock >= item.getQuantity();
            boolean purchasable = snapshot.active() && priceAvailable && inStock;
            String issue = issue(snapshot, item.getQuantity(), priceAvailable, stock);
            if (issue != null) {
                checkoutReady = false;
                if (checkoutMessage == null) {
                    checkoutMessage = issue;
                }
            }
            BigDecimal lineTotal = Money.multiply(unitPrice, item.getQuantity());
            if (purchasable) {
                subtotal = subtotal.add(lineTotal);
            }
            totalQty += item.getQuantity();
            responses.add(new CartItemResponse(
                    item.getCartId(),
                    snapshot.pid(),
                    snapshot.name(),
                    snapshot.imageUrl(),
                    unitPrice,
                    item.getQuantity(),
                    lineTotal,
                    stock,
                    snapshot.active(),
                    purchasable,
                    priceAvailable,
                    stock >= item.getQuantity(),
                    issue,
                    item.getSelectedSize()
            ));
        }
        if (responses.isEmpty()) {
            checkoutReady = false;
            checkoutMessage = "Your cart is empty.";
        }
        return new CartResponse(responses, responses.size(), totalQty, Money.amount(subtotal), checkoutReady, checkoutMessage);
    }

    @Transactional
    public CartItemResponse add(AddCartItemRequest request) {
        Integer uid = CurrentUser.uid();
        ProductSnapshot snapshot = products.require(request.productId());
        if (!snapshot.active()) {
            throw ApiException.conflict("This product is currently unavailable.");
        }
        int quantity = Math.min(request.quantity(), MAX_QTY_PER_ITEM);
        CartItem item = cartItems.findByUidAndProductPid(uid, snapshot.pid()).orElse(null);
        if (item == null) {
            item = new CartItem();
            item.setUid(uid);
            item.setProductPid(snapshot.pid());
            item.setQuantity(quantity);
            item.setSelectedSize(request.selectedSize());
        } else {
            item.setQuantity(Math.min(item.getQuantity() + quantity, MAX_QTY_PER_ITEM));
            if (request.selectedSize() != null && !request.selectedSize().isBlank()) {
                item.setSelectedSize(request.selectedSize().trim());
            }
        }
        CartItem saved = cartItems.save(item);
        return toItemResponse(saved, snapshot);
    }

    @Transactional
    public CartItemResponse updateQuantity(Integer cartId, UpdateCartItemRequest request) {
        Integer uid = CurrentUser.uid();
        CartItem item = cartItems.findByCartIdAndUid(cartId, uid)
                .orElseThrow(() -> ApiException.notFound("Cart item not found."));
        item.setQuantity(Math.min(request.quantity(), MAX_QTY_PER_ITEM));
        if (request.selectedSize() != null && !request.selectedSize().isBlank()) {
            item.setSelectedSize(request.selectedSize().trim());
        }
        CartItem saved = cartItems.save(item);
        ProductSnapshot snapshot = products.require(saved.getProductPid());
        return toItemResponse(saved, snapshot);
    }

    @Transactional
    public void remove(Integer cartId) {
        Integer uid = CurrentUser.uid();
        CartItem item = cartItems.findByCartIdAndUid(cartId, uid)
                .orElseThrow(() -> ApiException.notFound("Cart item not found."));
        cartItems.delete(item);
    }

    @Transactional
    public void clearMyCart() {
        cartItems.deleteByUid(CurrentUser.uid());
    }

    @Transactional(readOnly = true)
    public CheckoutSnapshot createCheckoutSnapshot(Integer uid) {
        List<CartItem> items = cartItems.findByUidOrderByAddedAtDesc(uid);
        if (items.isEmpty()) {
            throw ApiException.badRequest("Your cart is empty.");
        }
        Map<Integer, ProductSnapshot> snapshots = products.snapshots(
                items.stream().map(CartItem::getProductPid).distinct().toList());

        List<CheckoutLine> lines = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        int totalQty = 0;
        for (CartItem item : items) {
            ProductSnapshot snapshot = snapshots.get(item.getProductPid());
            if (snapshot == null) {
                throw ApiException.conflict("A product in your cart is no longer available.");
            }
            if (!snapshot.active()) {
                throw ApiException.conflict("Product '" + snapshot.name() + "' is no longer available.");
            }
            if (snapshot.price() == null || snapshot.price().signum() <= 0) {
                throw ApiException.conflict("Product '" + snapshot.name() + "' is not yet available for purchase.");
            }
            int stock = snapshot.stock() == null ? 0 : snapshot.stock();
            if (stock < item.getQuantity()) {
                throw ApiException.conflict("Insufficient stock for '" + snapshot.name() + "'.");
            }
            BigDecimal unitPrice = Money.amount(snapshot.price());
            BigDecimal lineTotal = Money.multiply(unitPrice, item.getQuantity());
            lines.add(new CheckoutLine(
                    item.getCartId(),
                    snapshot.pid(),
                    snapshot.name(),
                    snapshot.imageUrl(),
                    unitPrice,
                    item.getQuantity(),
                    lineTotal,
                    item.getSelectedSize()
            ));
            subtotal = subtotal.add(lineTotal);
            totalQty += item.getQuantity();
        }
        return new CheckoutSnapshot(uid, lines, Money.amount(subtotal), totalQty);
    }

    private CartItemResponse toItemResponse(CartItem item, ProductSnapshot snapshot) {
        BigDecimal unitPrice = Money.amount(snapshot.price());
        boolean priceAvailable = unitPrice.signum() > 0;
        int stock = snapshot.stock() == null ? 0 : snapshot.stock();
        boolean inStock = stock >= item.getQuantity();
        boolean purchasable = snapshot.active() && priceAvailable && inStock && stock > 0;
        String issue = issue(snapshot, item.getQuantity(), priceAvailable, stock);
        return new CartItemResponse(
                item.getCartId(),
                snapshot.pid(),
                snapshot.name(),
                snapshot.imageUrl(),
                unitPrice,
                item.getQuantity(),
                Money.multiply(unitPrice, item.getQuantity()),
                stock,
                snapshot.active(),
                purchasable,
                priceAvailable,
                inStock,
                issue,
                item.getSelectedSize()
        );
    }

    private String issue(ProductSnapshot snapshot, int quantity, boolean priceAvailable, int stock) {
        if (!snapshot.active()) {
            return "This product is currently unavailable.";
        }
        if (!priceAvailable) {
            return "Price is not set yet. This item cannot be purchased right now.";
        }
        if (stock <= 0) {
            return "This product is out of stock.";
        }
        if (stock < quantity) {
            return "Only " + stock + " left in stock.";
        }
        return null;
    }
}
