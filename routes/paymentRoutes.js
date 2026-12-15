// import express from 'express';
// import {
//   // Razorpay
//   createOrder,
//   verifyPayment,
//   // PayPal
//   createPayPalOrder,
//   capturePayPalOrder,
//   verifyPayPalWebhook,
// } from '../controllers/paymentController.js';

// const router = express.Router();

// /* ============================================================
//    RAZORPAY ROUTES
//    ============================================================ */

// /**
//  * POST /payment/create-order
//  * Body: { amount: number (paise), currency?: "INR" }
//  * Creates a Razorpay order and returns { id, amount, currency, key }
//  */
// router.post('/create-order', createOrder);

// /**
//  * POST /payment/verify-payment
//  * Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
//  * Verifies the HMAC signature and returns { success, message, payment_id }
//  */
// router.post('/verify-payment', verifyPayment);

// /* ============================================================
//    PAYPAL ROUTES
//    ============================================================ */

// /**
//  * POST /payment/paypal/create-order
//  * Body: { amount: number (decimal), currency?: "USD", name?, email? }
//  * Creates a PayPal order and returns { id, status }
//  */
// router.post('/paypal/create-order', createPayPalOrder);

// /**
//  * POST /payment/paypal/capture-order
//  * Body: { orderId: string }
//  * Captures an approved PayPal order and returns capture details
//  */
// router.post('/paypal/capture-order', capturePayPalOrder);

// /**
//  * POST /payment/paypal/webhook
//  * Headers: paypal-auth-algo, paypal-cert-url, paypal-transmission-id,
//  *          paypal-transmission-sig, paypal-transmission-time
//  * Body: raw PayPal webhook event JSON
//  * Verifies the webhook signature via PayPal's API
//  */
// router.post('/paypal/webhook', verifyPayPalWebhook);

// export default router;








import express from 'express';

import {
  createOrder,
  verifyPayment,
  createPayPalOrder,
  capturePayPalOrder,
  verifyPayPalWebhook,
} from '../controllers/paymentController.js';

const router = express.Router();

// Razorpay
router.post('/create-order', createOrder);
router.post('/verify-payment', verifyPayment);

// PayPal
router.post('/paypal/create-order', createPayPalOrder);
router.post('/paypal/capture-order', capturePayPalOrder);
router.post('/paypal/webhook', verifyPayPalWebhook);

export default router;