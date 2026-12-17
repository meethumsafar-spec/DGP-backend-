import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const backendDir = path.dirname(fileURLToPath(import.meta.url));
const databasePath = process.env.PAYMENT_DB_PATH || path.join(backendDir, '..', 'data', 'payments.sqlite');
let db;
const getDb = () => {
  if (db) return db;
  mkdirSync(path.dirname(databasePath), { recursive: true });
  db = new DatabaseSync(databasePath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 30000;');
  db.exec(`
  CREATE TABLE IF NOT EXISTS payment_provider_products (
    provider TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS payment_provider_plans (
    id INTEGER PRIMARY KEY,
    provider TEXT NOT NULL,
    plan_key TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount_minor INTEGER NOT NULL,
    rate REAL NOT NULL,
    rate_date TEXT,
    provider_plan_id TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, plan_key, currency, amount_minor)
  );
  CREATE TABLE IF NOT EXISTS payment_subscriptions (
    id TEXT PRIMARY KEY,
    request_id TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL,
    plan_key TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount_minor INTEGER NOT NULL,
    rate REAL NOT NULL,
    rate_date TEXT,
    provider_plan_id TEXT NOT NULL,
    provider_subscription_id TEXT UNIQUE,
    status TEXT NOT NULL,
    checkout_state_hash TEXT NOT NULL UNIQUE,
    manage_token_hash TEXT NOT NULL UNIQUE,
    consented_at TEXT NOT NULL,
    consent_version TEXT NOT NULL,
    provider_status TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_billing_at TEXT,
    cancelled_at TEXT
  );
  CREATE TABLE IF NOT EXISTS payment_webhook_events (
    provider TEXT NOT NULL,
    event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    entity_id TEXT,
    status TEXT NOT NULL DEFAULT 'received',
    received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at TEXT,
    PRIMARY KEY(provider, event_id)
  );
  CREATE TABLE IF NOT EXISTS payment_notifications (
    notification_key TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'pending',
    attempted_at TEXT,
    sent_at TEXT
  );
  CREATE TABLE IF NOT EXISTS payment_subscription_charges (
    provider TEXT NOT NULL,
    payment_id TEXT NOT NULL,
    subscription_id TEXT NOT NULL,
    amount_minor INTEGER NOT NULL,
    currency TEXT NOT NULL,
    receipt_status TEXT NOT NULL DEFAULT 'pending',
    receipt_attempted_at TEXT,
    customer_receipt_status TEXT NOT NULL DEFAULT 'pending',
    customer_receipt_attempted_at TEXT,
    admin_receipt_status TEXT NOT NULL DEFAULT 'pending',
    admin_receipt_attempted_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(provider, payment_id),
    FOREIGN KEY(subscription_id) REFERENCES payment_subscriptions(id)
  );
`);
  return db;
};

const hashToken = (value) => createHash('sha256').update(value).digest('hex');

export const paymentStore = {
  getProviderPlan(provider, planKey, currency, amountMinor) {
    return getDb().prepare(`SELECT * FROM payment_provider_plans
      WHERE provider = ? AND plan_key = ? AND currency = ? AND amount_minor = ?`)
      .get(provider, planKey, currency, amountMinor);
  },
  getProviderProduct(provider) {
    return getDb().prepare('SELECT product_id FROM payment_provider_products WHERE provider = ?').get(provider)?.product_id || null;
  },
  saveProviderProduct(provider, productId) {
    getDb().prepare(`INSERT INTO payment_provider_products(provider, product_id) VALUES(?, ?)
      ON CONFLICT(provider) DO UPDATE SET product_id = excluded.product_id`).run(provider, productId);
  },
  saveProviderPlan({ provider, planKey, currency, amountMinor, rate, rateDate, providerPlanId }) {
    getDb().prepare(`INSERT INTO payment_provider_plans
      (provider, plan_key, currency, amount_minor, rate, rate_date, provider_plan_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(provider, plan_key, currency, amount_minor) DO NOTHING`)
      .run(provider, planKey, currency, amountMinor, rate, rateDate, providerPlanId);
    return this.getProviderPlan(provider, planKey, currency, amountMinor);
  },
  withPlanProvisionLock(task) {
    const connection = getDb();
    connection.exec('BEGIN IMMEDIATE');
    try {
      const result = task();
      if (result && typeof result.then === 'function') {
        return result.then((value) => { connection.exec('COMMIT'); return value; }, (error) => {
          connection.exec('ROLLBACK');
          throw error;
        });
      }
      connection.exec('COMMIT');
      return result;
    } catch (error) {
      connection.exec('ROLLBACK');
      throw error;
    }
  },
  createSubscription(record) {
    getDb().prepare(`INSERT INTO payment_subscriptions
      (id, request_id, provider, plan_key, name, email, currency, amount_minor, rate, rate_date,
       provider_plan_id, status, checkout_state_hash, manage_token_hash, consented_at, consent_version)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'creating', ?, ?, ?, ?)`)
      .run(record.id, record.requestId, record.provider, record.planKey, record.name, record.email, record.currency,
        record.amount, record.rate, record.rateDate, record.providerPlanId,
        hashToken(record.checkoutState), hashToken(record.manageToken), record.consentedAt, record.consentVersion);
  },
  findByRequestId(requestId) {
    return getDb().prepare('SELECT * FROM payment_subscriptions WHERE request_id = ?').get(requestId);
  },
  setProviderSubscription(id, providerSubscriptionId, providerStatus) {
    getDb().prepare(`UPDATE payment_subscriptions SET provider_subscription_id = ?, provider_status = ?,
      status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(providerSubscriptionId, providerStatus, providerStatus.toLowerCase(), id);
  },
  findByCheckoutState(state) {
    return getDb().prepare('SELECT * FROM payment_subscriptions WHERE checkout_state_hash = ?').get(hashToken(state));
  },
  findByProviderSubscription(provider, id) {
    return getDb().prepare('SELECT * FROM payment_subscriptions WHERE provider = ? AND provider_subscription_id = ?').get(provider, id);
  },
  findByManageToken(token) {
    return getDb().prepare('SELECT * FROM payment_subscriptions WHERE manage_token_hash = ?').get(hashToken(token));
  },
  updateSubscription(provider, providerSubscriptionId, status, providerStatus = status) {
    getDb().prepare(`UPDATE payment_subscriptions SET status = ?, provider_status = ?, updated_at = CURRENT_TIMESTAMP,
      cancelled_at = CASE WHEN ? IN ('cancelled', 'canceled', 'expired', 'completed') THEN CURRENT_TIMESTAMP ELSE cancelled_at END
      WHERE provider = ? AND provider_subscription_id = ?`)
      .run(status, providerStatus, status, provider, providerSubscriptionId);
  },
  recordCharge({ provider, paymentId, subscriptionId, amount, currency }) {
    const result = getDb().prepare(`INSERT INTO payment_subscription_charges
      (provider, payment_id, subscription_id, amount_minor, currency) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(provider, payment_id) DO NOTHING`).run(provider, paymentId, subscriptionId, amount, currency);
    return { fresh: result.changes === 1 };
  },
  claimChargeReceipt(provider, paymentId, recipient) {
    if (!['customer', 'admin'].includes(recipient)) throw new Error('Invalid receipt recipient');
    const status = `${recipient}_receipt_status`;
    const attempted = `${recipient}_receipt_attempted_at`;
    const result = getDb().prepare(`UPDATE payment_subscription_charges SET ${status} = 'sending',
      ${attempted} = CURRENT_TIMESTAMP WHERE provider = ? AND payment_id = ?
      AND (${status} = 'pending' OR (${status} = 'sending' AND ${attempted} < datetime('now', '-10 minutes')))`)
      .run(provider, paymentId);
    return result.changes === 1;
  },
  markChargeReceiptSent(provider, paymentId, recipient) {
    if (!['customer', 'admin'].includes(recipient)) throw new Error('Invalid receipt recipient');
    getDb().prepare(`UPDATE payment_subscription_charges SET ${recipient}_receipt_status = 'sent'
      WHERE provider = ? AND payment_id = ?`).run(provider, paymentId);
  },
  resetChargeReceipt(provider, paymentId, recipient) {
    if (!['customer', 'admin'].includes(recipient)) throw new Error('Invalid receipt recipient');
    getDb().prepare(`UPDATE payment_subscription_charges SET ${recipient}_receipt_status = 'pending',
      ${recipient}_receipt_attempted_at = NULL WHERE provider = ? AND payment_id = ?
      AND ${recipient}_receipt_status = 'sending'`).run(provider, paymentId);
  },
  recordWebhook({ provider, eventId, eventType, entityId }) {
    const result = getDb().prepare(`INSERT INTO payment_webhook_events(provider, event_id, event_type, entity_id)
      VALUES (?, ?, ?, ?) ON CONFLICT(provider, event_id) DO NOTHING`)
      .run(provider, eventId, eventType, entityId);
    if (result.changes) {
      getDb().prepare(`UPDATE payment_webhook_events SET status = 'processing'
        WHERE provider = ? AND event_id = ?`).run(provider, eventId);
      return { fresh: true, processed: false, claimed: true };
    }
    const existing = getDb().prepare('SELECT status FROM payment_webhook_events WHERE provider = ? AND event_id = ?')
      .get(provider, eventId);
    if (existing?.status === 'processed') return { fresh: false, processed: true, claimed: false };
    const claim = getDb().prepare(`UPDATE payment_webhook_events SET status = 'processing'
      WHERE provider = ? AND event_id = ? AND (status = 'received'
        OR (status = 'processing' AND received_at < datetime('now', '-10 minutes')))`)
      .run(provider, eventId);
    return { fresh: false, processed: false, claimed: claim.changes === 1 };
  },
  releaseWebhook(provider, eventId) {
    getDb().prepare(`UPDATE payment_webhook_events SET status = 'received'
      WHERE provider = ? AND event_id = ? AND status = 'processing'`).run(provider, eventId);
  },
  markWebhookProcessed(provider, eventId) {
    getDb().prepare(`UPDATE payment_webhook_events SET status = 'processed', processed_at = CURRENT_TIMESTAMP
      WHERE provider = ? AND event_id = ?`).run(provider, eventId);
  },
  claimNotification(notificationKey) {
    const connection = getDb();
    connection.prepare(`INSERT INTO payment_notifications(notification_key) VALUES(?)
      ON CONFLICT(notification_key) DO NOTHING`).run(notificationKey);
    const result = connection.prepare(`UPDATE payment_notifications SET status = 'sending', attempted_at = CURRENT_TIMESTAMP
      WHERE notification_key = ? AND (status = 'pending' OR (status = 'sending' AND attempted_at < datetime('now', '-10 minutes')))`)
      .run(notificationKey);
    return result.changes === 1;
  },
  markNotificationSent(notificationKey) {
    getDb().prepare(`UPDATE payment_notifications SET status = 'sent', sent_at = CURRENT_TIMESTAMP
      WHERE notification_key = ?`).run(notificationKey);
  },
  resetNotification(notificationKey) {
    getDb().prepare(`UPDATE payment_notifications SET status = 'pending', attempted_at = NULL
      WHERE notification_key = ? AND status = 'sending'`).run(notificationKey);
  },
  providerPlans(provider) {
    return getDb().prepare('SELECT * FROM payment_provider_plans WHERE provider = ? ORDER BY plan_key, amount_minor').all(provider);
  },
};

export const tokenHash = hashToken;
