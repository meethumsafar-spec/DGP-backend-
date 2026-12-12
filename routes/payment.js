import express from 'express';
import { createOrder, verifyPayment } from '../controllers/paymentController.js';

const router = express.Router();

// Create a new order (server-side API call)
router.post('/create-order', createOrder);

// Verify payment signature (mandatory before fulfilling order)
router.post('/verify-payment', verifyPayment);

export default router;