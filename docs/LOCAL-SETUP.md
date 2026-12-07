# Eyvora — Local Setup, Step by Step

This is the hands-on guide for running Eyvora on this Windows machine, testing every feature, and then deploying.

> **Never run `eyvora db.sql`** against a live database — it contains `DROP TABLE IF EXISTS`. Use only the additive migrations.

---

## 0. What you need (already installed here)

| Tool | Where |
|---|---|
| Java 21 | `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot` |
| Maven 3.9.16 | `.tools\apache-maven-3.9.16` |
| Node 24 | `D:\node js` |
| MySQL 8.4 | `C:\Program Files\MySQL\MySQL Server 8.4` |
| Project | `C:\Users\HP\Desktop\project` |

Open **Windows PowerShell** and go to the project:

```powershell
cd C:\Users\HP\Desktop\project
```

> Using **cmd.exe**? The `.cmd` wrappers work there too (`db\run-migrations.cmd`, `backend\run-local.cmd`). PowerShell-only commands like `Copy-Item`, `Invoke-RestMethod`, and `Get-ChildItem` won't work in cmd — type `powershell` first for those.

### 1.0 If the MySQL84 service refuses to start

`Start-Service MySQL84` and `sc start MySQL84` need Administrator rights — the service runs as `NT AUTHORITY\NetworkService`, so its data directory is not writable by your account. Eyvora ships an equivalent **per-user MySQL instance** that uses the same binaries, port (3306) and credentials, so nothing else changes:

```powershell
powershell -ExecutionPolicy Bypass -File backend\run-mysql-local.ps1 -Init   # once: empty instance
powershell -ExecutionPolicy Bypass -File backend\load-demo-db.ps1            # once: 100-product catalogue
```

After that, `backend\run-local.ps1` starts MySQL automatically whenever nothing is listening on port 3306.

- Data directory: `%LOCALAPPDATA%\Eyvora\mysql-local\data`
- Log: `%LOCALAPPDATA%\Eyvora\mysql-local\mysqld.log`
- `-Status` shows whether it is running; `-Stop` shuts it down; `-Port` picks another port.

---

## 1. Database: backup + migrations

### 1.1 Run the migration script

```powershell
db\run-migrations.cmd
```

(Equivalent from PowerShell: `powershell -ExecutionPolicy Bypass -File db\run-migrations.ps1`.)

It will:

1. Ask for the **MySQL root password** (input is hidden).
2. Write `eyvora_pre_migration_<timestamp>.sql` to the project root.
3. Run the read-only preflight checks.
4. Apply `V1 → V2 → V3 → V4 → V6 → V8 → V9`, skipping any already applied.
5. Stop on the first error.

### 1.2 Expected result

- `Backup complete.`
- Preflight counts showing 100 products, 0 users/orders.
- `Applying V1__product_specs.sql ...` through `V9__prescriptions.sql`.
- `All required migrations are applied.`

### 1.3 Verify

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' -u root -p -e "USE eyvora; SHOW TABLES; SELECT COUNT(*) AS products FROM products; SELECT COUNT(*) AS users FROM users;"
```

Expected: the new tables `product_specs`, `payment_transactions`, `product_images` and `user_prescriptions` exist; `products = 100`; `users = 0`.

### If it fails

| Message | Fix |
|---|---|
| `Access denied` | Wrong root password. Try again. |
| `Unknown database 'eyvora'` | The database is missing — tell me before doing anything else. |
| `Can't connect to MySQL server` | Start the service: `Get-Service MySQL*` then `Start-Service <name>`. |
| `mysqldump.exe not found` | MySQL is installed elsewhere; tell me the path. |
| Don't know the root password | Use `db\reset-root-password.cmd` (below). Never delete data. |

### 1.4 If the root password is lost

`db\reset-root-password.cmd` resets **only** the root password. Tables, rows, the `eyvora` database and the data directory are untouched.

1. Right-click `db\reset-root-password.cmd` → **Run as administrator** (elevation is required to stop/start the Windows service).
2. It stops `MySQL84`, starts `mysqld` once with an `--init-file` that runs:
   `CREATE USER IF NOT EXISTS` / `ALTER USER ... IDENTIFIED BY` / `ACCOUNT UNLOCK` / `GRANT ALL ... WITH GRANT OPTION` / `FLUSH PRIVILEGES`.
