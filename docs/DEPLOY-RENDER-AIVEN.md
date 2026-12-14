# Eyvora — Deploy to Render (backend + frontend) and Aiven (MySQL)

Target layout:

| Piece | Host | URL |
|---|---|---|
| Backend API (Spring Boot) | Render Docker web service | `https://eyvora-api.onrender.com` |
| Frontend (Vite) | Render static site | `https://eyvora-web.onrender.com` |
| MySQL 8.4 | Aiven | `<host>:<port>` |

**Status: deployed and verified (2026-12-14).**

| | |
|---|---|
| Store | <https://eyvora-web.onrender.com> |
| API | <https://eyvora-api.onrender.com> |
| Health | <https://eyvora-api.onrender.com/actuator/health> |
| Render project | `prj-dcfpqkmtlv9c73edi2eg` (services `srv-dcfq526tlv9c73eehi50`, `srv-dcfq55nb9u1s73cjg7ng`) |
| Aiven | `mysql-17679128-anaghank1204-44d0.d.aivencloud.com:28728`, database `eyvora` |
| Admin | `admin@eyvora.local` (password set at deploy time; change it after first login) |

> **JVM memory lesson:** this app needs ~99 MB of metaspace after startup. The free Render
> instance has 512 MB, so `-XX:MaxMetaspaceSize=96m` makes every DB request fail with
> `java.lang.OutOfMemoryError: Metaspace` while `/actuator/health` still returns `UP`.
> The working flags (in `backend/Dockerfile` and `render.yaml`) are
> `-Xmx280m -Xms128m -XX:MetaspaceSize=128m -XX:MaxMetaspaceSize=192m -XX:+UseSerialGC -XX:MaxDirectMemorySize=32m`.
> If you shrink the heap further, watch the Render logs for `OutOfMemoryError`.

The steps below are kept as the from-scratch runbook.

Files already prepared for this:

- `render.yaml` — blueprint for both Render services
- `backend/Dockerfile` — multi-stage build, non-root, 512 MB-safe JVM flags
- `db/aiven/01_schema.sql` — clean schema for a fresh Aiven database (no `DROP`, no `DEFINER`)

---

## 1. Create the Aiven MySQL service

1. Sign in at <https://console.aiven.io> → **Create service** → **MySQL**.
2. Pick the **free plan** if your project has it, otherwise **Hobbyist**.
3. Choose the region closest to your Render region (e.g. `aws-ap-south-1` for India, `oregon` for US).
4. Wait for the service state to become **Running**.
5. Copy from the **Overview → Connection information** panel:
   - Host, Port (usually `1xxxx`), User `avnadmin`, Password
   - Database name (Aiven creates `defaultdb`)
6. Create the app database. Easiest way: use the `mysql` client from your PC:

```powershell
$mysql = "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"
$env:MYSQL_PWD = "PASTE_AVNADMIN_PASSWORD"
& $mysql --host HOST --port PORT --user avnadmin --ssl-mode=REQUIRED -e "CREATE DATABASE IF NOT EXISTS eyvora CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
$env:MYSQL_PWD = ""
```

---

## 2. Import the schema into Aiven

The app requires every additive migration to be present at startup (`SCHEMA_VALIDATE_ON_STARTUP=true`) and fails fast otherwise. `db/aiven/01_schema.sql` already contains the fully migrated schema, so one import is enough.

```powershell
$mysql = "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"
$env:MYSQL_PWD = "PASTE_AVNADMIN_PASSWORD"
Get-Content -Raw "C:\Users\anagh\OneDrive\Desktop\project\project\db\aiven\01_schema.sql" |
  & $mysql --host HOST --port PORT --user avnadmin --ssl-mode=REQUIRED --default-character-set=utf8mb4 eyvora
$env:MYSQL_PWD = ""
```

If your client rejects `--ssl-mode`, use Aiven's CA certificate instead:

```powershell
& $mysql --host HOST --port PORT --user avnadmin --ssl-ca ca.pem --ssl-mode=VERIFY_CA eyvora
```

Verify (must print the same counts locally and on Aiven):

```powershell
$env:MYSQL_PWD = "PASTE_AVNADMIN_PASSWORD"
& $mysql --host HOST --port PORT --user avnadmin --ssl-mode=REQUIRED eyvora -e @"
SELECT COUNT(*) AS tables FROM information_schema.TABLES WHERE TABLE_SCHEMA='eyvora' AND TABLE_TYPE='BASE TABLE';
SELECT COUNT(*) AS categories FROM categories;
SELECT COUNT(*) AS brands FROM brands;
SHOW CREATE VIEW order_summary\G
"@
$env:MYSQL_PWD = ""
```

Expected: **18 tables**, 11 categories, **100 catalogue products** (carry real image URLs but `price=0`), 6 brands, view exists with `SQL SECURITY INVOKER`.

