import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { getPlan, listPlans } from './paymentCatalog.js';
import { priceForProvider } from './currency.js';
import { env, razorpay, paypal, safeEqualHex } from './providers.js';
import { paymentStore } from './paymentStore.js';
import { send } from './mailer.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const asBool = (value) => value === 'true';

const handle = (fn) => async (req, res) => {
  try {
    res.json({ success: true, ...(await fn(req.body || {}, req)) });
  } catch (error) {
    console.error('Subscription payment error:', error.message);
    res.status(error.status || 502).json({
      success: false,
      error: error.status ? error.message : 'The subscription could not be started. Please try again or contact support.',
    });
  }
};

const isProviderEnabled = (provider) => {
  const live = provider === 'paypal'
    ? process.env.PAYPAL_ENV === 'live'
    : String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_');
  return asBool(process.env.SUBSCRIPTIONS_ENABLED)
    && asBool(process.env[`${provider.toUpperCase()}_SUBSCRIPTIONS_ENABLED`])
    && (!live || asBool(process.env.SUBSCRIPTIONS_LIVE_ENABLED));
};

const customerInput = (body) => {
  const name = String(body.name || '').replace(/[\r\n|<>]/g, ' ').trim().slice(0, 80);
  const email = String(body.email || '').trim().toLowerCase();
  if (!name || email.length > 100 || !/^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(email)) {
    throw fail(400, 'Enter a valid name and email');
  }
  return { name, email };
};

const quoteBody = async (body) => {
  const plan = getPlan(body.planKey);
  const provider = body.provider;
  if (!plan || !['razorpay', 'paypal'].includes(provider)) throw fail(400, 'Choose a valid plan and payment provider');
  const quote = await priceForProvider(plan, provider);
  return {
    plan, provider, ...quote,
    subscriptionEnabled: isProviderEnabled(provider),
    quoteToken: makeQuoteToken({ planKey: plan.key, provider, ...quote }),
  };
};

const quoteSecret = (provider) => provider === 'razorpay' ? env('RAZORPAY_KEY_SECRET') : env('PAYPAL_CLIENT_SECRET');
const makeQuoteToken = (quote) => {
  const body = Buffer.from(JSON.stringify({ ...quote, exp: Date.now() + 15 * 60 * 1000, nonce: randomUUID() })).toString('base64url');
  const provider = quote.provider;
  return `${body}.${createHmac('sha256', quoteSecret(provider)).update(body).digest('hex')}`;
};

export const readQuoteToken = (token, expectedProvider, expectedPlanKey) => {
  if (typeof token !== 'string') throw fail(400, 'The price quote expired. Refresh the price and try again.');
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra || !safeEqualHex(body, signature, quoteSecret(expectedProvider))) {
    throw fail(400, 'The price quote is invalid. Refresh the price and try again.');
  }
  let quote;
  try { quote = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); }
  catch { throw fail(400, 'The price quote is invalid. Refresh the price and try again.'); }
  if (quote.provider !== expectedProvider || quote.planKey !== expectedPlanKey || quote.exp < Date.now()
    || !Number.isSafeInteger(quote.amount) || quote.amount < 1 || !Number.isFinite(quote.rate)) {
    throw fail(400, 'The price quote expired or does not match this checkout. Refresh the price and try again.');
  }
  return quote;
};

let paypalProductProvisioning;
const ensurePayPalProduct = async (requestId) => {
  const existing = paymentStore.getProviderProduct('paypal');
  if (existing) return existing;
  if (!paypalProductProvisioning) {
    paypalProductProvisioning = paypal('/v1/catalogs/products', {
      method: 'POST', requestId: `dgp-product-${requestId}`,
      body: {
        name: 'Digital Growth Partner Monthly Services',
        description: 'Monthly digital growth services',
        type: 'SERVICE',
        category: 'SOFTWARE',
      },
    }).then((product) => {
      if (!product.id) throw new Error('PayPal did not return a product ID');
      paymentStore.saveProviderProduct('paypal', product.id);
      return product.id;
    }).finally(() => { paypalProductProvisioning = null; });
  }
  return paypalProductProvisioning;
};

