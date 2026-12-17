/*
 * Previous provider-specific catalog. Kept commented for reference while one-time
 * checkout now converts each listed base price to the selected provider's currency.
 * const rzp = (amount) => ({ provider: 'razorpay', currency: 'INR', amount });
 * const pp = (amount) => ({ provider: 'paypal', currency: 'USD', amount });
 * const plans = {
 *   seo: { name: 'SEO', ...rzp(999900) },
 *   email_marketing: { name: 'Email Marketing', ...rzp(899900) },
 *   starter_growth: { name: 'Starter Growth', ...pp(29900) },
 *   business_growth: { name: 'Business Growth', ...pp(49900) },
 *   business_scale: { name: 'Business Scale', ...pp(89900) },
 * };
 */

// The browser sends only a plan key; amounts and base currencies remain server-owned.
// Base amounts use minor units: paise for INR and cents for USD.
const plans = {
  seo: { name: 'SEO', baseCurrency: 'INR', baseAmount: 999900, interval: 'monthly' },
  email_marketing: { name: 'Email Marketing', baseCurrency: 'INR', baseAmount: 899900, interval: 'monthly' },
  starter_growth: { name: 'Starter Growth', baseCurrency: 'USD', baseAmount: 29900, interval: 'monthly' },
  business_growth: { name: 'Business Growth', baseCurrency: 'USD', baseAmount: 49900, interval: 'monthly' },
  business_scale: { name: 'Business Scale', baseCurrency: 'USD', baseAmount: 89900, interval: 'monthly' },
};

export const getPlan = (key) =>
  typeof key === 'string' && Object.hasOwn(plans, key) ? { key, ...plans[key] } : null;

export const listPlans = () => Object.entries(plans).map(([key, plan]) => ({ key, ...plan }));
