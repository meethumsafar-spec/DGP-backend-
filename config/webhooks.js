// Compatibility re-export for older imports. The active one-time payment webhook
// handlers live in controllers/webhooks.js; recurring subscription events are disabled.
export { razorpayWebhook, paypalWebhook } from '../controllers/webhooks.js';
