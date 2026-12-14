# EYVORA — Database Migrations (DRAFT)

These scripts are **additive drafts** for the existing `eyvora` database. They have **not** been executed. Nothing here drops, truncates, deletes, renames, or rewrites existing data.

Read `docs/PHASE-1-DATABASE-ANALYSIS.md` and `docs/DATABASE-MAPPING.md` before running anything.

---

## 1. Why these files exist

The existing schema already supports users, categories, products, cart, orders, order items, and an order summary view. It is missing only what the brief explicitly requires:

- payment transaction storage and duplicate-payment prevention,
- product specifications/filters and Virtual Try-On overlay metadata,
- featured/offer fields,
- order payment/tracking/cancellation metadata,
- the three required categories that are not in the database yet,
- optional address book and hardening.

No table is recreated. The original `eyvora db.sql` is a **full dump with `DROP TABLE IF EXISTS`** and must **not** be run against the live database.

---

## 2. Run order

| Step | File | Required? |
|---|---|---|
| 0 | `00_preflight_checks.sql` | Yes — read-only |
| 1 | `V1__product_specs.sql` | Yes |
| 2 | `V2__product_merchandising.sql` | Yes |
| 3 | `V3__payment_transactions.sql` | Yes |
| 4 | `V4__orders_extensions.sql` | Yes |
| 5 | `V5__addresses.sql` | Optional |
| 6 | `V6__categories.sql` | Recommended |
| 7 | `V7__hardening.sql` | Optional |
| 8 | `V8__product_images.sql` | Yes - required by the gallery/admin editor |
| 9 | `V9__prescriptions.sql` | Yes - saved lens powers + order snapshot |
| 10 | `V10__email_notifications.sql` | Yes - email audit + duplicate prevention |
| 11 | `V11__frame_size_selection.sql` | Yes - per-item frame size |
| 12 | `V12__dealers_and_roles.sql` | Yes - marketplace roles + `dealers` table |
| 13 | `V13__brands.sql` | Yes - brand catalogue + seed brands |
| 14 | `V14__products_marketplace.sql` | Yes - dealer/brand/try-on columns + optimistic lock |
| 15 | `V15__sub_orders.sql` | Yes - per-dealer split orders |
| 16 | `V16__order_items_sub_order.sql` | Yes - item → sub-order link + snapshots |
| 17 | `V17__shipment_events.sql` | Yes - shipment timeline |
| 18 | `V18__email_outbox.sql` | Yes - rendered email outbox + preview rows |
| 19 | `V19__support_contacts.sql` | Yes - Contact Us messages |
| 20 | `V20__leads.sql` | Yes - multi-step WhatsApp leads |

`V5` and `V8` may be run before or after the others; `V6`, `V7`, `V9` and `V10` are independent. Run V1-V4 in order. `V8` never changes the primary `products.image_url`; it is required by the current backend's admin gallery and schema guard. `V9` only adds the `user_prescriptions` table and one nullable column on `orders`. `V10` only adds the `email_notifications` table. `V18` only adds the `email_outbox`, `V19` only adds `support_contacts`, and `V20` only adds `leads`.

**Marketplace migrations (V12-V17)** are additive and must be applied in order. V12 also rewrites existing role values in place (`user` → `customer`, `admin` → `super_admin`); the legacy values stay in the enum so old rows and sessions keep working. The demo shops themselves are not SQL seed data: `DemoMarketplaceBootstrap` creates them with BCrypt passwords on first backend start (gated by `DEMO_SEED_MARKETPLACE`, default `true`).

---

## 3. Before you run

### 3.1 Backup (PowerShell-safe)
```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqldump.exe' `
  -u root -p `
  --single-transaction --routines --triggers --events `
  --result-file="C:\Users\HP\Desktop\project\eyvora_pre_migration_2026-11-18.sql" `
  eyvora
```
Use `--result-file` rather than `>` so PowerShell does not write UTF-16.