const providerPlanProvisioning = new Map();
const ensureProviderPlan = async (provider, plan, quote, requestId) => {
  const existing = paymentStore.getProviderPlan(provider, plan.key, quote.currency, quote.amount);
  if (existing) return existing.provider_plan_id;
  const cacheKey = `${provider}:${plan.key}:${quote.currency}:${quote.amount}`;
  if (providerPlanProvisioning.has(cacheKey)) return providerPlanProvisioning.get(cacheKey);

  const creating = (async () => {
  let providerPlanId;
  if (provider === 'razorpay') {
    const created = await razorpay().plans.create({
      period: 'monthly',
      interval: 1,
      item: {
        name: `DGP ${plan.name} monthly`,
        amount: quote.amount,
        currency: quote.currency,
        description: `${plan.name} monthly service subscription`,
      },
      notes: { dgp_plan_key: plan.key, dgp_price_minor: String(quote.amount), dgp_currency: quote.currency },
    });
    providerPlanId = created.id;
  } else {
    const productId = await ensurePayPalProduct(requestId);
    const amount = (quote.amount / 100).toFixed(2);
    const created = await paypal('/v1/billing/plans', {
      method: 'POST', requestId: `dgp-plan-${requestId}`,
      body: {
        product_id: productId,
        name: `${plan.name} monthly ${quote.currency} ${amount}`,
        description: `${plan.name} monthly service subscription`,
        billing_cycles: [{
          frequency: { interval_unit: 'MONTH', interval_count: 1 },
          tenure_type: 'REGULAR', sequence: 1, total_cycles: 0,
          pricing_scheme: { fixed_price: { value: amount, currency_code: quote.currency } },
        }],
        payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 3 },
      },
    });
    if (!created.id) throw new Error('PayPal did not return a billing plan ID');
    await paypal(`/v1/billing/plans/${created.id}/activate`, { method: 'POST', requestId: `dgp-activate-${requestId}` });
    providerPlanId = created.id;
  }
  if (!providerPlanId) throw new Error('The provider did not return a billing plan ID');
  const saved = paymentStore.saveProviderPlan({
    provider, planKey: plan.key, currency: quote.currency, amountMinor: quote.amount,
    rate: quote.rate, rateDate: quote.rateDate, providerPlanId,
  });
  return saved.provider_plan_id;
  })();
  providerPlanProvisioning.set(cacheKey, creating);
  try {
    return await creating;
  } finally {
    providerPlanProvisioning.delete(cacheKey);
  }
};

export const paymentQuote = handle(async (body) => {
  const quote = await quoteBody(body);
  return {
    plan: { key: quote.plan.key, name: quote.plan.name, baseCurrency: quote.plan.baseCurrency, baseAmount: quote.plan.baseAmount },
    provider: quote.provider, amount: quote.amount, currency: quote.currency,
    rate: quote.rate, rateDate: quote.rateDate, quoteToken: quote.quoteToken,
    subscriptionEnabled: quote.subscriptionEnabled,
  };
});

export const provisionSubscriptionPlans = async () => {
  const report = [];
  for (const plan of listPlans()) {
    for (const provider of ['razorpay', 'paypal']) {
      if (!isProviderEnabled(provider)) continue;
      const quote = await priceForProvider(plan, provider);
      const providerPlanId = await ensureProviderPlan(provider, plan, quote, randomUUID());
      report.push({ planKey: plan.key, provider, currency: quote.currency, amount: quote.amount, providerPlanId });
    }
  }
  return report;
};

