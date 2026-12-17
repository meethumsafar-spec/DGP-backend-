# Payment Flow Guide

**Project:** Digital Growth Partner website  
**Scope:** Active one-time payments and monthly subscriptions through PayPal and Razorpay  
**Last reviewed:** 17 December 2026

This guide follows a customer payment from the pricing page through provider approval, server verification, webhook processing, email receipts, and subscription management. It describes the implementation in this repository. Provider credentials and actual provider account configuration are intentionally not included.

## 1. System overview

The active flow has four parts:

1. The customer chooses a catalog plan, billing type, and provider in the React payment page.
2. The backend calculates the authoritative provider price and returns a short-lived signed quote.
3. The backend creates a one-time order or recurring subscription with the provider. The browser completes the provider-hosted approval or checkout.
4. The backend verifies the result and processes signed provider webhooks. Webhooks update subscription state and send receipts and status email.

The browser never sets the charge amount as authoritative input. It sends a plan key, provider, customer details, and signed quote token. The server owns the catalog, recalculates or validates the quote, creates the provider object, and verifies provider callbacks.

The active API base is `/api/v1`. The browser routes and webhook routes are both mounted beneath `/api/v1/payment`; provider webhooks are mounted separately at `/api/v1/payment/webhooks` so Express can read the original raw request body for signature checks.

## 2. Source files and responsibilities

All paths below are absolute paths in this workspace.

| Full path | Responsibility |
| --- | --- |
| `D:\DGP-website\dgp-web\src\pages\Pricing.jsx` | Displays the plan catalog and links selectable offers to the payment page with a plan key. |
| `D:\DGP-website\dgp-web\src\pages\Payment.jsx` | Wraps the active billing checkout component in the shared page navigation and footer. The legacy checkout renderings/imports remain commented and preserved. |
| `D:\DGP-website\dgp-web\src\components\BillingPaymentComponent.jsx` | Active checkout UI, quote request, billing/provider selection, customer consent, one-time checkout, subscription checkout, return handling, and subscription management UI. |
| `D:\DGP-website\dgp-web\src\services\api.js` | Creates the Axios API client. Local development uses `/api/v1`; production uses `VITE_API_BASE_URL` plus `/api/v1`, or same-origin `/api/v1` if no base URL is configured. |
| `D:\DGP-website\dgp-web\vite.config.js` | Proxies local `/api` requests to the Express backend at `http://localhost:4001`. |
| `D:\DGP-website\dgp-backend\index.js` | Mounts payment webhooks before regular body parsers and mounts browser payment routes at `/api/v1/payment`. |
| `D:\DGP-website\dgp-backend\routes\paymentRoutes.js` | Declares and rate-limits payment routes; configures JSON parsing for browser routes and raw-body parsing for webhook routes. |
| `D:\DGP-website\dgp-backend\controllers\paymentCatalog.js` | Server-owned plan keys, names, base prices, currencies, and monthly interval. |
| `D:\DGP-website\dgp-backend\controllers\currency.js` | Converts base prices to provider currency using Frankfurter reference rates and a six-hour in-memory cache. |
| `D:\DGP-website\dgp-backend\controllers\paymentController.js` | Creates and verifies one-time Razorpay orders and PayPal orders/captures. |
| `D:\DGP-website\dgp-backend\controllers\subscriptionController.js` | Creates signed quotes and subscriptions; verifies provider approval; reads/cancels management links; provisions provider products/plans. |
| `D:\DGP-website\dgp-backend\controllers\webhooks.js` | Verifies provider webhook signatures, processes one-time payment events and recurring subscription events, deduplicates events, and sends payment/status emails. |
| `D:\DGP-website\dgp-backend\controllers\paymentStore.js` | Persists provider plan mappings, subscriptions, webhook event IDs, and renewal charge/receipt state in SQLite. |
| `D:\DGP-website\dgp-backend\controllers\providers.js` | Reads backend-only credentials, constructs the Razorpay client, obtains/caches PayPal OAuth tokens, calls the PayPal API, and provides constant-time HMAC comparison. |
| `D:\DGP-website\dgp-backend\controllers\mailer.js` | Sends payment and subscription emails through the configured backend mail service. |
| `D:\DGP-website\dgp-backend\scripts\provisionPaymentPlans.js` | Runs the provider plan provisioning command and blocks live plan creation unless explicitly allowed. |
| `D:\DGP-website\dgp-backend\PAYMENT_SETUP.md` | Operational setup guide covering sandbox setup, feature flags, webhook events, persistence, and production enablement. |
| `D:\DGP-website\dgp-backend\package.json` | Defines the backend start command, `payments:provision-plans` script, and Node.js engine requirement. |

