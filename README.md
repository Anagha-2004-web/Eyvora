# Eyvora — Eyewear E-Commerce Platform

Full-stack eyewear e-commerce application inspired by Lenskart, built on the **existing `eyvora` MySQL database** (schema and records preserved). Includes catalog browsing, cart, checkout, Razorpay/COD payments, order management, admin dashboard, real-time **Virtual Try-On** (webcam/photo face tracking), and automatic **welcome + payment-receipt emails**.

## Project structure

- `backend/` — Spring Boot 3.5 (Java 21, Maven multi-module, modular monolith)
  - modules: `eyvora-common`, `notification-service`, `user-service`, `auth-service`, `product-service`, `cart-service`, `payment-service`, `order-service`, `eyvora-app`
- `frontend/` — React + Vite SPA
- `db/migrations/draft/` — **additive** SQL migrations (no destructive changes)
- `docs/` — Phase 1 database analysis, mapping, deployment, local setup, Razorpay test setup
- `eyvora db.sql` — original dump (reference only; **do not execute on the live DB**)

**New here? Start with [`docs/LOCAL-SETUP.md`](docs/LOCAL-SETUP.md)** — database → backend → frontend → admin → payments → Try-On → deployment, with commands.

## Live deployment

| | |
|---|---|
| Storefront | <https://eyvora-web.onrender.com> |
| API | <https://eyvora-api.onrender.com/actuator/health> |
| Database | Aiven MySQL 8.4 (`eyvora`) |
| Admin login | `admin@eyvora.local` |

Hosting is Render (API Docker service + static SPA) and Aiven (MySQL); the full runbook,
environment variables and troubleshooting live in
[`docs/DEPLOY-RENDER-AIVEN.md`](docs/DEPLOY-RENDER-AIVEN.md). The API runs on the free
plan, so it sleeps after ~15 minutes of inactivity (the first request then takes 30–60 s),
uploads are ephemeral, and outbound SMTP is blocked.

## Database (important)

- Uses the existing database: **`eyvora`**. No new database, no table duplication, no drops/recreates.
- **Never run `eyvora db.sql`** against a live database (it contains `DROP TABLE IF EXISTS`).
- All existing tables, columns, keys, product rows, and `products.image_url` values are preserved.
- Apply only **additive** migrations from `db/migrations/draft/` after backup and preflight checks.
  - Required for this backend: `V1__product_specs.sql`, `V2__product_merchandising.sql`, `V3__payment_transactions.sql`, `V4__orders_extensions.sql`, `V6__categories.sql`, `V8__product_images.sql`, `V9__prescriptions.sql`, `V10__email_notifications.sql`
  - Optional/proposed: `V5__addresses.sql`, `V7__hardening.sql`
- Passwords are stored as **BCrypt hashes in `users.pwd` only**. `users.cpwd` is never used/stored by the app.
- Current catalog reality: 100 products, all with `price=0.00`, `stock=0`, `description=NULL`. The app does **not** invent data; items show as not purchasable until set by an admin.

## Backend

### Prerequisites
- Java 21
- Maven 3.9+
- Access to the existing MySQL `eyvora` database with migrations applied

### Configuration
Copy `backend/.env.local.example` values into your environment (or export them). Key variables:

- `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` — existing MySQL `eyvora`
- `JWT_SECRET` — random secret (>= 32 bytes)
- `CORS_ALLOWED_ORIGINS` — frontend origin(s), e.g. `http://localhost:5173`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` — Razorpay **test** keys (optional; if blank, online payment returns 503 and COD remains available)
- `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `STORE_URL` — optional transactional email; blank `MAIL_HOST` disables it (see [`docs/EMAIL-NOTIFICATIONS.md`](docs/EMAIL-NOTIFICATIONS.md))
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` — optional first-admin bootstrap (only if no admin exists)

`spring.jpa.hibernate.ddl-auto` is `none`. On startup the app validates required schema objects and fails with guidance if migrations are missing.

### Build & run
```bash
cd backend
mvn -DskipTests package
java -jar eyvora-app/target/eyvora-app-1.0.0.jar
```
API base: `http://localhost:8080` (Swagger UI: `/swagger-ui.html`).

