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

Existing catalogue assignment: pids **1-37** → Sharma Opticals, **38-71** →
Lens Loft, **72-100** → Vision Point. Brands are round-robined over Titan,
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

`SchemaGuard` fails startup if any of these objects are missing, so migrations
and code always ship together. `backend/load-demo-db.ps1` applies them with
presence checks and is safe to re-run.

## Order model (target)

```
orders (parent, one payment)
  └── sub_orders (one per dealer: status, courier, AWB, ETA, commission)
        └── order_items (the lines that belong to that shop)
```

The parent status is derived from its sub-orders, not edited directly. Stock is
released per sub-order, so cancelling one shop's leg never frees another shop's
inventory. Commission is snapshotted on the sub-order at checkout.

### Status flow

`pending → confirmed → packed → shipped → out_for_delivery → delivered`

`pending/confirmed/packed → cancelled` is also allowed. Any other jump is
rejected with HTTP 409. Prepaid orders start at `confirmed`; COD orders start
at `pending` and wait for the dealer to accept them.

### Dealer API

| Method & path | Purpose |
|---|---|
| `GET /api/dealer/me` | Shop profile, approval status, commission and product count |
| `GET /api/dealer/orders?status=&page=&size=` | Only this shop's shipments |
| `GET /api/dealer/orders/{subOrderId}` | One shipment with items, address, prescription and timeline |
| `PATCH /api/dealer/orders/{subOrderId}/status` | Confirm / pack / ship / deliver / cancel |

The dealer id always comes from the authenticated account (`DealerContext`);
no endpoint accepts a `dealerId` from the client. Shipping requires a courier
and an AWB, defaults the ETA to +5 days, and stores a demo tracking link on the
sub-order. Every transition is appended to `shipment_events`.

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
| 3 | Dealer dashboard: inventory CRUD, try-on upload, fulfilment | Next |
| 4 | Storefront "Sold by", brand/city filters, split tracking UI | Planned |
| 5 | Super-admin approval queue, analytics, email outbox | Planned |

## Demo script (after phase 2)

1. Customer adds **EV-005** (Sharma Opticals) and **EV-084** (Vision Point).
2. Checkout with COD → one parent order, two dealer sub-orders.
3. Log in as `dealer1@eyvora.local` → only the Sharma leg is visible → Confirm
   → Pack → Ship with Delhivery + fake AWB + ETA.
4. Customer's My Orders shows Sharma shipped and Vision Point still confirming.
5. Super admin sees commission earned, the dealer queue and the email outbox.