3. It waits until login with the new password succeeds, shuts the temporary instance down cleanly, restarts the service, and prints the result.
4. On success the new password is **`EyvoraRoot2026#Str0ng`** (printed at the end).
5. Put it in `backend\.env.local` as `DB_PASSWORD=` and rerun `db\run-migrations.cmd`.

If it fails, it prints the tail of `%TEMP%\eyvora_root_reset.log` and restarts the service.

### 1.5 Demo prices and stock (optional)

The imported catalog has **price 0 / stock 0**, so nothing can be bought. To make the app demonstrable, apply the bundled dummy values:

```powershell
db\run-demo-prices.cmd
```

- Only updates rows where **both** price and stock are still 0.
- Eyeglasses ₹1,299–2,099, Frames ₹1,799–2,799, Sunglasses ₹1,499–2,699; stock 18–60.
- Never touches names, images, descriptions, categories or keys.
- Replace the values from **Admin → Products → Edit** when real data is available. The SQL is `db/set-demo-prices.sql`.

---

## 2. Backend configuration

Spring Boot does **not** read `.env.local` by itself, so the runner script loads it for you.

### 2.1 Create the file

```powershell
Copy-Item backend\.env.local.example backend\.env.local
notepad backend\.env.local
```

### 2.2 Fill these values

```dotenv
DB_URL=jdbc:mysql://localhost:3306/eyvora?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
DB_USERNAME=root
DB_PASSWORD=<your MySQL root password>

JWT_SECRET=<48+ random characters>
JWT_EXPIRY_MINUTES=120
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174

# Leave blank until you create the Razorpay test account
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_CURRENCY=INR

# First admin — only used when no admin exists
ADMIN_EMAIL=admin@eyvora.local
ADMIN_PASSWORD=<at least 8 chars, letters + numbers>
ADMIN_NAME=Eyvora Admin
ADMIN_PHONE=

SCHEMA_VALIDATE_ON_STARTUP=true
```

Generate a JWT secret (PowerShell):

```powershell
$b = New-Object byte[] 48
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
[Convert]::ToBase64String($b)
```

Paste the output as `JWT_SECRET`.

> The admin bootstrap **promotes an existing account** with that email but keeps its existing password. Use an email that is not registered yet, or register it first and use that password.

> **CORS:** `CORS_ALLOWED_ORIGINS` must contain the exact origin in the browser address bar, including the port. The default allows Vite on `5173` and, if that port is already taken, `5174`. If Vite prints a different port, either add that origin here or stop the duplicate dev server. Never point this at a different hostname than the one you opened, and in production set it to the deployed frontend URL.

### 2.3 Check the resolved config

```powershell
backend\run-local.cmd -Check
```

You should see your DB URL, username, `DB_PASSWORD = ***`, `JWT_SECRET = *** set ***`, admin email, and `JAR ... exists: True`.

---

## 3. Start the backend

In **PowerShell window 1**:

```powershell
backend\run-local.cmd
```

Wait for:

```
Started EyvoraApplication in ... seconds
```

> After changing backend code, rebuild first: `backend\run-local.cmd -Build`.

Keep this window open. Verify in **PowerShell window 2**:

```powershell
Invoke-RestMethod http://localhost:8080/actuator/health
Invoke-RestMethod 'http://localhost:8080/api/products?size=3' | ConvertTo-Json -Depth 3
```

- Health should report `status = UP`.
- Products should return the catalog (`totalElements = 100`; demo prices/stock applied via `db\run-demo-prices.cmd`).

### Common startup failures

| Message | Meaning |
|---|---|
| `Schema validation failed` / missing table | Migrations not applied; go back to step 1. |
| `Communications link failure` | MySQL not running or wrong port. |
| `Access denied for user` | Wrong `DB_USERNAME`/`DB_PASSWORD`. |
| `Port 8080 was already in use` | Another process: `Get-NetTCPConnection -LocalPort 8080` then stop it. |

Swagger UI: <http://localhost:8080/swagger-ui.html>

---

## 4. Start the frontend

In **PowerShell window 3**:

```powershell
cd C:\Users\HP\Desktop\project\frontend
& 'D:\node js\npm.cmd' install
& 'D:\node js\npm.cmd' run dev
```

Open <http://localhost:5173>.

The frontend defaults to `http://localhost:8080`; no `.env` is required locally. If you changed the backend port, create `frontend/.env` with:

```dotenv
VITE_API_BASE_URL=http://localhost:8080
```

and restart `npm run dev`.

---

## 5. Log in as admin and make the catalog sellable

