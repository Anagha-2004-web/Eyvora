# EYVORA — Database Mapping Document

**Database:** `eyvora` (MySQL 8.4.11)
**Source inspected:** `C:\Users\HP\Desktop\project\eyvora db.sql` (dump dated 2026-11-17 14:52:27)
**Live server:** MySQL84 service running on `localhost:3306` (not yet authenticated — see Phase 1 blockers)
**Status:** Mapping based on the dump. No database objects were created, altered, or deleted.

> **Golden rules enforced by this mapping**
> 1. The existing schema is the source of truth. No table is recreated, no column is renamed, no product row or image URL is changed.
> 2. `users.cpwd` is legacy and is **never written**. Only BCrypt hashes go into `users.pwd`.
> 3. `products.price` and `products.stock` are currently `0` for all 100 products. The application treats `0` as "not configured" and blocks checkout until an admin sets real values. No prices or stock are invented.
> 4. Schema changes are **additive only** (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN`, `INSERT IGNORE`). They are drafts awaiting approval and are not executed.
> 5. All money is `DECIMAL(10,2)`, currency **INR**.

---

## 1. Entity relationship overview

```text
users (uid) ──1:N──> cart (user_uid) ──N:1──> products (product_pid)
  │                                                │
  │                                                ├──N:1──> categories (category_id)
  │                                                ├──1:1──> product_specs (pid)          [NEW, proposed]
  │                                                ├──1:N──> product_images (product_pid) [NEW, optional]
  │                                                └──1:N──> order_items (product_pid)
  │
  ├──1:N──> orders (user_uid) ──1:N──> order_items (order_id)
  │               │
  │               └──1:1──> payment_transactions (order_id)                              [NEW, proposed]
  │
  ├──1:N──> payment_transactions (user_uid)                                              [NEW, proposed]
  └──1:N──> addresses (user_uid)                                                         [NEW, optional]

order_summary = read-only VIEW over orders + users + order_items + products
```

**JPA rule:** relationships are mapped only inside a service module. Cross-module references are stored as IDs (for example `Order.userUid`, `OrderItem.productPid`) and resolved through service interfaces, never through cross-module JPA associations.

---

## 2. `users`

Dump reference: `eyvora db.sql` lines 211–227. Current row count: **0**.

| Column | SQL type | Null | Default | Key | Java / JPA field | Notes |
|---|---|---|---|---|---|---|
| `uid` | `int` | NO | AUTO_INCREMENT | PK | `Integer uid` | Never exposed as a password lookup key. JWT subject uses `uid`. |
| `name` | `varchar(100)` | NO | — | — | `String name` | 2–100 chars. |
| `ph_no` | `varchar(20)` | NO | — | UNIQUE, indexed | `String phoneNumber` (`@Column(name="ph_no")`) | Normalized to digits/+country code. Duplicate → 409. |
| `email` | `varchar(100)` | NO | — | UNIQUE, indexed | `String email` | Lower-cased before save. Duplicate → 409. |
| `pwd` | `varchar(255)` | NO | — | — | `String passwordHash` (`@JsonIgnore`) | BCrypt only, strength 12. Never returned by any API. |
| `cpwd` | `varchar(255)` | YES | NULL | — | **NOT MAPPED** | Legacy confirm-password column. Registration leaves it `NULL`; it is never read or written. |
| `role` | `enum('user','admin','seller')` | YES | `'user'` | — | `String role` persisted; `Role` enum in DTO/service | Persisted as `String` to avoid Hibernate enum-vs-MySQL-enum validation failures. API literals: `user`, `admin`, `seller`. |
| `is_active` | `tinyint(1)` | YES | `1` | — | `Boolean active` | Checked on login **and** on every authenticated request. |
| `created_at` | `timestamp` | YES | `CURRENT_TIMESTAMP` | — | `LocalDateTime createdAt` | DB-managed. |
| `updated_at` | `timestamp` | YES | `CURRENT_TIMESTAMP ON UPDATE` | — | `LocalDateTime updatedAt` | DB-managed. |

**Constraints / behaviour**
- `email` and `ph_no` are both unique. Registration must pre-check both and still handle `DataIntegrityViolationException` (race).
- `role='seller'` exists in the enum but there is no seller UI in scope. It is recognised and treated as a non-admin.
- Admin bootstrap: the first admin is created at application startup from `ADMIN_EMAIL` + `ADMIN_PASSWORD` env vars **only if no admin exists**. The password is BCrypt-hashed at runtime. No plaintext or static hash is stored in SQL.
- Optional hardening (V7): `token_version int NOT NULL DEFAULT 0` enables true server-side logout without a token table.

**DTO mapping**

| DTO | Fields | Rules |
|---|---|---|
| `RegisterRequest` | `name`, `phoneNumber`, `email`, `password`, `confirmPassword` | `confirmPassword` exists only in the DTO; it is never persisted. Password: min 8, at least one letter and one digit. |
| `LoginRequest` | `identifier` (email **or** phone), `password` | Schema has no username column; "email or username" is implemented as email or phone. |
| `UserResponse` | `uid`, `name`, `phoneNumber`, `email`, `role`, `active`, `createdAt` | Never contains `pwd` or `cpwd`. |
| `UpdateProfileRequest` | `name`, `phoneNumber`, `email` | Email change is allowed because JWT subject is `uid`, not email. Uniqueness re-checked. |

---

## 3. `categories`

Dump reference: lines 65–72. Current row count: **8**.

| Column | SQL type | Null | Default | Key | Java / JPA field | Notes |
|---|---|---|---|---|---|---|
| `cat_id` | `int` | NO | AUTO_INCREMENT | PK | `Integer catId` | |
| `name` | `varchar(50)` | NO | — | UNIQUE | `String name` | |
| `description` | `text` | YES | NULL | — | `String description` | |
| `created_at` | `timestamp` | YES | `CURRENT_TIMESTAMP` | — | `LocalDateTime createdAt` | |

**Existing rows**

| cat_id | name | Products |
|---|---|---|
| 1 | Electronics | 0 (legacy) |
| 2 | Clothing | 0 (legacy) |
| 3 | Home & Garden | 0 (legacy) |
| 4 | Sports | 0 (legacy) |
| 5 | Books | 0 (legacy) |
| 6 | Eyeglasses | 37 |
| 7 | Frames | 34 |
| 8 | Sunglasses | 29 |

**Rules**
- The five legacy categories are **not deleted**. The storefront category navigation only returns categories that have at least one active product, so legacy categories stay invisible.
- Proposed V6 adds `Contact Lenses`, `Computer Glasses`, `Other Eyewear` with **no products** so an admin can create products in those required categories. No fake products are inserted.
- Category deletion is refused while products reference it (existing FK `products_ibfk_1`). Deactivate/hide instead.
- No `is_active` column exists; adding one is not necessary because product counts drive visibility.

---

## 4. `products`

Dump reference: lines 174–191 and the single multi-row `INSERT` on line 200. Current row count: **100** (`pid` 1–100, next AUTO_INCREMENT 101).

| Column | SQL type | Null | Default | Key | Java / JPA field | Notes |
|---|---|---|---|---|---|---|
| `pid` | `int` | NO | AUTO_INCREMENT | PK | `Integer pid` | |
| `name` | `varchar(100)` | NO | — | — | `String name` | All 100 are unique. |
| `description` | `text` | YES | NULL | — | `String description` | **All 100 are NULL.** Admin must fill; UI shows an honest empty state. |
| `category_id` | `int` | YES | NULL | FK → `categories.cat_id`, indexed | `Integer categoryId` / `@ManyToOne Category` | All 100 are set (6/7/8). Nullable in schema, so Java type must be nullable. |
| `price` | `decimal(10,2)` | NO | — | — | `BigDecimal price` | **All 100 are 0.00.** `0` = "price not configured". |
| `stock` | `int` | YES | `0` | — | `Integer stock` | **All 100 are 0.** `0` = out of stock. |
| `image_url` | `varchar(255)` | YES | NULL | — | `String imageUrl` | **All 100 populated** with ImageKit URLs. Never replaced by the app. |
| `seller_uid` | `int` | YES | NULL | FK → `users.uid`, indexed | `Integer sellerUid` | All NULL. No seller workflow in scope. |
| `is_active` | `tinyint(1)` | YES | `1` | — | `Boolean active` | Soft delete only. Hard delete is blocked by `order_items` FK once ordered. |
| `created_at` | `timestamp` | YES | `CURRENT_TIMESTAMP` | — | `LocalDateTime createdAt` | All 100 share the same timestamp. "New arrivals" therefore uses `pid DESC` as a stable tie-breaker. |
| `updated_at` | `timestamp` | YES | `CURRENT_TIMESTAMP ON UPDATE` | — | `LocalDateTime updatedAt` | |

**Proposed additive columns (V2)**

| Column | Type | Default | Purpose |
|---|---|---|---|
| `is_featured` | `tinyint(1)` | `0` | Admin-curated home page "Featured" rail. No invented flags. |
| `compare_at_price` | `decimal(10,2)` | NULL | Enables real "Special offers" (strikethrough + saving) only when admin sets it above `price`. NULL = no offer. |

**Image findings (verified over HTTP)**
- 37 images in `/Eyvora/eyeglasses/`, 34 in `/Eyvora/frames/`, 29 in `/Eyvora/sunglasses/`.
- All return `200`, `access-control-allow-origin: *` (canvas-safe), contentType `image/jpeg` (ImageKit auto-format) even though the URL ends `.png`.
- Images are **24-bit opaque PNG/JPEG with a white background** (0% alpha; 75–94% sampled white pixels), not transparent cut-outs. The Virtual Try-On pipeline therefore needs background removal or an admin-supplied overlay URL — see `product_specs.tryon_overlay_url`.
- Image dimensions vary (e.g. 515×388, 554×554, 386×518). The UI uses `object-fit: contain` and a fixed aspect ratio.

**Business rules**
- `price = 0` or `stock <= 0` → product is visible but **not purchasable** (`Price not configured` / `Out of stock`), and add-to-cart/checkout is refused server-side.
- Search/filter/sort is performed in MySQL, never by hardcoding a catalogue in React.
- Existing product names and image URLs are never modified by migrations or seeders.

---

## 5. `product_specs` — **NEW (proposed V1)**

1:1 extension of `products`. Purpose: required product specifications/filters and Virtual Try-On calibration, without touching the existing `products` table or its data.

| Column | SQL type | Null | Default | Java | Purpose |
|---|---|---|---|---|---|
| `pid` | `int` | NO | — | `Integer pid` | PK **and** FK → `products.pid` `ON DELETE CASCADE`; shared primary key, no separate auto-increment. |
| `frame_shape` | `varchar(30)` | YES | NULL | `String frameShape` | Round, square, rectangle, cat-eye, aviator, wayfarer… |
| `frame_material` | `varchar(50)` | YES | NULL | `String frameMaterial` | Acetate, metal, titanium, TR90… |
| `frame_color` | `varchar(40)` | YES | NULL | `String frameColor` | |
| `lens_type` | `varchar(40)` | YES | NULL | `String lensType` | Single vision, progressive, blue-light, polarized… |
| `gender` | `enum('men','women','unisex','kids')` | NO | `'unisex'` | `String gender` | Default is a classification, not invented product data. |
| `frame_size` | `varchar(20)` | YES | NULL | `String frameSize` | Small / medium / large. |
| `frame_width_mm` | `int` | YES | NULL | `Integer frameWidthMm` | Millimetres; `int` keeps JPA mapping simple and avoids unsigned-type validation issues. |
| `lens_width_mm` | `int` | YES | NULL | `Integer lensWidthMm` | |
| `bridge_mm` | `int` | YES | NULL | `Integer bridgeMm` | |
| `temple_mm` | `int` | YES | NULL | `Integer templeMm` | |
| `weight_grams` | `int` | YES | NULL | `Integer weightGrams` | |
| `tryon_overlay_url` | `varchar(500)` | YES | NULL | `String tryOnOverlayUrl` | Optional transparent PNG. If NULL, the client derives an overlay from `products.image_url`. |
| `tryon_scale` | `decimal(5,3)` | NO | `1.000` | `BigDecimal tryOnScale` | Admin-tuned per-product multiplier. |
| `tryon_offset_y` | `decimal(5,3)` | NO | `0.000` | `BigDecimal tryOnOffsetY` | Vertical adjustment in interocular-distance units. Negative = up. |
| `created_at` / `updated_at` | `timestamp` | YES | managed | `LocalDateTime` | |

**Rules**
- A missing row is valid; the API returns an empty specs object. Creating/updating specs uses `INSERT ... ON DUPLICATE KEY UPDATE` semantics via JPA save.
- No rows are seeded in the migration. Existing products therefore remain unchanged and the storefront shows "Specifications not added yet" until an admin fills them.
- For the Virtual Try-On, `tryon_scale`/`tryon_offset_y` are tuning hints; the UI also offers per-session sliders.

---

## 5a. `product_images` — **NEW, optional (proposed V8)**

Additional gallery images per product. The primary image **always remains** `products.image_url`; this table never replaces it and no existing URL is touched. Intended for richer product-detail galleries and category photography.

| Column | SQL type | Null | Default | Key | Java | Notes |
|---|---|---|---|---|---|---|
| `image_id` | `int` | NO | AUTO_INCREMENT | PK | `Integer imageId` | |
| `product_pid` | `int` | NO | — | FK → `products.pid` `ON DELETE CASCADE`, indexed | `Integer productPid` | |
| `image_url` | `varchar(500)` | NO | — | unique with product | `String imageUrl` | Additional image only. |
| `alt_text` | `varchar(150)` | YES | NULL | — | `String altText` | Accessibility text. |
| `sort_order` | `int` | NO | `0` | indexed with product | `Integer sortOrder` | Gallery order. |
| `created_at` | `timestamp` | YES | `CURRENT_TIMESTAMP` | — | `LocalDateTime createdAt` | |

**Rules**
- `UNIQUE(product_pid, image_url)` prevents duplicate gallery entries.
- The API returns `gallery = [products.image_url] + extras ordered by sort_order`. The first item is always the existing primary image.
- No rows are seeded. Existing product data and URLs are unchanged.
- Try-On overlays are not stored here; they use `product_specs.tryon_overlay_url` (V1) with automatic cut-out from `products.image_url` as the fallback.
- If only one image per product is desired, this table is unnecessary and can be skipped.

---

## 6. `cart`

Dump reference: lines 33–46. Current row count: **0**.

| Column | SQL type | Null | Default | Key | Java / JPA field | Notes |
|---|---|---|---|---|---|---|
| `cart_id` | `int` | NO | AUTO_INCREMENT | PK | `Integer cartId` | |
| `user_uid` | `int` | NO | — | FK → `users.uid` `ON DELETE CASCADE`, indexed | `Integer userUid` | Always taken from the JWT, never from the request body. |
| `product_pid` | `int` | NO | — | FK → `products.pid` `ON DELETE CASCADE` | `Integer productPid` | |
| `quantity` | `int` | YES | `1` | — | `Integer quantity` | Enforced 1..stock in the service. |
| `added_at` | `timestamp` | YES | `CURRENT_TIMESTAMP` | — | `LocalDateTime addedAt` | |
| `updated_at` | `timestamp` | YES | `CURRENT_TIMESTAMP ON UPDATE` | — | `LocalDateTime updatedAt` | |

**Key constraint:** `UNIQUE KEY user_uid (user_uid, product_pid)` — one row per user/product. Add-to-cart performs an upsert. Concurrent inserts are handled by catching the unique violation and retrying as an update.

**Behaviour**
- Cart is per authenticated user. No guest cart.
- `GET /api/cart` joins live product data (name, image, current price, stock, active flag) through the product-service interface. It never trusts a client-sent price.
- Invalid lines (product deactivated, stock 0, price 0) are returned with a reason and cannot be checked out.
- Subtotal and total are computed server-side: `Σ(current price × quantity)`. Shipping is free (no shipping column exists in `orders`); `orders.total_amount` therefore equals the item subtotal.
- Cart is cleared only after an order is successfully created (online payment verified or COD confirmed).
- Optional V7 `CHECK (quantity > 0)`.

---

## 7. `orders`

Dump reference: lines 141–155. Current row count: **0**.

| Column | SQL type | Null | Default | Key | Java / JPA field | Notes |
|---|---|---|---|---|---|---|
| `order_id` | `int` | NO | AUTO_INCREMENT | PK | `Integer orderId` | |
| `user_uid` | `int` | NO | — | FK → `users.uid`, indexed | `Integer userUid` | From JWT. |
| `total_amount` | `decimal(10,2)` | NO | — | — | `BigDecimal totalAmount` | Recalculated server-side from `order_items`. |
| `status` | `enum('pending','processing','shipped','delivered','cancelled')` | YES | `'pending'` | — | `String status` + `OrderStatus` enum in DTO | Fulfilment status. Online-paid orders start at `processing`; COD starts at `pending`. |
| `shipping_address` | `text` | NO | — | — | `String shippingAddress` | Immutable formatted snapshot at order time. |
| `payment_method` | `enum('card','cod','wallet','bank_transfer')` | NO | — | — | `String paymentMethod` | V4 extends with `upi`, `netbanking`, `razorpay` so the stored method matches reality. |
| `order_date` | `timestamp` | YES | `CURRENT_TIMESTAMP` | — | `LocalDateTime orderDate` | Business order date. |
| `delivered_at` | `timestamp` | YES | NULL | — | `LocalDateTime deliveredAt` | Set when status → `delivered`. |
| `created_at` | `timestamp` | YES | `CURRENT_TIMESTAMP` | — | `LocalDateTime createdAt` | Audit. |
| `updated_at` | `timestamp` | YES | `CURRENT_TIMESTAMP ON UPDATE` | — | `LocalDateTime updatedAt` | Audit. |

**Proposed additive columns (V4)**

| Column | Type | Default | Purpose |
|---|---|---|---|
| `payment_status` | `enum('unpaid','paid','failed','refunded')` | `'unpaid'` | Fast order-list filtering without joining payments. COD stays `unpaid` until collected; online becomes `paid` only after server verification. |
| `tracking_number` | `varchar(80)` | NULL | Admin-entered courier tracking. |
| `carrier` | `varchar(60)` | NULL | Courier name. |
| `cancelled_at` | `timestamp` | NULL | Exact cancellation time. |
| `cancellation_reason` | `varchar(255)` | NULL | Customer/admin reason. |

**Business rules**
- An order is created **only** after (a) Razorpay signature verification + gateway status/amount check, or (b) an explicit COD selection. There is no order on a failed/cancelled payment.
- `total_amount` is never accepted from the client. It is the sum of `order_items.total_price`, which uses server-side product prices at checkout time.
- Allowed transitions: `pending → processing → shipped → delivered`; `pending|processing → cancelled`. `delivered`/`cancelled` are terminal. Admin-only transitions except customer cancellation.
- Cancellation restores stock atomically and records `cancelled_at`/reason. If the order was paid online, `payment_status` becomes `refunded` **only after** a successful Razorpay refund; otherwise it stays `paid` and is flagged for admin action.
- `shipping_address` is formatted as: full name, phone, line 1, line 2 (optional), city, state, PIN, country. The optional `addresses` table stores reusable structured addresses; the order still keeps its own immutable text snapshot.

---

## 8. `order_items`

Dump reference: lines 92–104. Current row count: **0**.

| Column | SQL type | Null | Default | Key | Java / JPA field | Notes |
|---|---|---|---|---|---|---|
| `item_id` | `int` | NO | AUTO_INCREMENT | PK | `Integer itemId` | |
| `order_id` | `int` | NO | — | FK → `orders.order_id` `ON DELETE CASCADE`, indexed | `Integer orderId` | |
| `product_pid` | `int` | NO | — | FK → `products.pid`, indexed | `Integer productPid` | Product hard-delete is blocked while ordered → use `is_active=0`. |
| `quantity` | `int` | NO | — | — | `Integer quantity` | |
| `price_per_unit` | `decimal(10,2)` | NO | — | — | `BigDecimal pricePerUnit` | **Price snapshot** at order time. |
| `total_price` | `decimal(10,2)` | NO | — | — | `BigDecimal totalPrice` | `quantity × price_per_unit`, computed server-side. |

**Rules**
- Price/name changes later do not alter historical orders. Display joins the current product name/image for convenience, with the snapshot price.
- Optional V7 `CHECK (quantity > 0)`.

---

## 9. `payment_transactions` — **NEW (proposed V3)**

Required for secure Razorpay integration, idempotency, and duplicate-payment prevention. No existing table is modified by creating it.

| Column | SQL type | Null | Default | Key | Java | Purpose |
|---|---|---|---|---|---|---|
| `txn_id` | `bigint` | NO | AUTO_INCREMENT | PK | `Long txnId` | Signed `bigint` is ample and maps cleanly to `Long`. |
| `user_uid` | `int` | NO | — | FK → `users.uid`, indexed | `Integer userUid` | |
| `order_id` | `int` | YES | NULL | FK → `orders.order_id` `ON DELETE SET NULL`, **UNIQUE** | `Integer orderId` | Set only after the order is created. Unique = one order per payment. Multiple NULLs allowed. |
| `provider` | `varchar(20)` | NO | `'razorpay'` | — | `String provider` | |
| `razorpay_order_id` | `varchar(64)` | NO | — | **UNIQUE** | `String razorpayOrderId` | Gateway order id. |
| `razorpay_payment_id` | `varchar(64)` | YES | NULL | **UNIQUE** | `String razorpayPaymentId` | Unique prevents replay/duplicate order creation. |
| `razorpay_signature` | `varchar(255)` | YES | NULL | — | `String razorpaySignature` | Stored for audit. |
| `amount` | `decimal(10,2)` | NO | — | — | `BigDecimal amount` | Server-computed, must equal gateway amount. |
| `currency` | `varchar(3)` | NO | `'INR'` | — | `String currency` | `varchar` avoids CHAR-vs-VARCHAR validation noise. |
| `status` | `enum('created','attempted','paid','failed','cancelled','refunded')` | NO | `'created'` | indexed | `String status` | Only the backend changes this. |
| `method` | `varchar(30)` | YES | NULL | — | `String method` | Actual gateway method: card/upi/netbanking/wallet. |
| `signature_verified` | `tinyint(1)` | NO | `0` | — | `Boolean signatureVerified` | Set only after HMAC verification. |
| `failure_code` | `varchar(60)` | YES | NULL | — | `String failureCode` | |
| `failure_reason` | `varchar(255)` | YES | NULL | — | `String failureReason` | |
| `checkout_snapshot` | `longtext` | YES | NULL | — | `String checkoutSnapshot` (JSON text) | Immutable server-side cart snapshot (product ids, qty, unit price, shipping address, user id) taken at prepare time. Prevents cart tampering between payment and order creation. |
| `verified_at` | `timestamp` | YES | NULL | — | `LocalDateTime verifiedAt` | |
| `created_at` / `updated_at` | `timestamp` | YES | managed | — | `LocalDateTime` | |

**Rules**
- Created at `POST /api/checkout/prepare` with a server-computed amount from the user's cart, after stock/price validation.
- `status='paid'` only after: HMAC SHA256 signature matches **and** Razorpay payment is fetched server-side with `status in (authorized, captured)`, `order_id` matches, `currency` matches, and `amount` matches the stored amount.
- Idempotent verification: if `razorpay_payment_id` already has an order, return that order; never create a second one.
- Failed payment → `failed`; no order row is created.
- Optional webhook endpoint verifies `X-Razorpay-Signature` with `RAZORPAY_WEBHOOK_SECRET` and reconciles late captures.

---

## 10. `addresses` — **NEW, optional (proposed V5)**

Reusable address book for checkout convenience. Not required by the existing schema; `orders.shipping_address` remains the authoritative snapshot.

| Column | SQL type | Null | Default | Java | Notes |
|---|---|---|---|---|---|
| `address_id` | `int` | NO | AUTO_INCREMENT | `Integer addressId` | PK |
| `user_uid` | `int` | NO | — | `Integer userUid` | FK → `users.uid` `ON DELETE CASCADE`, indexed |
| `label` | `varchar(30)` | NO | `'Home'` | `String label` | Home / Work / Other |
| `full_name` | `varchar(100)` | NO | — | `String fullName` | |
| `phone` | `varchar(20)` | NO | — | `String phone` | |
| `line1` | `varchar(150)` | NO | — | `String line1` | |
| `line2` | `varchar(150)` | YES | NULL | `String line2` | |
| `city` | `varchar(80)` | NO | — | `String city` | |
| `state` | `varchar(80)` | NO | — | `String state` | |
| `postal_code` | `varchar(12)` | NO | — | `String postalCode` | Indian PIN validation. |
| `country` | `varchar(60)` | NO | `'India'` | `String country` | |
| `is_default` | `tinyint(1)` | NO | `0` | `Boolean defaultAddress` | Service keeps at most one default per user. |
| `created_at` / `updated_at` | `timestamp` | YES | managed | `LocalDateTime` | |

---

## 11. `order_summary` — existing VIEW (read-only)

Definition (dump line 258):

```sql
SELECT o.order_id, u.name AS customer_name, o.total_amount, o.status, o.order_date,
       GROUP_CONCAT(CONCAT(p.name,' (',oi.quantity,')') SEPARATOR ',') AS items,
       COUNT(oi.item_id) AS item_count
FROM orders o
JOIN users u ON o.user_uid = u.uid
JOIN order_items oi ON o.order_id = oi.order_id
JOIN products p ON oi.product_pid = p.pid
GROUP BY o.order_id;
```

**Caveats**
- `JOIN` (not `LEFT JOIN`) → an order with zero items, or a deleted user/product, disappears from the view. Since orders are always created with items and products use soft delete, this is acceptable for the admin summary. Order details always come from `orders`/`order_items`.
- `item_count` is the number of line items, **not** the sum of quantities. The app distinguishes "line items" vs "units".
- `GROUP_CONCAT` is subject to `group_concat_max_len` (default 1024) and can truncate long orders. Use it for a preview only.

**Mapping approach**
- **Do not** create a writable JPA entity. Expose a Spring Data native-query projection (interface or record) called `OrderSummaryView`, used by the admin dashboard list only. It is marked read-only in the service layer.
- The customer order list/detail uses `orders` + `order_items` repositories.

---

## 12. API → database field mapping (summary)

| API response field | Source |
|---|---|
| `products[].id/name/description/categoryId/categoryName/price/stock/imageUrl/active` | `products` + `categories` |
| `products[].specs.*` | `product_specs` (null-safe) |
| `products[].gallery[]` | `[products.image_url] + product_images` ordered by `sort_order` (V8) |
| `products[].effectivePrice`, `discountPercent` | `price`, `compare_at_price` (V2) |
| `products[].purchasable` | `is_active = 1 AND price > 0 AND stock > 0` |
| `cart.items[].unitPrice/lineTotal` | live `products.price`; server-computed |
| `cart.subtotal/total` | `Σ(products.price × cart.quantity)` |
| `order.totalAmount` | `Σ(order_items.total_price)` |
| `order.paymentStatus` | `orders.payment_status` (V4), backed by `payment_transactions.status` |
| `order.tracking` | `tracking_number`, `carrier` (V4) |
| `admin.summary[]` | `order_summary` view |
| `user.role/active` | `users.role`, `users.is_active` |

---

## 13. Data-quality facts used by the implementation

| Metric | Value | Consequence |
|---|---|---|
| Products | 100 | Real catalogue, fetched dynamically. |
| Eyeglasses / Frames / Sunglasses | 37 / 34 / 29 | Category nav driven by counts. |
| Products with `description` | 0 | Detail page shows "Description coming soon"; admin can edit. |
| Products with `price = 0.00` | 100 | Checkout blocked; admin price/stock onboarding screen. |
| Products with `stock = 0` | 100 | "Out of stock" badges; no add-to-cart. |
| Products with `image_url` | 100 | All preserved; CORS-enabled ImageKit URLs. |
| Extra gallery images | 0 | Optional `product_images` table (V8); primary image stays `products.image_url`. |
| Transparent overlays available | 0 | Try-On derives overlays client-side unless admin adds `tryon_overlay_url`. |
| Users / carts / orders / order_items | 0 / 0 / 0 / 0 | Admin bootstrap needed; clean transactional baseline. |
| Empty legacy categories | 5 | Hidden from storefront; not deleted. |

---

## 14. Migration file map (draft, not executed)

| File | Changes | Necessity |
|---|---|---|
| `db/migrations/draft/V1__product_specs.sql` | New 1:1 `product_specs` table | **Required** for specs/filters + Try-On overlay metadata |
| `V2__product_merchandising.sql` | `products.is_featured`, `products.compare_at_price`, two indexes | **Required** for featured/offers sections |
| `V3__payment_transactions.sql` | New `payment_transactions` table | **Required** for Razorpay verification/idempotency |
| `V4__orders_extensions.sql` | `orders.payment_status`, tracking/cancellation columns, extra payment-method enum values, two indexes | **Required** for order tracking/payment state |
| `V5__addresses.sql` | New `addresses` table | Optional convenience |
| `V6__categories.sql` | `INSERT IGNORE` Contact Lenses / Computer Glasses / Other Eyewear | Recommended for required categories |
| `V7__hardening.sql` | Optional `users.token_version`, CHECK constraints, fulltext index | Optional hardening |
| `V8__product_images.sql` | New `product_images` gallery table (primary image untouched) | Optional: only if multiple images per product are wanted |
| `00_preflight_checks.sql` | Read-only verification queries | Run before migrations |

No script contains `DROP`, `TRUNCATE`, `DELETE`, a column rename, a data update, or an image URL change.
