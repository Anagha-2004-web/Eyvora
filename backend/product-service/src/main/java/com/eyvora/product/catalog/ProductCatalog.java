package com.eyvora.product.catalog;

import java.util.List;
import java.util.Map;

public interface ProductCatalog {

    ProductSnapshot requireActivePurchasable(Integer pid);

    ProductSnapshot require(Integer pid);

    Map<Integer, ProductSnapshot> snapshots(List<Integer> pids);

    void reserveStock(Integer pid, int quantity);

    void releaseStock(Integer pid, int quantity);
}
