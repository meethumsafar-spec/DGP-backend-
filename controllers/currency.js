// Reference rates update several times a day. Cache each currency pair briefly so
// a checkout doesn't depend on an FX API request for every order.
const RATE_TTL_MS = 6 * 60 * 60 * 1000;
const rateCache = new Map();
const rateRequests = new Map();

const getReferenceRate = async (from, to) => {
  const pair = `${from}:${to}`;
  const saved = rateCache.get(pair);
  if (saved && Date.now() - saved.fetchedAt < RATE_TTL_MS) return saved;
  if (rateRequests.has(pair)) return rateRequests.get(pair);

  const request = (async () => {
    const response = await fetch(`https://api.frankfurter.dev/v2/rate/${from}/${to}`, {
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json().catch(() => ({}));
    const rate = Number(data.rate);
    if (!response.ok || !Number.isFinite(rate) || rate <= 0 || data.base !== from || data.quote !== to) {
      throw new Error('The exchange rate is temporarily unavailable. Please try again.');
    }
    const result = { rate, rateDate: data.date, fetchedAt: Date.now() };
    rateCache.set(pair, result);
    return result;
  })().finally(() => rateRequests.delete(pair));

  rateRequests.set(pair, request);
  return request;
};

/** Convert a server-owned plan's minor-unit price to the selected provider currency. */
export const priceForProvider = async (plan, provider) => {
  const targetCurrency = provider === 'razorpay' ? 'INR' : provider === 'paypal' ? 'USD' : null;
  if (!targetCurrency) throw new Error('Unsupported payment provider');

  if (plan.baseCurrency === targetCurrency) {
    return { amount: plan.baseAmount, currency: targetCurrency, rate: 1, rateDate: null };
  }

  const { rate, rateDate } = await getReferenceRate(plan.baseCurrency, targetCurrency);
  // Both supported currencies use two decimal places; multiplying minor units
  // by the FX rate and rounding gives the nearest paise or cent.
  const amount = Math.round(plan.baseAmount * rate);
  if (!Number.isSafeInteger(amount) || amount < 1) throw new Error('Converted payment amount is invalid');
  return { amount, currency: targetCurrency, rate, rateDate };
};