Legacy or preserved files are `D:\DGP-website\dgp-web\src\components\PaymentComponent.jsx`, `D:\DGP-website\dgp-web\src\components\PlanPaymentComponent.jsx`, and `D:\DGP-website\dgp-web\src\hooks\useCheckout.js`. `Payment.jsx` renders `BillingPaymentComponent.jsx`; the older payment components are not the active checkout path.

## 3. Plans and currencies

The backend catalog is authoritative. Amounts are stored in minor units: paise for INR and cents for USD.

| Plan key | Customer-facing plan | Catalog price | PayPal checkout | Razorpay checkout |
| --- | --- | ---: | ---: | ---: |
| `seo` | SEO | INR 9,999/month | USD quote | INR 9,999/month |
| `email_marketing` | Email Marketing | INR 8,999/month | USD quote | INR 8,999/month |
| `starter_growth` | Starter Growth | USD 299/month | USD 299/month | INR quote |
| `business_growth` | Business Growth | USD 499/month | USD 499/month | INR quote |
| `business_scale` | Business Scale | USD 899/month | USD 899/month | INR quote |

The frontend displays the catalog/base price, then asks `POST /payment/quote` for the chosen provider amount. Razorpay quotes are INR and PayPal quotes are USD. When conversion is needed, the server calls Frankfurter v2 and rounds the minor-unit result to the nearest paise or cent. Same-currency prices need no conversion. The quote includes the rate date when a conversion occurred.

For subscriptions, the approved provider price is fixed for that subscription. A future customer checkout can receive a different converted quote if the reference rate changes. The quote token is signed using the selected provider’s backend secret and expires after 15 minutes. The subscription start endpoint validates the signature, provider, plan, expiry, and amount shape before proceeding.

## 4. Route map

### Browser API routes

The routes below are declared in `D:\DGP-website\dgp-backend\routes\paymentRoutes.js` and mounted by `D:\DGP-website\dgp-backend\index.js` under `/api/v1/payment`.

| Method and full path | Purpose |
| --- | --- |
| `POST /api/v1/payment/quote` | Returns provider-specific amount, currency, conversion metadata, subscription availability, and signed quote token. |
| `POST /api/v1/payment/razorpay/start` | Creates a Razorpay one-time order. |
| `POST /api/v1/payment/razorpay/verify` | Verifies Razorpay one-time checkout signature and fetches the provider payment/order to validate amount and currency. |
| `POST /api/v1/payment/paypal/start` | Creates a PayPal one-time CAPTURE order and returns an approval link. |
| `POST /api/v1/payment/paypal/capture` | Fetches/validates and captures the approved PayPal order. |
| `POST /api/v1/payment/subscriptions/start` | Validates consent and quote, ensures a provider monthly plan, records the checkout, and creates a provider subscription. |
| `POST /api/v1/payment/subscriptions/razorpay/verify` | Verifies Razorpay subscription authorization callback and checks the provider subscription and payment. |
| `POST /api/v1/payment/subscriptions/paypal/confirm` | Validates PayPal return state and fetches/verifies the PayPal subscription. |
| `POST /api/v1/payment/subscriptions/manage` | Looks up subscription status from the private management token. |
| `POST /api/v1/payment/subscriptions/cancel` | Requests cancellation at the provider using the management token. |

