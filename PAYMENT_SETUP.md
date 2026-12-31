# Payment flow setup

The payment page supports a single charge and monthly autopay as separate customer choices. The selected provider determines the billing currency: Razorpay quotes INR, while PayPal quotes USD. Subscription prices are locked to the provider quote when the subscription starts; later FX changes apply to new subscriptions only.

## Safe initial configuration

Keep subscriptions disabled until the provider accounts, webhook listeners, and persistent data path are ready. Add these non-secret settings to the backend `.env`:

```dotenv
PAYMENT_DB_PATH=./data/payments.sqlite
SUBSCRIPTIONS_ENABLED=false
RAZORPAY_SUBSCRIPTIONS_ENABLED=false
PAYPAL_SUBSCRIPTIONS_ENABLED=false
SUBSCRIPTIONS_LIVE_ENABLED=false
```

The SQLite file must live on persistent storage in production. Run one backend instance against this file; do not place it on an ephemeral deployment filesystem or share it across replicas. The backend requires Node.js 22.13 or newer for the built-in SQLite module.

## Provision provider billing plans

Use sandbox credentials first: Razorpay test API keys and `PAYPAL_ENV=sandbox`. Enable the global and provider-specific subscription flags, then run:

```text
npm run payments:provision-plans
```

The command creates monthly plan variants for every catalog plan at the current provider quote and stores the provider IDs and exact prices in the payment database. When a conversion produces a new rounded price, checkout creates and stores a matching plan before creating a subscription. For PayPal, account eligibility for the Subscriptions API must be confirmed. PayPal subscription plans are USD; Razorpay subscription plans use the INR quote.

Live plan provisioning is blocked unless `ALLOW_LIVE_PLAN_PROVISIONING=YES` is explicitly set for that command. Live autopay checkout remains blocked unless `SUBSCRIPTIONS_LIVE_ENABLED=true` is also set.

Razorpay subscriptions are bounded to 1,200 monthly cycles, its documented 100-year maximum. PayPal plans use an infinite monthly cycle and end when cancelled.

## Webhook configuration

Register these HTTPS endpoints with the matching sandbox/live provider apps:

- Razorpay: `/api/v1/payment/webhooks/razorpay`; configure `RAZORPAY_WEBHOOK_SECRET` and enable subscription events `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.paused`, and `subscription.resumed`.
- PayPal: `/api/v1/payment/webhooks/paypal`; configure `PAYPAL_WEBHOOK_ID` for the same PayPal app and subscribe to `BILLING.SUBSCRIPTION.CREATED`, `BILLING.SUBSCRIPTION.ACTIVATED`, `BILLING.SUBSCRIPTION.UPDATED`, `BILLING.SUBSCRIPTION.PAYMENT.FAILED`, `BILLING.SUBSCRIPTION.SUSPENDED`, `BILLING.SUBSCRIPTION.CANCELLED`, `BILLING.SUBSCRIPTION.EXPIRED`, and `PAYMENT.SALE.COMPLETED`.

The existing one-time `PAYMENT.CAPTURE.COMPLETED` event remains handled by the PayPal webhook. Both webhook routes verify provider signatures before updating subscription state. The payment database records event IDs to ignore completed duplicate deliveries.

## Enable subscriptions

Only after sandbox approval, renewal, failure, duplicate webhook, and cancellation scenarios have been reviewed, set the production backend credentials and webhook identifiers in `.env`, set `PAYPAL_ENV=live`, enable the provider/global subscription flags, and explicitly set `SUBSCRIPTIONS_LIVE_ENABLED=true`. Razorpay live keys must be the production keys. Keep all credentials server side; no provider secret belongs in a `VITE_` variable.

The checkout sends customers to the provider to approve recurring billing. Razorpay cancellation is requested at the end of the current billing cycle; PayPal's cancellation endpoint stops the subscription immediately. The management link is a bearer link sent to the billing email, so customers should treat it as private.


















eyJwbGFuS2V5Ijoic2VvIiwicHJvdmlkZXIiOiJyYXpvcnBheSIsImFtb3VudCI6OTk5OTAwLCJjdXJyZW5jeSI6IklOUiIsInJhdGUiOjEsInJhdGVEYXRlIjpudWxsLCJleHAiOjE3OTc1MDA0Mzc5NDIsIm5vbmNlIjoiZDUyYzM3ZDItY2Y1Ni00ZjJiLWEzNTYtOTMzNjA5MDdkZjYyIn0.ffc661a85bc148cac71335f43f57cb53b50196737977bff536930bfd7c3e2a9d