export const startSubscription = handle(async (body) => {
  const provider = body.provider;
  if (!['razorpay', 'paypal'].includes(provider) || !isProviderEnabled(provider)) {
    throw fail(503, 'Monthly subscriptions are not enabled for this provider yet. Please choose Pay once or contact support.');
  }
  if (body.autopayConsent !== true) throw fail(400, 'Please confirm monthly autopay before continuing.');
  const requestId = String(body.requestId || '');
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) throw fail(400, 'Invalid checkout request');
  const plan = getPlan(body.planKey);
  if (!plan) throw fail(400, 'This plan is not available');
  const customer = customerInput(body);
  const quote = readQuoteToken(body.quoteToken, provider, plan.key);
  const previous = paymentStore.findByRequestId(requestId);
  if (previous) {
    if (previous.provider !== provider || previous.plan_key !== plan.key || previous.email !== customer.email) {
      throw fail(409, 'This checkout request was already used. Refresh the page and try again.');
    }
    if (!previous.provider_subscription_id) {
      throw fail(409, 'This subscription request is still being processed. Please check your email before trying again.');
    }
    if (provider === 'razorpay') {
      return { provider, key: env('RAZORPAY_KEY_ID'), subscriptionId: previous.provider_subscription_id, state: 'pending' };
    }
    const existing = await paypal(`/v1/billing/subscriptions/${previous.provider_subscription_id}`);
    const approvalUrl = existing.links?.find((link) => link.rel === 'approve')?.href;
    if (!approvalUrl) throw fail(409, 'This PayPal subscription is already awaiting approval. Check your email or refresh the checkout.');
    return { provider, approvalUrl, state: 'pending' };
  }
  const providerPlanId = await ensureProviderPlan(provider, plan, quote, requestId);
  const id = randomUUID();
  const checkoutState = randomBytes(32).toString('base64url');
  const manageToken = randomBytes(32).toString('base64url');
  paymentStore.createSubscription({
    id, requestId, provider, planKey: plan.key, name: customer.name, email: customer.email,
    currency: quote.currency, amount: quote.amount, rate: quote.rate, rateDate: quote.rateDate,
    providerPlanId, checkoutState, manageToken, consentedAt: new Date().toISOString(),
    consentVersion: 'monthly-autopay-v1',
  });

  let providerSubscriptionId;
  let providerStatus;
  let approvalUrl;
  if (provider === 'razorpay') {
    const created = await razorpay().subscriptions.create({
      plan_id: providerPlanId,
      total_count: 1200,
      customer_notify: true,
      notes: { dgp_subscription_id: id, plan_key: plan.key, quote_currency: quote.currency, quote_amount: String(quote.amount) },
    });
    providerSubscriptionId = created.id;
    providerStatus = created.status || 'created';
  } else {
    const frontend = env('CLIENT_URL').split(',')[0].trim().replace(/\/+$/, '');
    const stateUrl = new URL('/payment', frontend);
    stateUrl.searchParams.set('plan', plan.key);
    stateUrl.searchParams.set('billing', 'subscription');
    stateUrl.searchParams.set('paypal', 'return');
    stateUrl.searchParams.set('state', checkoutState);
    const cancelUrl = new URL(stateUrl);
    cancelUrl.searchParams.set('paypal', 'cancel');
    const created = await paypal('/v1/billing/subscriptions', {
      method: 'POST', requestId,
      body: {
        plan_id: providerPlanId,
        quantity: '1',
        subscriber: { name: { given_name: customer.name.slice(0, 80) }, email_address: customer.email },
        custom_id: id,
        application_context: {
          brand_name: 'Digital Growth Partner', shipping_preference: 'NO_SHIPPING',
          user_action: 'SUBSCRIBE_NOW', return_url: stateUrl.toString(), cancel_url: cancelUrl.toString(),
        },
      },
    });
    providerSubscriptionId = created.id;
    providerStatus = created.status || 'APPROVAL_PENDING';
    approvalUrl = created.links?.find((link) => link.rel === 'approve')?.href;
    if (!approvalUrl) throw new Error('PayPal returned no subscription approval link');
  }
  paymentStore.setProviderSubscription(id, providerSubscriptionId, providerStatus);

  const manageUrl = new URL('/payment', env('CLIENT_URL').split(',')[0].trim());
  manageUrl.hash = `manage=${manageToken}`;
  try {
    await send(customer.email, `Your ${plan.name} monthly subscription`, [
      `Plan: ${plan.name}`,
      `Monthly amount: ${quote.currency} ${(quote.amount / 100).toFixed(2)}`,
      `Billing provider: ${provider === 'paypal' ? 'PayPal' : 'Razorpay'}`,
      'Automatic monthly payments continue until you cancel.',
      `Manage or cancel: ${manageUrl.toString()}`,
    ]);
  } catch (error) {
    console.error('Subscription management email could not be sent:', error.message);
    try {
      if (provider === 'razorpay') await razorpay().subscriptions.cancel(providerSubscriptionId, false);
      else await paypal(`/v1/billing/subscriptions/${providerSubscriptionId}/cancel`, {
        method: 'POST', body: { reason: 'Subscription management email could not be delivered' },
      });
      paymentStore.updateSubscription(provider, providerSubscriptionId, 'cancelled', 'management_email_failed');
    } catch (cancelError) {
      console.error('Subscription cleanup after management email failure:', cancelError.message);
    }
    throw fail(502, 'We could not send the subscription management link, so checkout was stopped. Please retry or contact support.');
  }

  if (provider === 'razorpay') {
    return { provider, key: env('RAZORPAY_KEY_ID'), subscriptionId: providerSubscriptionId, state: 'pending' };
  }
  return { provider, approvalUrl, state: 'pending' };
});