Payment browser routes use a 30-request-per-10-minute rate limit and a JSON body limit of 10 KB.

### Webhook routes

| Method and full path | Provider | Purpose |
| --- | --- | --- |
| `POST /api/v1/payment/webhooks/razorpay` | Razorpay | Verifies the raw-body HMAC signature and processes capture and subscription events. |
| `POST /api/v1/payment/webhooks/paypal` | PayPal | Verifies the event with PayPal’s webhook verification API and processes capture and subscription events. |

The webhook router uses `express.raw()` with a 200 KB limit. In `index.js` it is mounted before JSON/form body parsing. This ordering is required because signature verification depends on the exact raw request body.

## 5. Customer journey: selecting a plan and quote

1. The customer chooses a priced plan on `D:\DGP-website\dgp-web\src\pages\Pricing.jsx`. The link passes its stable catalog key, for example `plan=business_growth`.
2. `D:\DGP-website\dgp-web\src\pages\Payment.jsx` renders `BillingPaymentComponent`.
3. The customer chooses **Pay once** or **Subscribe monthly**, chooses PayPal or Razorpay, and enters a name and email address.
4. When a provider is selected, `BillingPaymentComponent.jsx` calls `POST /api/v1/payment/quote` through the Axios client in `D:\DGP-website\dgp-web\src\services\api.js`.
5. The backend resolves the plan key from `paymentCatalog.js`; it does not trust a browser-supplied price. `currency.js` calculates the provider currency amount.
6. `subscriptionController.js` signs the quote token and reports whether subscriptions are enabled for that provider. The page displays the returned amount/currency and rate date when applicable.
7. For monthly autopay, the customer must check the explicit recurring authorization checkbox. The frontend sends `autopayConsent: true`; the server independently requires that exact boolean.

If quote retrieval fails, checkout is not enabled because the active component requires a valid quote. The API client surfaces network failures with a consistent error shape for the payment status message.

## 6. One-time payment flows

### Razorpay one-time payment

1. The browser posts plan key, provider, customer details, request ID, and signed quote token to `POST /api/v1/payment/razorpay/start`.
2. `paymentController.js` validates the catalog plan and quote, then creates an INR Razorpay order with server-owned amount/currency and metadata (`plan_key`, email, payment amount/currency, and FX data).
3. The backend returns the public Razorpay key ID plus order ID, amount, and currency. The browser loads Razorpay Checkout and opens it with the order.
4. On checkout success, the browser sends the Razorpay order ID, payment ID, and signature to `POST /api/v1/payment/razorpay/verify`.
5. The backend verifies the HMAC signature, fetches the payment and order from Razorpay, and checks that the payment belongs to the order and matches the stored order metadata and plan price. A captured payment returns `state: paid`; otherwise the UI reports that confirmation is pending.
6. Separately, Razorpay’s `payment.captured` webhook is signature-verified and re-fetches the payment/order. A matching capture triggers the invoice/receipt email path. A mismatch is reported to the configured admin address for review.

The browser verification response updates the page. The webhook is the server-side receipt path and may arrive separately from the browser callback.

### PayPal one-time payment

1. The browser posts the same checkout details and signed quote to `POST /api/v1/payment/paypal/start`.
2. The backend creates a PayPal v2 order with `intent: CAPTURE`, the USD total, a server-generated invoice ID, and a custom ID containing the one-time marker, plan key, and email.
3. The backend returns the PayPal approval URL. The browser redirects the customer to PayPal.
4. PayPal returns the customer to `/payment` with an order token. `BillingPaymentComponent.jsx` posts that token to `POST /api/v1/payment/paypal/capture`.
5. The backend fetches the provider order, validates its marker/plan/amount/currency, captures the order if it is approved, and verifies the completed capture total. Repeated capture attempts handle PayPal’s already-captured response by fetching the existing order.
6. A completed capture reports success to the browser. PayPal’s `PAYMENT.CAPTURE.COMPLETED` webhook independently verifies the event, loads the linked order, validates amount and currency, and sends the receipt. Other non-completed outcomes return a pending or payment error state.

