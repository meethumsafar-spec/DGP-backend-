import 'dotenv/config';
import { provisionSubscriptionPlans } from '../controllers/subscriptionController.js';

const isLive = process.env.PAYPAL_ENV === 'live'
  || String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_');

if (isLive && process.env.ALLOW_LIVE_PLAN_PROVISIONING !== 'YES') {
  throw new Error('Live billing plan provisioning is blocked. Set ALLOW_LIVE_PLAN_PROVISIONING=YES only after reviewing the plan list.');
}

try {
  const plans = await provisionSubscriptionPlans();
  if (!plans.length) throw new Error('No providers are enabled. Set SUBSCRIPTIONS_ENABLED and provider subscription flags first.');
  for (const plan of plans) {
    console.log(`${plan.provider} ${plan.planKey}: ${plan.currency} ${plan.amount} -> ${plan.providerPlanId}`);
  }
} catch (error) {
  console.error('Payment plan provisioning failed:', error.message);
  process.exitCode = 1;
}
