package com.eyvora.product.service;

import com.eyvora.common.exception.ApiException;
import com.eyvora.product.catalog.ProductCatalog;
import com.eyvora.product.catalog.ProductSnapshot;
import com.eyvora.product.entity.Product;
import com.eyvora.product.repository.ProductRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductCatalogService implements ProductCatalog {

    private final ProductRepository products;

    public ProductCatalogService(ProductRepository products) {
        this.products = products;
    }

    @Override
    @Transactional(readOnly = true)
    public ProductSnapshot requireActivePurchasable(Integer pid) {
        ProductSnapshot snapshot = require(pid);
        if (!snapshot.active()) {
            throw ApiException.conflict("This product is currently unavailable.");
        }
        if (snapshot.price() == null || snapshot.price().signum() <= 0) {
            throw ApiException.conflict("This product is not yet available for purchase.");
        }
        if (snapshot.stock() == null || snapshot.stock() <= 0) {
            throw ApiException.conflict("This product is out of stock.");
        }
        return snapshot;
    }

    @Override
    @Transactional(readOnly = true)
    public ProductSnapshot require(Integer pid) {
        Product product = products.findById(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        return toSnapshot(product);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Integer, ProductSnapshot> snapshots(List<Integer> pids) {
        if (pids == null || pids.isEmpty()) {
            return Map.of();
        }
        Map<Integer, ProductSnapshot> map = new LinkedHashMap<>();
        for (Product product : products.findByPidIn(pids)) {
            map.put(product.getPid(), toSnapshot(product));
        }
        return map;
    }

    @Override
    @Transactional
    public void reserveStock(Integer pid, int quantity) {
        if (quantity <= 0) {
            throw ApiException.badRequest("Quantity must be greater than zero.");
        }
        Product product = products.findWithLockByPid(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        if (!Boolean.TRUE.equals(product.getActive())) {
            throw ApiException.conflict("Product '" + product.getName() + "' is no longer available.");
        }
        if (product.getPrice() == null || product.getPrice().signum() <= 0) {
            throw ApiException.conflict("Product '" + product.getName() + "' is not yet available for purchase.");
        }
        int stock = product.getStock() == null ? 0 : product.getStock();
        if (stock < quantity) {
            throw ApiException.conflict("Insufficient stock for '" + product.getName() + "'.");
        }
        product.setStock(stock - quantity);
        products.save(product);
    }

    @Override
    @Transactional
    public void releaseStock(Integer pid, int quantity) {
        if (quantity <= 0) {
            return;
        }
        Product product = products.findWithLockByPid(pid)
                .orElseThrow(() -> ApiException.notFound("Product not found."));
        int stock = product.getStock() == null ? 0 : product.getStock();
        product.setStock(stock + quantity);
        products.save(product);
    }

    private ProductSnapshot toSnapshot(Product product) {
        return new ProductSnapshot(
                product.getPid(),
                product.getName(),
                product.getImageUrl(),
                product.getPrice(),
                product.getStock(),
                product.getDealerId(),
                product.getBrandName(),
                Boolean.TRUE.equals(product.getActive())
        );
    }
}