Closing the PayPal approval page returns the customer to checkout with a cancellation status. It does not report the payment as successful.

## 7. Monthly autopay subscription flows

### Availability and price-plan setup

Monthly checkout is gated server-side. It requires `SUBSCRIPTIONS_ENABLED=true` and the matching provider flag (`RAZORPAY_SUBSCRIPTIONS_ENABLED=true` or `PAYPAL_SUBSCRIPTIONS_ENABLED=true`). Live credentials add the `SUBSCRIPTIONS_LIVE_ENABLED=true` requirement. When the quote says subscriptions are unavailable, the UI disables monthly checkout while one-time checkout remains available.

Each provider needs a monthly billing plan at the exact provider currency/amount. `subscriptionController.js` checks the local plan mapping first. If no matching mapping exists, it creates a provider plan at the current quoted amount and saves the provider plan ID. PayPal also creates and stores a product before creating its billing plan. A new FX-rounded amount may therefore create a new provider price variant.

`npm run payments:provision-plans` runs `D:\DGP-website\dgp-backend\scripts\provisionPaymentPlans.js` for providers whose subscription flags are enabled. The command blocks live plan provisioning unless `ALLOW_LIVE_PLAN_PROVISIONING=YES`. Plans can also be ensured when an enabled customer starts checkout. Provider-side plan creation has not been performed as part of writing this guide.

### Starting and approving a subscription

1. After the customer checks the autopay authorization box, the browser posts the plan/provider/customer, `autopayConsent: true`, quote token, and UUID request ID to `POST /api/v1/payment/subscriptions/start`.
2. The server checks the feature gates, consent, request ID, customer details, catalog plan, and signed quote. It returns an existing request result for a retry using the same request ID, subject to provider/email/plan matching.
3. The backend ensures the exact provider plan and writes a local `creating` subscription record. The record stores provider, catalog plan, customer, currency, amount, FX quote, provider plan ID, consent timestamp/version, and hashes of random checkout-state and management tokens. Raw tokens are not persisted.
4. For Razorpay, the server creates a provider subscription with up to 1,200 monthly cycles and returns the subscription ID and public key. The browser opens Razorpay Checkout using `subscription_id`.
5. For PayPal, the server creates a subscription with an approval/return URL and a random checkout state. It redirects the customer to PayPal’s approval URL.
6. Before returning checkout details, the backend emails the customer a private management link. If that email fails, it attempts to cancel the provider subscription and stops checkout.
7. Razorpay returns subscription ID, payment ID, and signature. The browser posts these to `POST /api/v1/payment/subscriptions/razorpay/verify`. The server verifies the HMAC, fetches subscription and payment from Razorpay, validates plan/payment association and status, then updates local state.
8. PayPal returns to `/payment` with the subscription state value. The page calls `POST /api/v1/payment/subscriptions/paypal/confirm`. The server hashes the state to find the local checkout, fetches the provider subscription, and checks plan and subscriber email before updating state.
9. Provider webhooks remain the ongoing status/renewal source. The initial browser callback can be pending while the provider completes activation; the page says not to pay again and indicates an email will follow.

Razorpay is configured with 1,200 monthly cycles (100 years). PayPal’s recurring plan uses an unlimited regular billing cycle and continues until cancellation, subject to PayPal account/API eligibility and provider rules.

### Managing and cancelling