### API highlights
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- Catalog: `GET /api/categories`, `GET /api/products`, `GET /api/products/{pid}`, `GET /api/products/featured`
- Cart (auth): `/api/cart`, `/api/cart/items`
- Payments (auth): `POST /api/payments/razorpay/prepare`, `POST /api/payments/razorpay/verify`, `POST /api/payments/razorpay/failed`, `GET /api/payments/config`
- Orders (auth): `POST /api/orders` (COD or verified Razorpay), `GET /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/cancel`
- Profile (auth): `GET/PUT /api/users/me`, `PUT /api/users/me/password`
- Admin: `/api/admin/dashboard`, `/api/admin/orders` (+ `PATCH .../{id}/status`, `PATCH .../{id}/payment-status`), `/api/admin/products` (+ CRUD, `PATCH .../{id}/price-stock`, `PATCH .../{id}/status`, `POST/DELETE .../{id}/images`), `/api/admin/categories`, `/api/admin/users`
- Health: `GET /actuator/health`; OpenAPI: `/v3/api-docs`, `/swagger-ui.html`

Payment integrity: server-side cart snapshot + amount validation, HMAC signature verification, unique transaction/order linkage, idempotent checks. Frontend success is never trusted.

## Frontend

### Prerequisites
- Node.js 18+ and npm

### Configuration
```bash
cd frontend
cp .env.example .env
# set VITE_API_BASE_URL=http://localhost:8080
```

### Run
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build
```

### Pages
Home, Register, Login, Products, Product Details, Virtual Try-On, Cart, Checkout, Payment, Orders, Profile, Admin Dashboard.

### Virtual Try-On
Real-time face tracking via webcam or uploaded photo using **MediaPipe Face Landmarker** (`@mediapipe/tasks-vision`) with canvas overlay aligned to facial landmarks (not a static image). Users can select a product/frame and adjust fit. Requires camera permission for live mode and internet access to load the model/wasm assets on first use.

## Deployment notes

The repository ships the deployment assets used below:
- `frontend/vercel.json` (Vite preset, SPA rewrites, asset caching)
- `backend/Dockerfile` + `backend/.dockerignore` (multi-stage build, non-root JRE runtime)
- `render.yaml` (Render Blueprint for the Docker backend)
- `docs/DEPLOYMENT.md` (step-by-step database → backend → frontend → Razorpay → smoke test)

- **Frontend (Vercel):** root directory `frontend`; set `VITE_API_BASE_URL` to the deployed backend URL. Build `npm run build`, output `dist`.
- **Backend (Render):** deploy via `render.yaml` or the Docker service using `backend/Dockerfile`; set env vars (`DB_*`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, Razorpay keys as needed). Health check `/actuator/health`.
- **Database (Aiven MySQL / existing):** point to the existing `eyvora` schema. Apply additive migrations manually after backup (`db/migrations/draft/` + preflight). Do not run destructive scripts.
- **CORS:** include the deployed Vercel origin in `CORS_ALLOWED_ORIGINS`.
- **Admin onboarding:** use `ADMIN_EMAIL`/`ADMIN_PASSWORD` for the first admin only, then rotate the password and remove the variable.

## Security & data integrity
- BCrypt (cost 12) for passwords; JWT auth; role-based admin endpoints.
- Server-side validation, cart/price/stock verification, and payment verification.
- No destructive DB operations; no invented product/pricing data.

## Known constraints
- Without DB credentials in this workspace, migrations/runtime DB connection were not executed here.
- Without Razorpay test keys, online payments are disabled (COD available) — by design.
- Product onboarding (prices, stock, descriptions, specs, featured flags) is done via admin APIs/UI once data is provided.
