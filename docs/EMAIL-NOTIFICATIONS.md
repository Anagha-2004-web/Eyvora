# Email notifications (welcome + payment receipt)

Eyvora sends two transactional emails from the backend:

| Email | Trigger | Recipient |
|---|---|---|
| Welcome | A new account is created via `POST /api/auth/register` | The registered email |
| Payment receipt | An online order is created after Razorpay signature verification | The logged-in user's account email |

Both are **automatic**; the frontend does not change.

---

## 1. How it is wired (no changes to existing flows)

- `notification-service` is a small new backend module with `spring-boot-starter-mail`.
- `AuthService.register` calls `EmailNotificationService.welcomeAfterRegistration(...)`.
- `OrderService.placeOnline` (the only path that requires a verified, paid `payment_transactions` row) calls `EmailNotificationService.paymentConfirmed(...)`.
- Emails are queued with an `afterCommit` hook, so nothing is sent if the transaction rolls back.
- Delivery runs on a dedicated background executor; SMTP errors are caught and only recorded.
- The default Spring Mail health indicator is disabled, so an SMTP outage never makes `/actuator/health` (and therefore the Render health check) fail.

### Duplicate prevention

`email_notifications` (migration `V10`) has a unique `dedupe_key`:

- `welcome:<uid>` — at most one welcome email per account, ever.
- `payment:<order_id>` — at most one receipt per order, even if verify/order APIs are retried.

Each row records `status` (`pending` → `sent` / `failed`), `attempts`, `last_error`, `sent_at`, `recipient`, `user_uid`, `order_id`. No email body or credential is stored.

### What is deliberately not done

- No email is sent from the browser, and the browser cannot trigger one.
- Failed/cancelled payments never reach `placeOnline`, so they never produce a receipt.
- A failed email does **not** change the payment, order or account state.
- No card data is handled; Razorpay remains the only payment processor.

---

## 2. Environment variables

Set these in `backend/.env.local` for local development, and as service env vars on Render.

```dotenv
MAIL_ENABLED=true
MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_USERNAME=your-smtp-username
MAIL_PASSWORD=your-smtp-password-or-app-key
MAIL_FROM=no-reply@yourdomain.com
MAIL_FROM_NAME=Eyvora
MAIL_SMTP_AUTH=true
MAIL_SMTP_STARTTLS=true
MAIL_SMTP_SSL=false
STORE_URL=http://localhost:5173
```

| Variable | Meaning |
|---|---|
| `MAIL_ENABLED` | `true`/`false`. Even when true, mail stays off until `MAIL_HOST` and a sender are present. |
| `MAIL_HOST` | SMTP server. **Blank disables all email** and nothing else changes. |
| `MAIL_PORT` | 587 (STARTTLS), 465 (SSL) or 25. |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | SMTP credentials. Use an app password/API key, never a personal mailbox password. |
| `MAIL_FROM` | From address. Must normally match the authenticated SMTP account/domain. |
| `MAIL_FROM_NAME` | Display name. |
| `MAIL_SMTP_AUTH` | `true` for almost all providers. |
| `MAIL_SMTP_STARTTLS` | `true` for port 587. Set `false` with `MAIL_SMTP_SSL=true` for port 465. |
| `MAIL_SMTP_SSL` | `true` for implicit TLS (port 465). |
| `STORE_URL` | Public frontend URL used in email buttons (set to the Vercel URL in production). |

Timeouts are fixed at 5 s (connect/read/write), so a dead SMTP server cannot hang signup or checkout.

> Never commit `backend/.env.local`. Only `backend/.env.local.example` is tracked, with placeholders.

---

## 3. SMTP provider setup

### Gmail (quickest for testing)

1. Enable 2-Step Verification on the Google account.
2. Google Account → Security → **App passwords** → create one for "Mail".
3. Configure:
   ```dotenv
   MAIL_HOST=smtp.gmail.com
   MAIL_PORT=587
   MAIL_SMTP_AUTH=true
   MAIL_SMTP_STARTTLS=true
   MAIL_SMTP_SSL=false
   MAIL_USERNAME=youraddress@gmail.com
   MAIL_PASSWORD=the16charapppassword
   MAIL_FROM=youraddress@gmail.com
   ```
   Gmail rewrites the From address to the authenticated account, so use the same address.

### Brevo / SendGrid / Mailgun / Amazon SES

Use the SMTP host, port, username and API-key-as-password from the provider dashboard, then verify your sending domain so `MAIL_FROM` is allowed. Typical values are port 587 with STARTTLS.

### Local development without a real provider

Run a local catcher and point `MAIL_HOST` at it:

- [Mailpit](https://github.com/axllent/mailpit): SMTP `127.0.0.1:1025`, web UI `http://localhost:8025`.
- [MailHog](https://github.com/mailhog/MailHog): SMTP `127.0.0.1:1025`, UI `http://localhost:8025`.

```dotenv
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_FROM=no-reply@eyvora.test
MAIL_SMTP_AUTH=false
MAIL_SMTP_STARTTLS=false
MAIL_SMTP_SSL=false
```

---

## 4. Database

Apply the additive migration once (it only creates a table):

```powershell
Get-Content -Raw '.\db\migrations\draft\V10__email_notifications.sql' |
  & 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' `
    -u root --protocol=TCP -h 127.0.0.1 -P 3306 --get-server-public-key `
    --default-character-set=utf8mb4 eyvora
```

`db\run-migrations.ps1` now includes V10, and `SchemaGuard` verifies the table at startup.

Useful queries:

```sql
SELECT notification_type, status, recipient, order_id, sent_at, last_error
FROM email_notifications ORDER BY notification_id DESC LIMIT 20;

SELECT status, COUNT(*) FROM email_notifications GROUP BY status;
```

---

## 5. Testing

1. Restart the backend after editing `.env.local` (`backend\run-local.cmd` boots from the packaged jar, so use `-Build` if you changed Java code).
2. **Welcome:** register a new account in the UI. The email should arrive within a few seconds. Log out and back in — no second welcome email.
3. **Receipt:** add a product, checkout with **Online payment**, pay with a Razorpay test card (`4100 2800 0000 1007`) or `success@razorpay`. After the backend verifies the signature, the receipt arrives with the real order ID, payment ID, items, quantity, unit price, total and shipping address.
4. **No duplicates:** reload the order confirmation or retry the verify request — still one receipt (`dedupe_key = payment:<order_id>`).
5. **Failure path:** pay with `failure@razorpay` or a decline card — no receipt, and no order is created.
6. **SMTP down:** stop the mail server and register/checkout again. Signup and the paid order still succeed; `email_notifications.status` becomes `failed` with a short `last_error`.

The backend never trusts the frontend for these emails: the receipt is built from the committed `orders`/`order_items` rows and the verified `payment_transactions` row.

---

## 6. Troubleshooting

| Symptom | Likely cause |
|---|---|
| No email, `email_notifications` empty | `MAIL_HOST` blank or `MAIL_ENABLED=false`; mail is intentionally off. |
| Row `failed` with "Authentication failed" | Wrong username/password, or a normal password instead of an app password. |
| Row `failed` with "Connection refused"/timeout | Wrong host/port, firewall, or local catcher not running. |
| Row `failed` with "Sender address rejected" | `MAIL_FROM` not verified with the provider; align it with the SMTP account/domain. |
| Email lands in spam | Configure SPF/DKIM for the sending domain in the provider dashboard; use a domain From address in production. |
| `SchemaGuard` fails on startup | V10 not applied. |

Logs never include SMTP credentials. Recipient addresses are masked in info-level logs and appear in full only in the `email_notifications` table for support purposes.