1. The setup email contains `/payment#manage=<random-token>`. The page reads the hash token and immediately removes it from the browser address bar.
2. The browser calls `POST /api/v1/payment/subscriptions/manage` to retrieve the plan name, provider, amount, currency, and status.
3. When the customer requests cancellation, the page calls `POST /api/v1/payment/subscriptions/cancel` with that token.
4. The server hashes the token, finds the local subscription, then requests cancellation from the same provider. Razorpay cancellation is scheduled at the end of the current billing cycle. PayPal cancellation is immediate.
5. The local status is updated and the page displays the resulting cancellation state. The token acts as a private bearer credential and should be treated like a password.

## 8. Webhook, renewal, and email processing

`D:\DGP-website\dgp-backend\controllers\webhooks.js` handles authenticated provider notifications.

**Razorpay:** The handler checks `x-razorpay-signature` against the exact raw body using `RAZORPAY_WEBHOOK_SECRET`. It handles `payment.captured` for one-time payments and subscription lifecycle events. For a recurring charge, it fetches the payment, confirms it is captured and belongs to the subscription, then checks the amount/currency against the saved quote.

**PayPal:** The handler sends PayPal’s transmission headers, configured webhook ID, and received event to PayPal’s signature verification endpoint. Only `SUCCESS` events are processed. It handles `PAYMENT.CAPTURE.COMPLETED` for one-time checkout and subscription lifecycle / sale events for recurring billing. It fetches subscription details and verifies plan and subscriber email before updating local state.

Webhook event IDs are recorded in SQLite to deduplicate provider retries. Renewal charge IDs are separately recorded so the receipt path is idempotent per provider/payment. The recurring charge handler sends both a customer receipt and an admin notification; activation, failed payment, cancellation, and related lifecycle events trigger status email. One-time invoice/receipt behavior is also initiated through the verified webhook path.

If an event cannot be verified or processed, the endpoint returns an error so the provider may retry. Logs contain error messages, but the guide does not expose any environment values or secrets.

## 9. Persistence and idempotency

`D:\DGP-website\dgp-backend\controllers\paymentStore.js` uses Node’s built-in `node:sqlite` through `DatabaseSync`. The default database file is `D:\DGP-website\dgp-backend\data\payments.sqlite`; `PAYMENT_DB_PATH` can override it.

The store contains:

- Provider products and provider plan ID mappings, keyed by provider, catalog plan, currency, and minor-unit amount.
- Subscription checkout records, provider IDs/statuses, consent version/timestamp, quote, and hashes of state/management tokens.
- Webhook event IDs and processing status, to avoid processing completed duplicate deliveries.
- Renewal payment IDs, amounts/currencies, and separate customer/admin receipt delivery state.

The database directory is created as needed. The setup guide specifies persistent storage and a single backend instance for this SQLite implementation. Production deployments must keep the file on persistent storage; an ephemeral disk can lose subscription mappings and processing history after restart/redeployment.

## 10. Configuration checklist

Set configuration on the backend only. Never put provider secrets in a frontend `VITE_` variable. The payment code reads these environment variable names as applicable:

