# Eyvora Deployment Guide

This guide deploys the existing-database Eyvora app: **Vercel** (frontend), **Render** (backend), and the existing **MySQL** schema (Aiven MySQL or any managed MySQL).

> **Golden rule:** never execute `eyvora db.sql` against a live database. It contains `DROP TABLE IF EXISTS`. Apply only additive migrations from `db/migrations/draft/` after a backup.

---

## 1. Database preparation

1. Take a full backup (provider snapshot or `mysqldump`).
2. Run `db/migrations/draft/00_preflight_checks.sql` and review the output.
3. Apply, in order, **all** additive migrations `V1__product_specs.sql` … `V20__leads.sql` (see `db/migrations/README.md`). The backend validates every one of them at startup.
   - On a brand-new managed database (Aiven), import `db/aiven/01_schema.sql` instead — it is the fully migrated schema in one file. See **`docs/DEPLOY-RENDER-AIVEN.md`**.
4. Verify with the checks at the bottom of each file.
5. Note the host, port, database name (`eyvora`), username, and password. Enable TLS if the provider requires it.
   - For Aiven, the JDBC URL usually looks like:
     `jdbc:mysql://HOST:PORT/eyvora?sslMode=REQUIRED&serverTimezone=UTC`
   - For local MySQL:
     `jdbc:mysql://localhost:3306/eyvora?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC`

### Product data
The catalog from the original dump has `price=0.00`, `stock=0`, and `description=NULL`. The app intentionally does **not** invent values. After deployment, sign in as an admin and use **Admin → Products → Edit** to enter real prices, stock, descriptions, specs (for filtering + Try-On tuning), and gallery images.

---

## 2. Backend on Render (Docker)

The repository includes `render.yaml` and `backend/Dockerfile`.

### Option A — Render Blueprint
1. Push the repository to GitHub.
2. In Render: **New → Blueprint**, select the repo, apply `render.yaml`.
3. Fill the `sync: false` environment variables:
   - `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`
   - `CORS_ALLOWED_ORIGINS` (comma-separated, e.g. `https://your-app.vercel.app`)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (test keys; leave blank to disable online payments)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (first-admin bootstrap; only used when no admin exists)
4. Deploy. The service health check is `/actuator/health`.

### Option B — Manual Docker service
- **Environment:** Docker
- **Dockerfile path:** `backend/Dockerfile`
- **Context:** `backend`
- **Port:** `8080` (Render injects `PORT`; the app reads it)
- Add the same environment variables as above.

### Notes
- `SCHEMA_VALIDATE_ON_STARTUP=true` makes the app fail fast with a clear message if required migrations are missing.
- `JWT_SECRET` must be at least 32 bytes. Render can generate one.
- The container runs as a non-root user and uses `MaxRAMPercentage=75`.
- Swagger UI: `https://YOUR-SERVICE.onrender.com/swagger-ui.html`.

---

## 3. Frontend on Vercel

1. Import the repository in Vercel.
2. Set **Root Directory** to `frontend`.
3. Framework preset: **Vite** (build `npm run build`, output `dist`) — `frontend/vercel.json` already declares this plus SPA rewrites.
4. Add environment variable:
   - `VITE_API_BASE_URL=https://YOUR-SERVICE.onrender.com`
5. Deploy.
6. Copy the production URL into the backend `CORS_ALLOWED_ORIGINS`, then redeploy/restart the backend.
7. If you use preview deployments, add each preview origin to `CORS_ALLOWED_ORIGINS` (comma-separated) or point previews at the production API.

---

## 4. Razorpay (test mode)

Full step-by-step guide: **`docs/RAZORPAY-TEST-SETUP.md`** (free test account, test keys, test cards/UPI, smoke tests).

1. In the Razorpay dashboard, create **test** API keys.
2. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the backend.
3. The frontend obtains the key id from `POST /api/payments/razorpay/prepare` (no need to hardcode it).
4. Flow enforced by the backend:
   - Cart snapshot captured server-side at prepare time.
   - Signature verified server-side (`HMAC SHA256`).
   - Cart/amount revalidated at verification and at order creation.
   - Unique `razorpay_order_id`, `razorpay_payment_id`, and one payment per order.
   - Frontend "success" is never trusted.
5. If keys are absent, `/api/payments/config` reports `razorpayEnabled: false` and the UI disables online payment while COD remains available.

---

## 5. First admin

Set `ADMIN_EMAIL` + `ADMIN_PASSWORD` before the first startup **only if no admin exists**. The bootstrap:
- creates the admin with a BCrypt hash in `users.pwd`;
- never writes `users.cpwd`;
- does nothing if an admin already exists (or if the variables are blank).

Rotate the password after first login via **Profile → Change password**, then remove `ADMIN_PASSWORD` from the environment.

---

## 6. Post-deploy smoke test

1. `GET /actuator/health` returns `UP`.
2. `GET /api/products?size=5` returns catalog items.
3. Register a user, sign in, update profile.
4. Admin: set a product price + stock, add a gallery image.
5. User: add to cart → checkout → COD order appears in **Orders**.
6. With Razorpay test keys: checkout with online payment, complete a test payment, confirm the order is created only after backend verification.
7. **Try-On:** allow camera permission and confirm the overlay tracks face movement; also test photo upload.
8. Admin: update order status, confirm stock/cancellation behavior.
9. Confirm CORS: browser requests from the Vercel origin succeed without console errors.

---

## 7. Backup & rollback

- **Backups:** schedule automated MySQL backups at the provider before/after migrations.
- **Migrations are additive**, so schema rollback is usually unnecessary. If needed, drop only the newly added tables/columns after exporting their data — do **not** drop existing tables.
- **App rollback:** redeploy the previous backend/frontend build from GitHub/Render/Vercel history.
- **Payment data:** `payment_transactions` is the ledger; do not truncate it. It links to orders through `order_id`.