1. Open <http://localhost:5173/login>.
2. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env.local`.
3. Open **Admin dashboard → Products**.
4. Click **Edit** on a product and set:
   - **Price** (> 0) and **Stock** (> 0).
   - **Description**.
   - **Category** (the eyewear categories exist; legacy categories with no products are hidden from the storefront).
   - **Specs**: frame shape/material/color, lens type, gender, size, measurements.
   - **Try-On overlay URL** (optional transparent PNG) + scale/offset.
   - **Active** (visible) and optionally **Featured** (home page).
5. Save, then add **gallery images** by URL in the same dialog.

Demo prices/stock can be applied with `db\run-demo-prices.cmd` (see §1.5). Products still at price 0 or stock 0 stay visible but are marked **not purchasable**.

> Admin product images: the primary image is `products.image_url`; extra gallery images go to `product_images`. Nothing existing is overwritten or deleted.

---

## 6. Test the storefront (COD)

1. **Log out**, then **Register** a normal user (password: 8–72 chars, letter + number).
2. Browse **Products**, filter by category, open a product.
3. **Add to cart** → go to **Cart** → **Checkout**.
4. Enter the shipping address, choose a lens-power option, and choose **Cash on Delivery**, then place the order.
   - **No prescription (plano)** for clear lenses.
   - **Use my saved power** when a prescription exists in the profile.
   - **Enter a new power** to type sphere/cylinder/axis/add/PD; leave “Save this power to my profile” checked to reuse it later.
5. Check **Orders** — the order appears with payment status `unpaid`, and the order detail shows the exact prescription snapshot that was used.
6. Open **Profile → Lens prescription (power)** to add, edit, delete, or set a default saved power.
7. Log back in as admin → **Admin → Orders**:
   - Update order status (`processing → shipped → delivered`).
   - Payment status stays `unpaid` for COD.
8. As the user, **cancel** a pending order — stock is released.

---

## 7. Razorpay test payments

Full details: `docs/RAZORPAY-TEST-SETUP.md`.

1. Sign up at <https://razorpay.com/> (free; test mode available immediately, no KYC/website needed).
2. Dashboard → **Test mode** → **Account & Settings → API Keys → Generate Key**.
3. Copy the `key_id` and `key_secret`.
4. Put them in `backend/.env.local`:
   ```dotenv
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
5. Stop the backend (`Ctrl+C`) and restart:
   ```powershell
   backend\run-local.cmd
   ```
6. Verify (the endpoint requires a logged-in user, so pass a token):
   ```powershell
   $body = '{"identifier":"admin@eyvora.local","password":"Admin12345"}'
   $t = (Invoke-RestMethod 'http://localhost:8080/api/auth/login' -Method Post -ContentType 'application/json' -Body $body).token
   Invoke-RestMethod 'http://localhost:8080/api/payments/config' -Headers @{ Authorization = "Bearer $t" }
   ```
   `razorpayEnabled` must be `true` (`codEnabled` stays `true`).
7. User checkout → choose **Online payment** → pay with:
   - Card `4100 2800 0000 1007`, any future expiry, any CVV, OTP 4–10 digits.
   - UPI `success@razorpay`.
8. The order is created **only after** the backend verifies the signature. Failed payments (`failure@razorpay`, decline card) do not create orders.
9. Refunds are manual: cancel the order, refund in the Razorpay dashboard, then an admin marks payment status `refunded` in **Admin → Orders**.

Test-mode money is simulated; live mode later requires KYC + website verification and separate live keys.

---

## 8. Email notifications (optional)

Eyvora can email a welcome message on registration and a receipt after a verified online payment. Full details: `docs/EMAIL-NOTIFICATIONS.md`.

1. Edit `backend/.env.local`. A blank `MAIL_HOST` disables email and changes nothing else:
   ```dotenv
   MAIL_ENABLED=true
   MAIL_HOST=smtp.gmail.com
   MAIL_PORT=587
   MAIL_USERNAME=youraddress@gmail.com
   MAIL_PASSWORD=your-16-char-google-app-password
   MAIL_FROM=youraddress@gmail.com
   MAIL_FROM_NAME=Eyvora
   MAIL_SMTP_AUTH=true
   MAIL_SMTP_STARTTLS=true
   MAIL_SMTP_SSL=false
   STORE_URL=http://localhost:5173
   ```
   Gmail needs 2-Step Verification and an **App password**; never use the normal mailbox password.
