import express from 'express';
import rateLimit from 'express-rate-limit';

import {
  startRazorpay,
  verifyRazorpay,
  startPayPal,
  capturePayPal,
} from '../controllers/paymentController.js';
import { razorpayWebhook, paypalWebhook } from '../controllers/webhooks.js';
import {
  paymentQuote,
  startSubscription,
  confirmRazorpaySubscription,
  confirmPayPalSubscription,
  manageSubscription,
  cancelSubscription,
} from '../controllers/subscriptionController.js';

/* Browser routes: mounted at /api/v1/payment */
export const router = express.Router();

router.use(
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: 'Too many attempts. Please try again in a few minutes.' },
  })
);
router.use(express.json({ limit: '10kb' }));

// One-time Razorpay checkout: create a catalog-priced order, then verify its signature.
router.post('/razorpay/start', startRazorpay);
router.post('/razorpay/verify', verifyRazorpay);

// One-time PayPal checkout: create an order, then capture it after customer approval.
router.post('/paypal/start', startPayPal);
router.post('/paypal/capture', capturePayPal);
// Recurring subscription creation, status, and cancellation routes are intentionally disabled.
// Active billing-choice and subscription routes are added alongside the preserved one-time routes.
router.post('/quote', paymentQuote);
router.post('/subscriptions/start', startSubscription);
router.post('/subscriptions/razorpay/verify', confirmRazorpaySubscription);
router.post('/subscriptions/paypal/confirm', confirmPayPalSubscription);
router.post('/subscriptions/manage', manageSubscription);
router.post('/subscriptions/cancel', cancelSubscription);

/* Provider webhooks: mounted at /api/v1/payment/webhooks.
   The raw body is required for signature verification. */
export const webhooks = express.Router();

webhooks.use(express.raw({ type: 'application/json', limit: '200kb' }));
webhooks.post('/razorpay', razorpayWebhook);
webhooks.post('/paypal', paypalWebhook);
