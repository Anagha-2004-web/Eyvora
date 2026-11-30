# Razorpay Test Setup (free, no real money)

The backend already implements the full Razorpay flow: server-side order creation, HMAC signature verification, cart/amount revalidation, and unique order/payment linkage. This guide only covers creating the **test** account and giving the backend its keys.

> Test mode is a sandbox. No real money moves. Live keys require KYC + website verification and are **not** needed for development or the initial launch.

---

## 1. Create a Razorpay account (~5 minutes)

1. Go to <https://razorpay.com/> → **Sign Up**.
2. Enter your email or 10-digit phone number, set a password, verify the OTP.
3. Select your **business type** → Proceed.
4. Basic details: full name, mobile number + OTP, platforms.
   - **Website/app links** → you can click **Add later** (not required for test keys).
   - **Social links** → **Add later**.
5. Business details:
   - **Unregistered / individual**: you will need your personal **PAN**; Razorpay auto-fills details from it. Brand name can be entered manually.
   - **Registered business**: business name, PAN, date of incorporation, plus one required document (GST or UDYAM) and one additional document.
6. KYC is only required to unlock **Live** mode. After sign-up you can immediately **Explore Test Dashboard**.

## 2. Generate test API keys

1. Log in to <https://dashboard.razorpay.com/>.
2. Make sure the mode toggle at the top is set to **Test**.
3. Go to **Account & Settings → API Keys** (under *Website and app settings*).
4. Click **Generate Key** → **Test Mode**.
5. Copy and store both values now — the dashboard shows only the **Key ID** afterwards:

| Variable | Example | Where it goes |
|---|---|---|
| `RAZORPAY_KEY_ID` | `rzp_test_1DP5mmOlF5G5ag` | backend env |
| `RAZORPAY_KEY_SECRET` | (32-char secret) | backend env, never commit |

## 3. Configure the backend

Local: add to `backend/.env.local` (or export before starting the jar):

```dotenv
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
RAZORPAY_CURRENCY=INR
```

Render: add the same three variables in the service env vars (see `render.yaml`) and redeploy/restart.

Verify without placing an order (the endpoint requires a logged-in user):

```powershell
$body = '{"identifier":"admin@eyvora.local","password":"Admin12345"}'
$t = (Invoke-RestMethod 'http://localhost:8080/api/auth/login' -Method Post -ContentType 'application/json' -Body $body).token
Invoke-RestMethod 'http://localhost:8080/api/payments/config' -Headers @{ Authorization = "Bearer $t" }
# -> { "razorpayEnabled": true, "codEnabled": true }
```

If keys are blank, `razorpayEnabled` is `false` and the checkout disables online payment (COD remains available).

## 4. Test credentials

### Cards (Indian)
Any future expiry date and any CVV; OTP 4–10 digits = success, OTP shorter than 4 = failure.

| Network | Card number |
|---|---|
| Visa | `4100 2800 0000 1007` |
| Mastercard | `5555 5100 0008 1006` |
| RuPay | `6527 6589 0000 1005` |
| Amex | `3402 560004 01007` |

Failure scenarios: `4100 2800 0008 0001` (insufficient funds), `4100 2800 0007 0002` (cancelled), `4100 2800 0006 0003` (card declined).

### UPI
- Success: `success@razorpay`
- Failure: `failure@razorpay`
- Note: in test mode, cancelling a UPI payment still results in success.

Netbanking and wallets are also available on the Razorpay test checkout. Use the **Success** / **Failure** buttons on the mock bank pages.

## 5. Smoke test through the app

1. Admin sets a real price and stock on a product (Admin → Products → Edit).
2. Register a user, add the product to cart, go to Checkout.
3. Choose **Online payment** → the Razorpay modal opens with the amount from the server-side cart snapshot.
4. Pay with a test card or `success@razorpay`.
5. Backend verifies the signature, then creates the order. Check:
   - `payment_transactions`: one row, `status = paid`, `signature_verified = 1`, linked `order_id`.
   - Orders list shows the order; admin dashboard counts it.
6. Failure path: pay with `failure@razorpay` / a decline card → order is **not** created; transaction recorded as failed.
7. Refund path: cancel the order (user) — the order is marked cancelled but payment stays `paid`; an admin marks `refunded` only after actually refunding at the gateway. Refunds are not auto-processed.

## 6. Going live later

- Complete KYC in the dashboard (CKYC can be instant if you have existing records).
- Add/verify your website in **Account & Settings → Website and app settings**.
- Switch the toggle to **Live**, generate **Live** keys, replace the test keys in the backend env.
- Test keys never capture real money; do not ship them to production.

## Notes / limitations
- Razorpay is INR-first; `RAZORPAY_CURRENCY=INR` unless the account supports other currencies.
- No webhooks are implemented: payment verification happens synchronously in `POST /api/payments/razorpay/verify`, which is the security-critical step.
- The app never trusts frontend success; it always re-checks amount and cart snapshot server-side.
- Order placement re-asserts that the captured transaction amount equals the stored cart-snapshot total; a mismatch is rejected with `409` and no order is created (the paid transaction stays available for support/refund).