> The catalogue ships with `price=0.00` and `stock=0`, exactly like the original import. After the first deploy, sign in as admin and set real prices, or run `db/set-demo-prices.sql` once (it only fills rows where both price and stock are still 0).

> Do **not** import `eyvora db.sql`. It contains `DROP TABLE` and a `DEFINER=root@localhost` view that Aiven rejects.

---

## 3. Push the repo to GitHub

Render deploys from a Git repository.

```powershell
cd C:\Users\anagh\OneDrive\Desktop\project\project
git add -A
git commit -m "chore: prepare Render + Aiven deployment"
```

Create an empty repository on GitHub (no README), then:

```powershell
git remote add origin https://github.com/YOUR_USER/eyvora.git
git branch -M main
git push -u origin main
```

Secrets are safe: `.gitignore` excludes `.env`, `.env.*`, `*.pem`, dumps and uploads.

---

## 4. Deploy on Render

1. <https://dashboard.render.com> → **New** → **Blueprint**.
2. Connect GitHub and pick the repo → Render reads `render.yaml`.
3. It creates two services: **eyvora-api** (Docker) and **eyvora-web** (static).
4. Fill the `sync: false` variables for **eyvora-api**:

| Variable | Value |
|---|---|
| `DB_URL` | `jdbc:mysql://HOST:PORT/eyvora?sslMode=REQUIRED&serverTimezone=UTC` |
| `DB_USERNAME` | `avnadmin` |
| `DB_PASSWORD` | Aiven password |
| `CORS_ALLOWED_ORIGINS` | `https://eyvora-web.onrender.com` |
| `ADMIN_EMAIL` | `admin@yourdomain.com` |
| `ADMIN_PASSWORD` | a strong password (remove after first login) |
| `RAZORPAY_KEY_ID` / `_SECRET` | test keys, or leave blank |
| `UPLOAD_PUBLIC_BASE_URL` | `https://eyvora-api.onrender.com` |
| `STORE_URL` | `https://eyvora-web.onrender.com` |

Leave `MAIL_*` blank — Render free instances block outbound SMTP.

5. Deploy the API. Watch the log for:

```
Tomcat started on port 10000
Database schema validation passed.
Bootstrapped initial admin account ...
Demo marketplace seeded: 3 shops ...
```

6. Then set **eyvora-web** → `VITE_API_BASE_URL` = `https://eyvora-api.onrender.com` and `VITE_RAZORPAY_KEY_ID` = your public test key, and deploy.

If the service names are taken, Render appends a suffix; update `CORS_ALLOWED_ORIGINS`, `UPLOAD_PUBLIC_BASE_URL`, `STORE_URL` and `VITE_API_BASE_URL` to the real URLs.

---

## 5. Smoke test

```powershell
curl.exe https://eyvora-api.onrender.com/actuator/health
curl.exe "https://eyvora-api.onrender.com/api/products?size=5"
curl.exe https://eyvora-api.onrender.com/api/categories
```

Then in the browser at `https://eyvora-web.onrender.com`:

1. Admin login with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
2. Add a product price/stock, upload a gallery image.
3. Register a user → add to cart → COD checkout.
4. Confirm no CORS errors in DevTools.

---

## Free-tier limits you will hit

- **Cold starts:** free services sleep after ~15 min idle; the first request takes ~30–60 s.
- **512 MB RAM / 0.1 CPU:** the container is limited to `-Xmx300m`; heavy admin screens can be slow. Upgrade to Starter if startup fails with `OutOfMemoryError`.
- **Ephemeral disk:** uploaded images live in `/app/uploads` and are **lost on every deploy/restart**. Add a Render disk (paid) or move uploads to S3/Cloudinary for real use.
- **No outbound SMTP:** welcome/receipt emails will not send while `MAIL_ENABLED=false`.
- **Aiven free plan:** limited connections/storage; tune the Hikari pool if you hit `Too many connections`.

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Deploy fails: `Schema validation failed ... missing ...` | The Aiven import did not complete. Re-run `db/aiven/01_schema.sql` against the `eyvora` database. |
| `Access denied for user 'avnadmin'` | Wrong password, or `DB_URL` points at `defaultdb` instead of `eyvora`. |
| `Communications link failure` / SSL error | Aiven requires TLS: keep `sslMode=REQUIRED` in `DB_URL` and do not add `useSSL=false`. |
| Backend healthy but frontend shows CORS errors | `CORS_ALLOWED_ORIGINS` must exactly match the frontend origin (scheme + host, no trailing slash). |
| Frontend calls `localhost:8080` | `VITE_API_BASE_URL` was not set **at build time**; set it and redeploy the static site. |
| Health check times out | Free CPU is slow on first boot; Render retries. Check logs for OOM and raise the instance type if needed. |
| Images break after redeploy | Ephemeral uploads — attach a persistent disk or external storage. |