2. Apply the additive migration (creates only `email_notifications`):
   ```powershell
   Get-Content -Raw '.\db\migrations\draft\V10__email_notifications.sql' |
     & 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' `
       -u root --protocol=TCP -h 127.0.0.1 -P 3306 --get-server-public-key `
       --default-character-set=utf8mb4 eyvora
   ```
3. Restart the backend (`backend\run-local.cmd`).
4. Register a new account → welcome email arrives; log in again → no second email.
5. Buy with **Online payment** → after signature verification the receipt arrives with the real order ID, payment ID, items and total.
6. Check delivery status:
   ```sql
   SELECT notification_type, status, recipient, order_id, sent_at, last_error
   FROM email_notifications ORDER BY notification_id DESC LIMIT 10;
   ```
   Email failures are recorded as `failed` and never change signup, login, order or payment state.

For local testing without a real provider, run Mailpit/MailHog on `127.0.0.1:1025` and set `MAIL_HOST=127.0.0.1`, `MAIL_PORT=1025`, `MAIL_SMTP_AUTH=false`, `MAIL_SMTP_STARTTLS=false`, `MAIL_FROM=no-reply@eyvora.test`.

---

## 9. Virtual Try-On

1. Open **Try-On** from the navigation (or from a product page).
2. Select a frame with an image.
3. **Start camera** → allow camera permission (Chrome/Edge; `localhost` is a secure context).
4. The overlay follows your eyes/head in real time; use the size/offset/opacity sliders to fine-tune.
5. **Upload photo** also works for a front-facing image.
6. **Save snapshot** downloads the composited image.
The catalog now has prices/stock (via `db\run-demo-prices.cmd`), so **Add to cart** works out of the box.

If the overlay is a white rectangle, the image host is blocking canvas pixel access (CORS). Use ImageKit/HTTPS images or set a transparent `tryOnOverlayUrl` in the admin editor.

---

## 10. Deploy

Read `docs/DEPLOYMENT.md` in full. Short version:

1. **GitHub**: push the repo (see below).
2. **Database**: use Aiven MySQL or another managed MySQL; apply the same migrations after a backup; keep the JDBC URL with `sslMode=REQUIRED`.
3. **Render**: create a Blueprint from `render.yaml` (Docker backend). Set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `CORS_ALLOWED_ORIGINS`, Razorpay keys, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and (for email) `MAIL_*` + `STORE_URL`. Health check `/actuator/health`.
4. **Vercel**: import the repo, root directory `frontend`, framework Vite. Set `VITE_API_BASE_URL=https://your-render-service.onrender.com`.
5. Copy the Vercel URL into the backend `CORS_ALLOWED_ORIGINS` and redeploy.
6. Smoke-test the deployed app (health, catalog, register, COD, online test payment, Try-On).

Push to GitHub:

```powershell
cd C:\Users\HP\Desktop\project
git config user.name "Your Name"
git config user.email "you@example.com"
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

The repo is already committed locally. `.env.local`, `node_modules`, `target`, and database backups are ignored.

---

## 11. Troubleshooting quick reference

| Symptom | Fix |
|---|---|
| `npm` blocked by execution policy | Use `& 'D:\node js\npm.cmd' ...` |
| 401 after restarting backend | `JWT_SECRET` changed; log in again |
| Browser CORS error | The page origin is not in `CORS_ALLOWED_ORIGINS`; add the exact `scheme://host:port` (e.g. Vite fell back to `:5174`) and restart the backend |
| `OPTIONS` preflight returns 403 | Same cause: Spring's CORS filter rejects unlisted origins before authorization; fix `CORS_ALLOWED_ORIGINS` (do not open all endpoints) |
| Product page says "not purchasable" | Set price > 0 and stock > 0 in admin |
| Razorpay modal not opening | Keys missing/wrong, or ad-blocker; check `/api/payments/config` |
| No welcome/receipt email | `MAIL_HOST` blank or `MAIL_ENABLED=false`; check `email_notifications` |
| Email row says `failed` | Wrong SMTP host/port/credentials or unverified `MAIL_FROM`; see `docs/EMAIL-NOTIFICATIONS.md` |
| Try-On model fails to load | Needs internet for MediaPipe wasm/model CDN assets |
| Camera permission denied | Browser site settings → allow camera for `localhost:5173` |
| `SchemaGuard` failure | Apply migrations (step 1) |
| Port 8080 busy | `Get-NetTCPConnection -LocalPort 8080` and stop that process |
| PowerShell build "error" | Vite's chunk-size warning goes to stderr; `✓ built` means success |