export const confirmRazorpaySubscription = handle(async (body) => {
  const { razorpay_subscription_id: providerId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body;
  if (!providerId || !paymentId || !signature
    || !safeEqualHex(`${paymentId}|${providerId}`, signature, env('RAZORPAY_KEY_SECRET'))) {
    throw fail(400, 'Razorpay subscription signature is invalid');
  }
  const record = paymentStore.findByProviderSubscription('razorpay', providerId);
  if (!record) throw fail(404, 'Subscription checkout was not found');
  const [subscription, payment] = await Promise.all([
    razorpay().subscriptions.fetch(providerId),
    razorpay().payments.fetch(paymentId),
  ]);
  if (subscription.plan_id !== record.provider_plan_id || payment.subscription_id !== providerId
    || !['captured', 'authorized'].includes(payment.status)) {
    throw fail(400, 'Razorpay subscription payment could not be verified');
  }
  const status = subscription.status === 'active' ? 'active' : 'pending';
  paymentStore.updateSubscription('razorpay', providerId, status, subscription.status);
  return { state: status === 'active' ? 'paid' : 'pending' };
});

export const confirmPayPalSubscription = handle(async (body) => {
  const record = paymentStore.findByCheckoutState(body.state || '');
  if (!record || record.provider !== 'paypal' || !record.provider_subscription_id) {
    throw fail(404, 'PayPal subscription checkout was not found');
  }
  const subscription = await paypal(`/v1/billing/subscriptions/${record.provider_subscription_id}`);
  if (subscription.plan_id !== record.provider_plan_id
    || String(subscription.subscriber?.email_address || '').toLowerCase() !== record.email) {
    throw fail(400, 'PayPal subscription does not match this checkout');
  }
  const status = subscription.status === 'ACTIVE' ? 'active' : subscription.status.toLowerCase();
  paymentStore.updateSubscription('paypal', record.provider_subscription_id, status, subscription.status);
  return { state: status === 'active' ? 'paid' : 'pending' };
});

export const manageSubscription = handle(async (body) => {
  const record = paymentStore.findByManageToken(body.token || '');
  if (!record) throw fail(404, 'Subscription management link is invalid or expired');
  return {
    planName: getPlan(record.plan_key)?.name || record.plan_key,
    provider: record.provider, currency: record.currency, amount: record.amount_minor,
    status: record.status, providerStatus: record.provider_status,
    canCancel: !['cancelled', 'cancel_scheduled', 'canceled', 'expired', 'completed'].includes(record.status),
  };
});

export const cancelSubscription = handle(async (body) => {
  const record = paymentStore.findByManageToken(body.token || '');
  if (!record) throw fail(404, 'Subscription management link is invalid or expired');
  if (['cancelled', 'canceled', 'expired', 'completed'].includes(record.status)) return { state: 'cancelled' };
  if (record.status === 'cancel_scheduled') return { state: 'cancel_scheduled' };
  if (!record.provider_subscription_id) throw fail(409, 'Subscription approval is still pending. Try again after approval.');
  if (record.provider === 'razorpay') {
    await razorpay().subscriptions.cancel(record.provider_subscription_id, true);
    paymentStore.updateSubscription('razorpay', record.provider_subscription_id, 'cancel_scheduled', 'cancel_at_cycle_end');
  } else {
    await paypal(`/v1/billing/subscriptions/${record.provider_subscription_id}/cancel`, {
      method: 'POST', body: { reason: 'Customer requested cancellation' },
    });
    paymentStore.updateSubscription('paypal', record.provider_subscription_id, 'cancelled', 'CANCELLED');
  }
  return { state: record.provider === 'razorpay' ? 'cancel_scheduled' : 'cancelled' };
});

export const subscriptionWebhookStore = paymentStore;
