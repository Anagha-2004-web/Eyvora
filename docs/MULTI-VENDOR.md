# Multi-vendor marketplace (demo scope)

Eyvora is being converted from a single-seller store into a multi-vendor
eyewear marketplace. This document tracks the demo build: what exists, what is
deliberately simulated, and how to show it.

## Roles

| Role | Stored value | Notes |
|---|---|---|
| Customer | `customer` | Legacy `user` rows were migrated in place |
| Dealer / vendor | `dealer` | Local optical shop; sells through its own catalogue |
| Super admin | `super_admin` | Legacy `admin` rows were migrated in place |

Legacy names (`user`, `admin`, `seller`) are still accepted as aliases in
`Roles`, and a super admin is also granted `ROLE_ADMIN` so the existing
`/api/admin/**` controllers keep working unchanged.

## Demo shops

Seeded on first backend start by `DemoMarketplaceBootstrap` (only when the
`dealers` table is empty). Passwords are BCrypt-encoded in Java, never in SQL.

| Shop | City | Login | Password | Commission |
|---|---|---|---|---|
| Sharma Opticals | Bengaluru | `dealer1@eyvora.local` | `Dealer12345` | 12% |
| Lens Loft | Mumbai | `dealer2@eyvora.local` | `Dealer12345` | 15% |
| Vision Point | New Delhi | `dealer3@eyvora.local` | `Dealer12345` | 10% |

Existing catalogue assignment: pids **1-37** -> Sharma Opticals, **38-71** ->
Lens Loft, **72-100** -> Vision Point. Brands are round-robined over Titan,
Ray-Ban, Oakley, Fastrack, Vincent Chase and Unbranded. All 88 working try-on
cutouts are marked `approved`; the 12 frames without a clean cutout stay
`missing` and are simply not offered in try-on.

Disable the seed with `DEMO_SEED_MARKETPLACE=false`.

## Schema added so far

| Migration | What it adds |
|---|---|
| `V12__dealers_and_roles.sql` | Marketplace role enum + `dealers` table |
| `V13__brands.sql` | `brands` table and the six seed brands |
| `V14__products_marketplace.sql` | `products.dealer_id`, `brand_id`, `tryon_asset_url`, `tryon_status`, `row_version` |
| `V15__sub_orders.sql` | `orders.subtotal_amount` / `platform_fee`, `sub_orders` |
| `V16__order_items_sub_order.sql` | `order_items.sub_order_id`, `dealer_id`, name/brand/image snapshots |
| `V17__shipment_events.sql` | Per-sub-order status timeline |
| `V18__email_outbox.sql` | `email_notifications.subject` / `body_html` + sample preview rows |

`SchemaGuard` fails startup if any of these objects are missing, so migrations
and code always ship together. `backend/load-demo-db.ps1` applies them with
presence checks and is safe to re-run.

## Order model

```
orders (parent, one payment)
  +-- sub_orders (one per dealer: status, courier, AWB, ETA, commission)
        +-- order_items (the lines that belong to that shop)
```

The parent status is derived from its sub-orders, not edited directly. Stock is
released per sub-order, so cancelling one shop's leg never frees another shop's
inventory. Commission is snapshotted on the sub-order at checkout.

### Status flow

`pending -> confirmed -> packed -> shipped -> out_for_delivery -> delivered`

`pending/confirmed/packed -> cancelled` is also allowed. Any other jump is
rejected with HTTP 409. Prepaid orders start at `confirmed`; COD orders start
at `pending` and wait for the dealer to accept them.

## Dealer API