### 3.2 Confirm baseline
Open MySQL Workbench or the `mysql` client and run `00_preflight_checks.sql`. Expected:
- 100 products, 0 users, 0 cart rows, 0 orders, 0 order items
- 8 categories; 37 / 34 / 29 products in categories 6 / 7 / 8
- all 100 prices `0.00`, all 100 stock `0` in the untouched import
- `product_specs`, `payment_transactions`, `addresses` do not exist
- `products.is_featured`, `orders.payment_status` do not exist

### 3.3 Permissions
The runtime application user should have only `SELECT, INSERT, UPDATE, DELETE`.
Migrations require `CREATE, ALTER, INDEX, REFERENCES` (use root or a temporary grant).

```sql
CREATE USER IF NOT EXISTS 'eyvora_app'@'localhost' IDENTIFIED BY 'CHOOSE_A_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON eyvora.* TO 'eyvora_app'@'localhost';
FLUSH PRIVILEGES;
```

---

## 4. How to run

### MySQL CLI (one file at a time)
```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' `
  -u root -p --protocol=TCP -h 127.0.0.1 -P 3306 eyvora `
  --execute="source C:/Users/HP/Desktop/project/db/migrations/draft/V1__product_specs.sql"
```
On Windows, forward slashes in `source` avoid path escaping. If `source` is unavailable, pipe the file instead:
```powershell
Get-Content -Raw '.\db\migrations\draft\V1__product_specs.sql' |
  & 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' -u root -p eyvora
```
For UTF-8 safety, prefer MySQL Workbench's "Run SQL Script" or `--default-character-set=utf8mb4`.

### MySQL Workbench
1. Connect to `eyvora`.
2. Open a script file.
3. Run it.
4. Run the post-migration verification queries printed at the bottom of the script.

---

## 5. After each migration

Run the verification block at the bottom of the script, plus:

```sql
SHOW CREATE TABLE product_specs;
SHOW CREATE TABLE payment_transactions;
SHOW CREATE TABLE orders;
SHOW CREATE TABLE products;

SELECT COUNT(*) AS products FROM products;          -- must remain 100
SELECT COUNT(*) AS users FROM users;                -- must remain 0 until registration
SELECT COUNT(*) AS specs FROM product_specs;        -- 0 (no invented data)
SELECT COUNT(*) AS payments FROM payment_transactions; -- 0
SELECT MIN(price), MAX(price), MIN(stock), MAX(stock) FROM products; -- must remain 0
```

---

## 6. Application startup rules

- `spring.jpa.hibernate.ddl-auto=none` (never `create`, `create-drop`, or `update`). A read-only startup schema guard verifies the required tables/columns. `validate` is avoided because the existing MySQL `ENUM`/`TEXT` columns do not match Hibernate's default DDL expectations.
- Migrations are **not** auto-run by the application.
- The admin account is bootstrapped at runtime from `ADMIN_EMAIL` / `ADMIN_PASSWORD` only when no admin exists. No BCrypt hash or plaintext password is committed to SQL.
- `users.cpwd` is never written.
- Product prices/stock/descriptions are never seeded by migrations. A separate, explicitly opt-in demo script (`db/set-demo-prices.sql`, run via `db\run-demo-prices.cmd`) fills dummy prices/stock only where both are still 0; replace those values from the Admin dashboard with real data.

---

## 7. Rollback policy

There are no rollback scripts, by design. If an approved additive change must be reverted:

- a new table can be dropped, but only after exporting its data and with explicit approval;
- a new column can be dropped, but only after confirming no application code depends on it;
- the original tables must never be dropped or recreated.

Because all changes are additive, the application can continue running on the old schema only if the corresponding features are disabled. Coordinate with the developer before reverting.

---

## 8. Aiven / production notes

- Use `sslMode=REQUIRED` (or `VERIFY_IDENTITY` with the Aiven CA certificate) in the JDBC URL.
- Create a dedicated application user; do not use the Aiven admin account at runtime.
- The existing `order_summary` view has `DEFINER=root@localhost`. If the Aiven import rejects the definer, recreate the view with `SQL SECURITY INVOKER` or the Aiven admin user. Do this only in the Aiven environment; do not alter the local view.
- Keep `group_concat_max_len` in mind if order summaries grow beyond 1024 bytes.
- Enable automated backups before running migrations.