- **Razorpay:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- **PayPal:** `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`, `PAYPAL_WEBHOOK_ID`.
- **Frontend and notifications:** `CLIENT_URL`, `ADMIN_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and either `SMTP_PASS` or `SMTP_PASSWORD`, as consumed by `D:\DGP-website\dgp-backend\controllers\mailer.js`.
- **Persistence:** `PAYMENT_DB_PATH` (optional; otherwise the default path above is used).
- **Subscription gates:** `SUBSCRIPTIONS_ENABLED`, `RAZORPAY_SUBSCRIPTIONS_ENABLED`, `PAYPAL_SUBSCRIPTIONS_ENABLED`, and `SUBSCRIPTIONS_LIVE_ENABLED`.
- **Live plan provisioning guard:** `ALLOW_LIVE_PLAN_PROVISIONING` must equal `YES` when intentionally provisioning live provider plans.
- **Frontend API origin:** `VITE_API_BASE_URL` for production deployments that use a separate API origin. Local dev uses the Vite proxy configured in `vite.config.js`.

Register provider webhook URLs at the public backend origin by appending `/api/v1/payment/webhooks/razorpay` or `/api/v1/payment/webhooks/paypal`. Use the matching sandbox/live webhook secrets and PayPal webhook ID in backend configuration. Configure the subscription event types documented in `D:\DGP-website\dgp-backend\PAYMENT_SETUP.md`.

The backend package requires Node.js 22.13 or later for built-in SQLite support. The frontend’s local proxy target is port 4001; make sure the backend listens there during local development or update the proxy as part of an authorized payment-flow configuration change.

## 11. Why the earlier API route returned 404

The frontend makes requests to a path under `/api/v1/payment/...`. The route will only resolve when the request reaches this backend’s Express app, whose active mount in `D:\DGP-website\dgp-backend\index.js` is `/api/v1/payment` and whose PayPal start handler is `/paypal/start`.

The complete local path is `POST /api/v1/payment/paypal/start`. The reported production URL was `https://digitalgrowthpartner.com/api/v1/payment/paypal/start`. An Express 404 at that URL indicates the deployed host/reverse proxy did not route that path to the backend instance/version with this mount, or that the deployed backend did not have the active payment mount. CORS response headers only show that a response was allowed for the browser origin; they do not prove the request reached the correct Express route. The repository route wiring is now documented above; deployment/reverse-proxy configuration must point `/api/v1/payment/*` to the backend for production requests to resolve.

## 12. Known behavior and verification boundary

- The new billing page and backend handlers are present in the repository. This document does not claim the production server has been redeployed with those files.
- Provider secrets are not included here. Confirm backend `.env` contains the required values without sharing them in chat or source control.
- Provider-side plan provisioning, webhook registration, provider sandbox/live checkout, and real renewal/cancellation callbacks were not performed while preparing this guide.
- Subscription availability is controlled by backend flags. If a provider reports autopay disabled, review the relevant flags, credentials/environment, webhook setup, and provider account eligibility.
- The earlier payment components and legacy code remain in the repository as preserved references. The active `Payment.jsx` page renders `BillingPaymentComponent.jsx`.

## 13. Troubleshooting quick map

| Symptom | First places to check |
| --- | --- |
| `404` on `/api/v1/payment/...` | Production reverse proxy/API gateway target; deployed `index.js` route mount; frontend `VITE_API_BASE_URL`; local Vite proxy port. |
| Quote fails | Plan key in `Pricing.jsx`; backend catalog; currency rate availability for cross-currency quote; backend logs. |
| Monthly option disabled | `subscriptionEnabled` quote response; global/provider/live feature flags; provider credentials and eligibility. |
| Provider rejects checkout | Correct sandbox/live environment and key pairing; plan ID exists and is active; amount/currency match; account supports recurring billing. |
| Checkout succeeds but browser reports pending | Wait for provider webhook; verify webhook URL, event subscription, signature configuration, and backend persistent database. Do not ask the customer to pay again until status is checked. |
| Customer cannot manage/cancel | Email delivery and link; token retained in the URL fragment when first opened; database file persistence; provider API status. |
| Duplicate receipt or webhook retry | Confirm SQLite persistence and event/payment idempotency records; inspect webhook delivery status and backend logs. |

## References

- Internal setup and webhook event checklist: `D:\DGP-website\dgp-backend\PAYMENT_SETUP.md`.
- PayPal Subscriptions integration: [PayPal developer documentation](https://developer.paypal.com/platforms/subscriptions/integrate/).
- PayPal subscription webhooks: [PayPal webhook reference](https://developer.paypal.com/docs/subscriptions/reference/webhooks/).
- Razorpay plan API: [Razorpay create plan API](https://razorpay.com/docs/api/payments/subscriptions/create-plan/).