| Method & path | Purpose |
|---|---|
| `GET /api/dealer/me` | Shop profile, approval status and commission |
| `GET /api/dealer/stats` | Listing counts, shipment counts, delivered gross/net earnings |
| `GET /api/dealer/products?q=&active=&page=&size=` | This shop's inventory only |
| `GET /api/dealer/products/{pid}` | One owned listing (another shop's pid is a 404) |
| `POST /api/dealer/products` | Create a listing owned by the signed-in shop |
| `PUT /api/dealer/products/{pid}` | Edit a listing; `featured` is forced off |
| `PATCH /api/dealer/products/{pid}/status` | Show/hide a listing (soft hide) |
| `POST /api/dealer/products/{pid}/tryon` | Upload a transparent PNG try-on cut-out |
| `GET /api/dealer/orders?status=&page=&size=` | Only this shop's shipments |
| `GET /api/dealer/orders/{subOrderId}` | One shipment with items, address, prescription and timeline |
| `PATCH /api/dealer/orders/{subOrderId}/status` | Confirm / pack / ship / deliver / cancel |

The dealer id always comes from the authenticated account (`DealerContext`);
no endpoint accepts a `dealerId` from the client. Shipping requires a courier
and an AWB, defaults the ETA to +5 days, and stores a demo tracking link on the
sub-order. Every transition is appended to `shipment_events`.

Dealer-uploaded cut-outs are written under `UPLOAD_DIR` (default `uploads/`,
resolved from the process working directory) and served read-only at
`/uploads/**`. The public URL uses `UPLOAD_PUBLIC_BASE_URL` (default
`http://localhost:8080`). Uploads are marked `pending_review` until a super
admin approves them.

## Super-admin marketplace API

| Method & path | Purpose |
|---|---|
| `GET /api/admin/dealers?status=&q=&page=&size=` | Dealer queue; `q` matches shop, city or contact email |
| `PATCH /api/admin/dealers/{dealerId}/approval` | `{ "status": "approved" \| "rejected" \| "suspended" \| "pending", "reason": "..." }` |
| `GET /api/admin/emails?status=&type=&page=&size=` | Email outbox list (no bodies) |
| `GET /api/admin/emails/{notificationId}` | One stored email including the rendered HTML |

Rejecting or suspending a shop writes a reason, hides every listing owned by
that dealer from the storefront (`liveSeller` filter) and blocks the dealer's
fulfilment APIs until it is approved again. `GET /api/admin/dashboard` now also
returns dealer counts, marketplace GMV, commission earned, try-ons awaiting
review and the top five dealers.

## Storefront and customer experience

| Feature | Implementation |
|---|---|
| "Sold by" | `dealerName` / `dealerCity` are included in product summary and detail responses |
| Brand filter | `GET /api/products?brandId={id}` (brand list at `GET /api/brands`) |
| City filter | `GET /api/products?city=Mumbai`; the dropdown is built from `GET /api/dealers` |
| Shop directory | `GET /api/dealers` returns approved shops only (no GSTIN or phone) |
| Live seller only | Products from pending, rejected or suspended shops are hidden from lists, featured picks and public detail pages |
| Split tracking | `GET /api/orders/{id}` returns `subOrders[]` with per-shop status, courier, AWB, ETA, tracking URL, items and `events[]` |

The customer order page renders one shipment card per shop, so a mixed cart
shows Sharma Opticals and Vision Point progressing independently. Legacy orders
without sub-orders still fall back to the flat item table.

## Deliberately simulated (college demo)

- No real dealer onboarding/KYC/GST verification: shops are pre-approved.
- No payouts, Razorpay Route, or settlement ledger.
- No courier APIs: the dealer picks a courier, types a fake AWB and an ETA.
- No live tracking webhooks; a shipment timeline is stored locally.
- Emails are rendered and persisted for an Admin "Email Outbox" preview rather
  than depending on SMTP deliverability.

## Phase status

| Phase | Scope | Status |
|---|---|---|
| 1 | Schema V12-V17, roles, dealer model, demo seed, schema guard | **Done** |
| 2 | Sub-order entity, checkout splitting, dealer-scoped order API | **Done** |
| 3 | Dealer dashboard: inventory CRUD, try-on upload, fulfilment | **Done** |
| 4 | Storefront "Sold by", brand/city filters, split-shipment tracking | **Done** |
| 5 | Super-admin approval queue, analytics, email outbox | **Done** |

## Demo script

1. Customer adds **EV-005** (Sharma Opticals, Bengaluru) and **EV-084**
   (Vision Point, New Delhi). Checkout with COD -> one parent order, two
   dealer sub-orders.
2. Log in as `dealer1@eyvora.local` -> only the Sharma leg is visible ->
   Confirm -> Pack -> Ship with Delhivery + fake AWB + ETA.
3. Customer opens **My orders** -> two shipment cards: Sharma is shipped with
   tracking, Vision Point is still confirmed.
4. Storefront: filter by brand **Ray-Ban** and city **Mumbai** -> only Lens Loft
   listings; each card shows "Sold by Lens Loft".
5. Dealer adds a frame and uploads a try-on cut-out -> it appears in inventory
   as "In review" and becomes available to virtual try-on after approval.
6. Super admin opens **Dealers** -> approve/suspend a shop and watch its
   listings disappear from the storefront.
7. Super admin opens **Email outbox** -> preview the stored customer
   confirmation, dealer alert and shipment email, including the sample rows
   seeded by V18.
8. Super admin **Overview** -> marketplace GMV, commission earned, pending
   try-ons and the top-dealer table.
