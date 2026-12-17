import crypto from 'crypto';
import Razorpay from 'razorpay';

export const env = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env ${name}`);
  return value;
};

export const razorpay = () =>
  new Razorpay({ key_id: env('RAZORPAY_KEY_ID'), key_secret: env('RAZORPAY_KEY_SECRET') });

export const safeEqualHex = (data, signature, secret) => {
  if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac('sha256', secret).update(data).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'));
};

const paypalBase = () => {
  const mode = env('PAYPAL_ENV');
  if (!['sandbox', 'live'].includes(mode)) throw new Error('Invalid PAYPAL_ENV');
  return mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
};

let token;
let tokenExpiry = 0;
const accessToken = async () => {
  if (Date.now() < tokenExpiry) return token;
  const auth = Buffer.from(`${env('PAYPAL_CLIENT_ID')}:${env('PAYPAL_CLIENT_SECRET')}`).toString('base64');
  const res = await fetch(`${paypalBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error('PayPal authentication failed');
  token = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return token;
};

export const paypal = async (path, { method = 'GET', body, raw, requestId } = {}) => {
  const res = await fetch(`${paypalBase()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(requestId && { 'PayPal-Request-Id': requestId }),
    },
    body: raw ?? (body && JSON.stringify(body)),
    signal: AbortSignal.timeout(10000),
  });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(`PayPal ${res.status} ${data.name || ''} (debug ${data.debug_id || '-'})`);
    error.issue = data.details?.[0]?.issue;
    throw error;
  }
  return data;
};

// Subscription management tokens are not used while recurring payments are disabled.
