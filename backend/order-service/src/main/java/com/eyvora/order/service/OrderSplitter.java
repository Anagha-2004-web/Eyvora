package com.eyvora.order.service;

import com.eyvora.cart.dto.CheckoutLine;
import com.eyvora.common.exception.ApiException;
import com.eyvora.common.util.Money;
import com.eyvora.dealer.entity.Dealer;
import com.eyvora.order.entity.Order;
import com.eyvora.order.entity.OrderItem;
import com.eyvora.order.entity.SubOrder;
import com.eyvora.order.entity.SubOrderStatus;
import com.eyvora.product.catalog.ProductSnapshot;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * Splits one checkout into one sub-order per dealer.
 *
 * <p>All values that can change later (shop name, commission rate, product
 * name, brand and image) are snapshotted onto the sub-order and its items, so
 * historical orders never change when the catalogue or commission changes.</p>
 */
@Service
public class OrderSplitter {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal DEFAULT_COMMISSION = new BigDecimal("12.00");

    public List<SubOrder> split(Order order,
                                List<CheckoutLine> lines,
                                Map<Integer, ProductSnapshot> products,
                                Map<Integer, Dealer> dealers) {
        Map<Integer, List<CheckoutLine>> byDealer = new LinkedHashMap<>();
        for (CheckoutLine line : lines) {
            ProductSnapshot snapshot = products.get(line.productId());
            if (snapshot == null) {
                throw ApiException.conflict("'" + line.name() + "' is no longer available.");
            }
            if (snapshot.dealerId() == null) {
                throw ApiException.conflict("'" + line.name() + "' is not assigned to a seller yet.");
            }
            byDealer.computeIfAbsent(snapshot.dealerId(), key -> new ArrayList<>()).add(line);
        }

        List<SubOrder> subOrders = new ArrayList<>();
        BigDecimal platformFee = BigDecimal.ZERO;
        BigDecimal subtotal = BigDecimal.ZERO;

        for (Map.Entry<Integer, List<CheckoutLine>> entry : byDealer.entrySet()) {
            Dealer dealer = dealers.get(entry.getKey());
            if (dealer == null) {
                throw ApiException.conflict("The seller for one of your items is unavailable. Please refresh your cart.");
            }
            BigDecimal rate = dealer.getCommissionRate() == null
                    ? DEFAULT_COMMISSION
                    : dealer.getCommissionRate();

            SubOrder subOrder = new SubOrder();
            subOrder.setOrder(order);
            subOrder.setDealerId(dealer.getDealerId());
            subOrder.setDealerName(dealer.getShopName());
            // Prepaid orders are considered accepted by the shop immediately;
            // COD orders wait for the dealer to confirm.
            subOrder.setStatus(Order.PAYMENT_PAID.equals(order.getPaymentStatus())
                    ? SubOrderStatus.CONFIRMED
                    : SubOrderStatus.PENDING);
            subOrder.setCommissionRate(Money.amount(rate));

            BigDecimal legSubtotal = BigDecimal.ZERO;
            for (CheckoutLine line : entry.getValue()) {
                ProductSnapshot snapshot = products.get(line.productId());

                OrderItem item = new OrderItem();
                item.setOrder(order);
                item.setSubOrder(subOrder);
                item.setDealerId(dealer.getDealerId());
                item.setProductPid(line.productId());
                item.setBrandName(snapshot.brandName());
                item.setProductNameSnapshot(line.name());
                item.setImageUrlSnapshot(line.imageUrl());
                item.setQuantity(line.quantity());
                item.setSelectedSize(line.selectedSize());
                item.setPricePerUnit(Money.amount(line.unitPrice()));
                item.setTotalPrice(Money.amount(line.lineTotal()));

                subOrder.getItems().add(item);
                order.getItems().add(item);
                legSubtotal = legSubtotal.add(Money.amount(line.lineTotal()));
            }

            BigDecimal commission = legSubtotal.multiply(rate)
                    .divide(HUNDRED, 2, RoundingMode.HALF_UP);
            subOrder.setSubtotal(Money.amount(legSubtotal));
            subOrder.setCommissionAmount(Money.amount(commission));
            subOrder.setDealerEarning(Money.amount(legSubtotal.subtract(commission)));

            platformFee = platformFee.add(commission);
            subtotal = subtotal.add(legSubtotal);
            subOrders.add(subOrder);
        }

        order.setSubtotalAmount(Money.amount(subtotal));
        order.setPlatformFee(Money.amount(platformFee));
        order.setStatus(deriveParentStatus(subOrders));
        return subOrders;
    }

    /**
     * Parent order status is a summary of its shipments, never set by hand.
     */
    public static String deriveParentStatus(Collection<SubOrder> subOrders) {
        if (subOrders == null || subOrders.isEmpty()) {
            return Order.STATUS_PENDING;
        }
        boolean allCancelled = subOrders.stream()
                .allMatch(s -> SubOrderStatus.CANCELLED.equalsIgnoreCase(s.getStatus()));
        if (allCancelled) {
            return Order.STATUS_CANCELLED;
        }
        boolean allFinished = subOrders.stream().allMatch(s ->
                SubOrderStatus.DELIVERED.equalsIgnoreCase(s.getStatus())
                        || SubOrderStatus.CANCELLED.equalsIgnoreCase(s.getStatus()));
        if (allFinished) {
            return Order.STATUS_DELIVERED;
        }
        boolean anyInTransit = subOrders.stream().anyMatch(s ->
                SubOrderStatus.SHIPPED.equalsIgnoreCase(s.getStatus())
                        || SubOrderStatus.OUT_FOR_DELIVERY.equalsIgnoreCase(s.getStatus())
                        || SubOrderStatus.DELIVERED.equalsIgnoreCase(s.getStatus()));
        if (anyInTransit) {
            // Includes partially delivered orders: the parent stays "shipped"
            // until every leg is delivered or cancelled, never regressing.
            return Order.STATUS_SHIPPED;
        }
        boolean anyStarted = subOrders.stream()
                .anyMatch(s -> !SubOrderStatus.PENDING.equalsIgnoreCase(s.getStatus()));
        return anyStarted ? Order.STATUS_PROCESSING : Order.STATUS_PENDING;
    }
}
