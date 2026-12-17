import crypto from 'node:crypto';
import { getPlan } from './paymentCatalog.js';
import { env, razorpay, paypal, safeEqualHex } from './providers.js';
import { send, money } from './mailer.js';
import { paymentStore } from './paymentStore.js';

// Legacy in-process set kept as a fallback reference; durable claims are authoritative below.
const sent = new Set();
const sendOnce = async (key, task) => {
  if (sent.has(key)) return;
  if (!paymentStore.claimNotification(key)) return;
  try {
    await task();
    paymentStore.markNotificationSent(key);
    sent.add(key);
  } catch (error) {
    paymentStore.resetNotification(key);
    throw error;
  }
};

const invoice = async ({ id, plan, amount, currency, email, provider }) => {
  if (!email) throw new Error(`Payment ${id} has no customer email in its order details`);
  const details = [
    `Invoice: ${id}`,
    `Date: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
    `Customer: ${email}`,
    `Plan: ${plan.name} (one-time payment)`,
    `Paid: ${money(amount, currency)}`,
    `Method: ${provider}`,
  ];
  await sendOnce(`${id}:customer`, () => send(email, `Payment receipt ${id}: ${plan.name}`, details, id));
  await sendOnce(`${id}:admin`, () => send(env('ADMIN_EMAIL'), `Payment received ${id}: ${plan.name}`, details, id));
};

const reportMismatch = async (provider, id) => {
  await sendOnce(`mismatch:${provider}:${id}`, () => send(
    env('ADMIN_EMAIL'), 'Payment requires review', [`${provider} payment ${id} did not match the server payment catalog.`],
  ));
};

const processWebhookOnce = async (provider, eventId, eventType, entityId, task) => {
  const claim = paymentStore.recordWebhook({ provider, eventId, eventType, entityId });
  if (claim.processed) return;
  if (!claim.claimed) throw new Error('Duplicate webhook is still being processed');
  try {
    await task();
    paymentStore.markWebhookProcessed(provider, eventId);
  } catch (error) {
    paymentStore.releaseWebhook(provider, eventId);
    throw error;
  }
};

const subscriptionInvoice = async (record, paymentId, amount, currency, provider) => {
  if (amount !== record.amount_minor || currency !== record.currency) {
    throw new Error(`${provider} subscription charge does not match its stored plan quote`);
  }
  paymentStore.recordCharge({ provider, paymentId, subscriptionId: record.id, amount, currency });
  const lines = [
    `Payment: ${paymentId}`,
    `Plan: ${getPlan(record.plan_key)?.name || record.plan_key} (monthly subscription)`,
    `Paid: ${money(amount, currency)}`,
    `Method: ${provider === 'razorpay' ? 'Razorpay' : 'PayPal'}`,
  ];
  for (const [recipient, address, subject] of [
    ['customer', record.email, `Monthly payment receipt ${paymentId}`],
    ['admin', env('ADMIN_EMAIL'), `Subscription payment received ${paymentId}`],
  ]) {
    if (!paymentStore.claimChargeReceipt(provider, paymentId, recipient)) continue;
    try {
      await send(address, subject, lines, recipient === 'customer' ? paymentId : undefined);
      paymentStore.markChargeReceiptSent(provider, paymentId, recipient);
    } catch (error) {
      paymentStore.resetChargeReceipt(provider, paymentId, recipient);
      console.error('Subscription receipt email:', error.message);
      throw error;
    }
  }
};

const razorpaySubscriptionEvent = async (event, eventId) => {
  const entity = event.payload?.subscription?.entity;
  const providerId = entity?.id;
  if (!providerId) throw new Error('Razorpay subscription event has no subscription ID');
  return processWebhookOnce('razorpay', eventId, event.event, providerId, async () => {
  const record = paymentStore.findByProviderSubscription('razorpay', providerId);
  if (!record) throw new Error('Razorpay subscription event is not linked to a local checkout');
  const subscription = await razorpay().subscriptions.fetch(providerId);
  if (subscription.plan_id !== record.provider_plan_id) throw new Error('Razorpay subscription plan ID mismatch');
  const states = {
    'subscription.authenticated': 'authenticated',
    'subscription.activated': 'active',
    'subscription.pending': 'past_due',
    'subscription.halted': 'halted',
    'subscription.cancelled': 'cancelled',
    'subscription.completed': 'completed',
    'subscription.paused': 'paused',
    'subscription.resumed': 'active',
  };
  const normalized = states[event.event];
  if (normalized) paymentStore.updateSubscription('razorpay', providerId, normalized, subscription.status);

  if (event.event === 'subscription.charged') {
    const paymentEntity = event.payload?.payment?.entity;
    if (!paymentEntity?.id) throw new Error('Razorpay subscription charge event has no payment ID');
    const payment = await razorpay().payments.fetch(paymentEntity.id);
    if (payment.subscription_id !== providerId || payment.status !== 'captured') {
      throw new Error('Razorpay recurring payment was not captured for this subscription');
    }
    await subscriptionInvoice(record, payment.id, payment.amount, payment.currency, 'razorpay');
  } else if (event.event === 'subscription.activated') {
    await send(record.email, `Subscription active: ${getPlan(record.plan_key)?.name || record.plan_key}`, [
      'Your monthly subscription is active.',
      `Monthly amount: ${money(record.amount_minor, record.currency)}`,
      'You can manage or cancel it using the link previously sent to your email.',
    ]);
  } else if (event.event === 'subscription.pending' || event.event === 'subscription.halted') {
    await send(record.email, 'Action needed for your monthly subscription', [
      `Plan: ${getPlan(record.plan_key)?.name || record.plan_key}`,
      'The provider could not complete a recurring payment. Follow the provider instructions to update or approve your payment method.',
      'If the subscription is halted, contact our team to resume service.',
    ]);
  } else if (event.event === 'subscription.cancelled' || event.event === 'subscription.completed') {
    await send(record.email, `Subscription ${normalized}`, [
      `Plan: ${getPlan(record.plan_key)?.name || record.plan_key}`,
      `Provider status: ${subscription.status}`,
    ]);
  }
  });
};

const paypalSubscriptionEvent = async (event) => {
  const type = event.event_type;
  const resource = event.resource || {};
  const providerId = type === 'PAYMENT.SALE.COMPLETED' || type === 'PAYMENT.SALE.REFUNDED' || type === 'PAYMENT.SALE.REVERSED'
    ? resource.billing_agreement_id
    : resource.id;
  if (!providerId) throw new Error('PayPal subscription event has no subscription ID');
  return processWebhookOnce('paypal', event.id, type, providerId, async () => {
  const record = paymentStore.findByProviderSubscription('paypal', providerId);
  if (!record) throw new Error('PayPal subscription event is not linked to a local checkout');
  const subscription = await paypal(`/v1/billing/subscriptions/${providerId}`);
  if (subscription.plan_id !== record.provider_plan_id
    || String(subscription.subscriber?.email_address || '').toLowerCase() !== record.email) {
    throw new Error('PayPal subscription details do not match the stored checkout');
  }
  const states = {
    'BILLING.SUBSCRIPTION.CREATED': 'pending',
    'BILLING.SUBSCRIPTION.ACTIVATED': 'active',
    'BILLING.SUBSCRIPTION.UPDATED': String(subscription.status || '').toLowerCase(),
    'BILLING.SUBSCRIPTION.PAYMENT.FAILED': 'past_due',
    'BILLING.SUBSCRIPTION.SUSPENDED': 'suspended',
    'BILLING.SUBSCRIPTION.CANCELLED': 'cancelled',
    'BILLING.SUBSCRIPTION.EXPIRED': 'expired',
  };
  if (states[type]) paymentStore.updateSubscription('paypal', providerId, states[type], subscription.status);

  if (type === 'PAYMENT.SALE.COMPLETED') {
    const amount = Math.round(Number(resource.amount?.total || resource.amount?.value) * 100);
    const currency = resource.amount?.currency || resource.amount?.currency_code;
    await subscriptionInvoice(record, resource.id, amount, currency, 'paypal');
  } else if (type === 'BILLING.SUBSCRIPTION.ACTIVATED') {
    await send(record.email, `Subscription active: ${getPlan(record.plan_key)?.name || record.plan_key}`, [
      'Your monthly subscription is active.',
      `Monthly amount: ${money(record.amount_minor, record.currency)}`,
      'You can manage or cancel it using the link previously sent to your email.',
    ]);
  } else if (type === 'BILLING.SUBSCRIPTION.PAYMENT.FAILED'
    || type === 'BILLING.SUBSCRIPTION.SUSPENDED'
    || type === 'BILLING.SUBSCRIPTION.CANCELLED'
    || type === 'BILLING.SUBSCRIPTION.EXPIRED') {
    await send(record.email, `Subscription ${states[type]}`, [
      `Plan: ${getPlan(record.plan_key)?.name || record.plan_key}`,
      `Provider status: ${subscription.status}`,
      'Contact our team if you need help with your subscription.',
    ]);
  }
  });
};

const razorpayPayment = async (paymentId) => {
  const client = razorpay();
  const payment = await client.payments.fetch(paymentId);
  if (payment.status !== 'captured' || !payment.order_id) return;
  const order = await client.orders.fetch(payment.order_id);
  const plan = getPlan(order.notes?.plan_key);
  const expectedAmount = Number(order.notes?.payment_amount || plan?.baseAmount);
  const expectedCurrency = order.notes?.payment_currency || plan?.baseCurrency;
  if (order.notes?.kind !== 'one_time' || !plan || !Number.isSafeInteger(expectedAmount)
    || payment.amount !== expectedAmount || order.amount !== expectedAmount
    || payment.currency !== expectedCurrency || order.currency !== expectedCurrency
    || order.currency !== 'INR') {
    return reportMismatch('Razorpay', paymentId);
  }
  await invoice({ id: paymentId, plan, amount: payment.amount, currency: payment.currency,
    email: order.notes.email, provider: 'Razorpay' });
};

const paypalCapture = async (event) => {
  const resource = event.resource || {};
  // Read the server-created order to recover its plan/email and verify the converted total.
  const orderId = resource.supplementary_data?.related_ids?.order_id;
  if (!orderId) throw new Error('PayPal capture event has no related order ID');
  const order = await paypal(`/v2/checkout/orders/${orderId}`);
  const unit = order.purchase_units?.[0];
  const customId = unit?.custom_id || resource.custom_id;
  const [kind, planKey, email] = String(customId || '').split('|');
  const plan = getPlan(planKey);
  const amount = Math.round(Number(resource.amount?.value) * 100);
  const currency = resource.amount?.currency_code;
  const orderAmount = Math.round(Number(unit?.amount?.value) * 100);
  // Keep webhook handling compatible with existing same-currency USD orders.
  const legacyUsdOrder = !unit?.invoice_id && plan?.baseCurrency === 'USD' && orderAmount === plan.baseAmount;
  if (kind !== 'one' || !plan || !email || !unit
    || (!legacyUsdOrder && !/^DGP-[0-9a-f-]{36}-USD-(\d+)$/i.test(unit.invoice_id || ''))
    || amount !== orderAmount || currency !== unit.amount?.currency_code
    || currency !== 'USD' || (!legacyUsdOrder && Number(unit.invoice_id.split('-').at(-1)) !== orderAmount)) {
    return reportMismatch('PayPal', resource.id || event.id);
  }
  await invoice({ id: resource.id || event.id, plan, amount, currency, email, provider: 'PayPal' });
};

// Subscription webhook event handling is intentionally disabled with recurring checkout.
export const razorpayWebhook = async (req, res) => {
  try {
    const raw = req.body;
    if (!Buffer.isBuffer(raw) || !safeEqualHex(raw, req.get('x-razorpay-signature'), env('RAZORPAY_WEBHOOK_SECRET')))
      return res.sendStatus(400);
    const event = JSON.parse(raw);
    if (event.event?.startsWith('subscription.')) {
      const eventId = req.get('x-razorpay-event-id') || `body-${crypto.createHash('sha256').update(raw).digest('hex')}`;
      await razorpaySubscriptionEvent(event, eventId);
    } else if (event.event === 'payment.captured') {
      await razorpayPayment(event.payload?.payment?.entity?.id);
    }
    res.sendStatus(200);
  } catch (error) {
    console.error('Razorpay webhook:', error.message);
    res.sendStatus(500);
  }
};

export const paypalWebhook = async (req, res) => {
  try {
    const text = req.body.toString('utf8');
    const event = JSON.parse(text);
    const header = (name) => JSON.stringify(req.get(`paypal-${name}`) || '');
    // Verify PayPal's signature against the unchanged raw event before trusting any fields.
    const verification = await paypal('/v1/notifications/verify-webhook-signature', {
      method: 'POST',
      raw: `{"auth_algo":${header('auth-algo')},"cert_url":${header('cert-url')},"transmission_id":${header('transmission-id')},"transmission_sig":${header('transmission-sig')},"transmission_time":${header('transmission-time')},"webhook_id":${JSON.stringify(env('PAYPAL_WEBHOOK_ID'))},"webhook_event":${text}}`,
    });
    if (verification.verification_status !== 'SUCCESS') return res.sendStatus(400);
    if (event.event_type === 'PAYMENT.CAPTURE.COMPLETED') {
      await paypalCapture(event);
    } else if (event.event_type?.startsWith('BILLING.SUBSCRIPTION.')
      || event.event_type?.startsWith('PAYMENT.SALE.')) {
      await paypalSubscriptionEvent(event);
    }
    res.sendStatus(200);
  } catch (error) {
    console.error('PayPal webhook:', error.message);
    res.sendStatus(500);
  }
};
