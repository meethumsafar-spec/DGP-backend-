// import crypto from 'crypto';
// import Razorpay from 'razorpay';
// import nodemailer from 'nodemailer';
// import PDFDocument from 'pdfkit';

// /* ============================================================
//    CONFIGURATION & SHARED HELPERS
// ============================================================ */

// const getRazorpay = () => {
//   const key_id = process.env.RAZORPAY_KEY_ID;
//   const key_secret = process.env.RAZORPAY_KEY_SECRET;

//   if (!key_id || !key_secret) {
//     throw new Error('Razorpay credentials are not configured');
//   }

//   return {
//     client: new Razorpay({ key_id, key_secret }),
//     key_id,
//   };
// };

// const getPayPalConfig = () => {
//   const clientId = process.env.PAYPAL_CLIENT_ID;
//   const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

//   if (!clientId || !clientSecret) {
//     throw new Error('PayPal credentials are not configured');
//   }

//   const environment = (process.env.PAYPAL_ENV || 'sandbox').toLowerCase();

//   if (!['sandbox', 'live'].includes(environment)) {
//     throw new Error('Invalid PAYPAL_ENV configuration');
//   }

//   return {
//     clientId,
//     clientSecret,
//     baseUrl:
//       environment === 'live'
//         ? 'https://api-m.paypal.com'
//         : 'https://api-m.sandbox.paypal.com',
//   };
// };

// const getPayPalRedirectUrls = (req) => {
//   const allowedOrigins = (process.env.CLIENT_URL || '')
//     .split(',')
//     .map((origin) => origin.trim())
//     .filter(Boolean);
//   const requestOrigin = req.get('origin');
//   const frontendOrigin = allowedOrigins.includes(requestOrigin)
//     ? requestOrigin
//     : allowedOrigins.find((origin) => origin.startsWith('https://')) ||
//       allowedOrigins[0];

//   if (!frontendOrigin || frontendOrigin === '*') {
//     throw new Error('A trusted frontend origin is required for PayPal checkout');
//   }

//   return {
//     returnUrl: new URL('/payment?paypal=return', frontendOrigin).toString(),
//     cancelUrl: new URL('/payment?paypal=cancel', frontendOrigin).toString(),
//   };
// };

// const isValidEmail = (email) => {
//   return (
//     typeof email === 'string' &&
//     /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
//   );
// };

// const escapeHtml = (value = '') => {
//   return String(value).replace(/[&<>"']/g, (char) => {
//     const entities = {
//       '&': '&amp;',
//       '<': '&lt;',
//       '>': '&gt;',
//       '"': '&quot;',
//       "'": '&#39;',
//     };

//     return entities[char];
//   });
// };

// const getErrorMessage = (error) =>
//   error?.message || 'Unexpected payment error';

// /* ============================================================
//    PAYPAL ACCESS TOKEN CACHE
// ============================================================ */

// let paypalToken = null;
// let paypalTokenExpiresAt = 0;
// let paypalTokenRequest = null;

// const getPayPalAccessToken = async () => {
//   if (paypalToken && Date.now() < paypalTokenExpiresAt) {
//     return paypalToken;
//   }

//   // Prevent simultaneous requests from fetching multiple tokens.
//   if (paypalTokenRequest) {
//     return paypalTokenRequest;
//   }

//   paypalTokenRequest = (async () => {
//     const { clientId, clientSecret, baseUrl } = getPayPalConfig();

//     const auth = Buffer.from(
//       `${clientId}:${clientSecret}`
//     ).toString('base64');

//     const response = await fetch(`${baseUrl}/v1/oauth2/token`, {
//       method: 'POST',
//       headers: {
//         Authorization: `Basic ${auth}`,
//         'Content-Type': 'application/x-www-form-urlencoded',
//       },
//       body: 'grant_type=client_credentials',
//     });

//     const data = await response.json();

//     if (!response.ok || !data.access_token) {
//       console.error('PayPal authentication failed:', {
//         status: response.status,
//         message: data?.error_description || data?.message,
//       });

//       throw new Error('Unable to authenticate with PayPal');
//     }

//     paypalToken = data.access_token;

//     const expiresIn = Number(data.expires_in) || 300;

//     // Refresh before expiry.
//     paypalTokenExpiresAt =
//       Date.now() + Math.max(expiresIn - 60, 30) * 1000;

//     return paypalToken;
//   })();

//   try {
//     return await paypalTokenRequest;
//   } finally {
//     paypalTokenRequest = null;
//   }
// };

// /* ============================================================
//    PDF RECEIPT GENERATOR
// ============================================================ */

// const generateReceiptPdf = ({
//   customerName = 'Customer',
//   customerEmail = '',
//   amount = 0,
//   currency = 'INR',
//   paymentId = '—',
//   orderId = '—',
//   provider = '—',
// }) => {
//   return new Promise((resolve, reject) => {
//     try {
//       const doc = new PDFDocument({
//         size: 'A4',
//         margin: 50,
//       });

//       const chunks = [];

//       doc.on('data', (chunk) => chunks.push(chunk));

//       doc.on('end', () => {
//         resolve(Buffer.concat(chunks));
//       });

//       doc.on('error', reject);

//       const amountStr = `${currency} ${Number(amount).toFixed(2)}`;

//       const dateStr = new Date().toLocaleString('en-IN', {
//         timeZone: 'Asia/Kolkata',
//         dateStyle: 'medium',
//         timeStyle: 'short',
//       });

//       const ORANGE = '#f26722';
//       const DARK = '#20201f';
//       const MUTED = '#77736e';
//       const LIGHT = '#f7f7f5';

//       // Header
//       doc.rect(0, 0, doc.page.width, 110).fill(ORANGE);

//       doc
//         .fillColor('#ffffff')
//         .font('Helvetica-Bold')
//         .fontSize(22)
//         .text('Digital Growth Partner', 50, 40);

//       doc
//         .font('Helvetica')
//         .fontSize(11)
//         .text('Payment Receipt', 50, 70);

//       // Status
//       doc
//         .roundedRect(doc.page.width - 170, 42, 120, 26, 13)
//         .fill('#ffffff');

//       doc
//         .fillColor(ORANGE)
//         .font('Helvetica-Bold')
//         .fontSize(9)
//         .text('PAYMENT CONFIRMED', doc.page.width - 162, 50, {
//           width: 104,
//           align: 'center',
//         });

//       // Receipt metadata
//       let y = 150;

//       doc.fillColor(MUTED).font('Helvetica').fontSize(10);
//       doc.text('Receipt No.', 50, y);
//       doc.text('Date', 320, y);

//       doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11);
//       doc.text(String(paymentId), 50, y + 16);
//       doc.text(dateStr, 320, y + 16);

//       // Divider
//       y += 50;

//       doc
//         .moveTo(50, y)
//         .lineTo(doc.page.width - 50, y)
//         .strokeColor('#e7e5e1')
//         .stroke();

//       // Customer details
//       y += 24;

//       doc.fillColor(MUTED).font('Helvetica').fontSize(10);
//       doc.text('BILLED TO', 50, y);

//       y += 16;

//       doc
//         .fillColor(DARK)
//         .font('Helvetica-Bold')
//         .fontSize(13)
//         .text(customerName || 'Customer', 50, y);

//       y += 18;

//       doc
//         .fillColor(MUTED)
//         .font('Helvetica')
//         .fontSize(10)
//         .text(customerEmail || '—', 50, y);

//       // Payment table
//       y += 40;

//       const tableTop = y;

//       doc
//         .rect(50, tableTop, doc.page.width - 100, 30)
//         .fill(LIGHT);

//       doc.fillColor(DARK).font('Helvetica-Bold').fontSize(10);

//       doc.text('Description', 62, tableTop + 10);

//       doc.text('Amount', doc.page.width - 180, tableTop + 10, {
//         width: 118,
//         align: 'right',
//       });

//       y = tableTop + 42;

//       doc.fillColor(DARK).font('Helvetica').fontSize(11);
//       doc.text('Service payment', 62, y);

//       doc.text(amountStr, doc.page.width - 180, y, {
//         width: 118,
//         align: 'right',
//       });

//       // Total divider
//       y += 28;

//       doc
//         .moveTo(50, y)
//         .lineTo(doc.page.width - 50, y)
//         .strokeColor('#e7e5e1')
//         .stroke();

//       // Total
//       y += 14;

//       doc.fillColor(DARK).font('Helvetica-Bold').fontSize(13);

//       doc.text('Total Paid', doc.page.width - 180, y, {
//         width: 118,
//         align: 'right',
//       });

//       doc.fillColor(ORANGE).fontSize(16);

//       doc.text(amountStr, doc.page.width - 180, y + 18, {
//         width: 118,
//         align: 'right',
//       });

//       // Payment details
//       y += 70;

//       const details = [
//         ['Payment Method', provider],
//         ['Payment ID', paymentId],
//         ['Order ID', orderId],
//       ];

//       details.forEach(([label, value]) => {
//         doc.fillColor(MUTED).font('Helvetica').fontSize(10);
//         doc.text(label, 50, y);

//         doc
//           .fillColor(DARK)
//           .font('Helvetica-Bold')
//           .text(String(value || '—'), 180, y);

//         y += 18;
//       });

//       // Footer
//       const footerY = doc.page.height - 70;

//       doc
//         .fillColor(MUTED)
//         .font('Helvetica')
//         .fontSize(9)
//         .text(
//           'Thank you for your business. This is a computer-generated receipt and does not require a signature.',
//           50,
//           footerY,
//           {
//             width: doc.page.width - 100,
//             align: 'center',
//           }
//         );

//       doc.text('support@digitalgrowthpartner.com', 50, footerY + 16, {
//         width: doc.page.width - 100,
//         align: 'center',
//       });

//       doc.end();
//     } catch (error) {
//       reject(error);
//     }
//   });
// };

// /* ============================================================
//    PAYMENT EMAIL NOTIFICATIONS
// ============================================================ */

// export const sendPaymentEmails = async ({
//   customerEmail,
//   customerName,
//   amount,
//   currency = 'INR',
//   paymentId,
//   orderId,
//   provider,
// }) => {
//   if (!isValidEmail(customerEmail)) {
//     console.warn('Payment email skipped: invalid customer email');
//     return;
//   }

//   const smtpUser = process.env.SMTP_USER;
//   const smtpPass = process.env.SMTP_PASS;

//   if (!smtpUser || !smtpPass) {
//     console.warn('Payment email skipped: SMTP credentials not configured');
//     return;
//   }

//   const port = Number(process.env.SMTP_PORT) || 587;

//   const transporter = nodemailer.createTransport({
//     host: process.env.SMTP_HOST || 'smtp.gmail.com',
//     port,
//     secure: port === 465,
//     auth: {
//       user: smtpUser,
//       pass: smtpPass,
//     },
//   });

//   const safeName = escapeHtml(customerName || 'Customer');
//   const safeEmail = escapeHtml(customerEmail);
//   const safePaymentId = escapeHtml(paymentId || '—');
//   const safeOrderId = escapeHtml(orderId || '—');
//   const safeProvider = escapeHtml(provider || '—');
//   const safeAmount = escapeHtml(
//     `${currency} ${Number(amount).toFixed(2)}`
//   );

//   const timestamp = new Date().toLocaleString('en-IN', {
//     timeZone: 'Asia/Kolkata',
//     dateStyle: 'medium',
//     timeStyle: 'short',
//   });

//   let attachments = [];

//   try {
//     const pdfBuffer = await generateReceiptPdf({
//       customerName,
//       customerEmail,
//       amount,
//       currency,
//       paymentId,
//       orderId,
//       provider,
//     });

//     attachments = [
//       {
//         filename: `receipt-${paymentId || Date.now()}.pdf`,
//         content: pdfBuffer,
//         contentType: 'application/pdf',
//       },
//     ];
//   } catch (error) {
//     console.error('Receipt PDF generation failed:', getErrorMessage(error));
//   }

//   const customerMail = {
//     from: `"Digital Growth Partner" <${smtpUser}>`,
//     to: customerEmail,
//     subject: `Payment Confirmed — ${safeAmount} received`,
//     html: `
//       <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#20201f">
//         <div style="background:#fff9f3;padding:28px;border-bottom:3px solid #f26722">
//           <h2>Payment Received</h2>
//           <p>Thank you for your payment.</p>
//         </div>

//         <div style="padding:28px;border:1px solid #e7e5e1">
//           <p>Hi ${safeName},</p>

//           <p>
//             We have received your payment of
//             <strong>${safeAmount}</strong>.
//           </p>

//           <table style="width:100%;border-collapse:collapse;font-size:13px">
//             <tr>
//               <td>Amount</td>
//               <td style="text-align:right">${safeAmount}</td>
//             </tr>
//             <tr>
//               <td>Payment ID</td>
//               <td style="text-align:right">${safePaymentId}</td>
//             </tr>
//             <tr>
//               <td>Order ID</td>
//               <td style="text-align:right">${safeOrderId}</td>
//             </tr>
//             <tr>
//               <td>Method</td>
//               <td style="text-align:right">${safeProvider}</td>
//             </tr>
//             <tr>
//               <td>Date</td>
//               <td style="text-align:right">${escapeHtml(timestamp)}</td>
//             </tr>
//           </table>

//           <p>Your receipt is attached as a PDF.</p>
//           <p>— Digital Growth Partner Team</p>
//         </div>
//       </div>
//     `,
//     attachments,
//   };

//   const adminEmail = process.env.ADMIN_EMAIL;

//   const adminMail = isValidEmail(adminEmail)
//     ? {
//         from: `"DGP Payments" <${smtpUser}>`,
//         to: adminEmail,
//         subject: `New Payment: ${safeAmount} from ${safeEmail}`,
//         html: `
//           <div style="font-family:Arial,sans-serif">
//             <h2 style="color:#f26722">New Payment Received</h2>
//             <p><strong>Customer:</strong> ${safeName}</p>
//             <p><strong>Email:</strong> ${safeEmail}</p>
//             <p><strong>Amount:</strong> ${safeAmount}</p>
//             <p><strong>Provider:</strong> ${safeProvider}</p>
//             <p><strong>Payment ID:</strong> ${safePaymentId}</p>
//             <p><strong>Order ID:</strong> ${safeOrderId}</p>
//             <p><strong>Date:</strong> ${escapeHtml(timestamp)}</p>
//           </div>
//         `,
//         attachments,
//       }
//     : null;

//   const results = await Promise.allSettled([
//     transporter.sendMail(customerMail),
//     adminMail ? transporter.sendMail(adminMail) : Promise.resolve(),
//   ]);

//   results.forEach((result, index) => {
//     if (result.status === 'rejected') {
//       console.error(
//         `Payment email failed (${index === 0 ? 'customer' : 'admin'}):`,
//         getErrorMessage(result.reason)
//       );
//     }
//   });
// };

// /* ============================================================
//    RAZORPAY: CREATE ORDER
// ============================================================ */

// export const createOrder = async (req, res) => {
//   try {
//     const amount = Number(req.body?.amount);
//     const currency = req.body?.currency || 'INR';

//     if (
//       !Number.isSafeInteger(amount) ||
//       amount < 100 ||
//       amount > 100000000
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Amount must be between ₹1 and ₹1,000,000, in paise',
//       });
//     }

//     if (currency !== 'INR') {
//       return res.status(400).json({
//         success: false,
//         error: 'Only INR payments are supported by Razorpay',
//       });
//     }

//     const { client, key_id } = getRazorpay();

//     const order = await client.orders.create({
//       amount,
//       currency,
//       receipt: `dgp_${Date.now()}`,
//     });

//     return res.status(201).json({
//       success: true,
//       id: order.id,
//       amount: order.amount,
//       currency: order.currency,
//       key: key_id,
//     });
//   } catch (error) {
//     console.error('Razorpay order creation error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to create Razorpay payment order',
//     });
//   }
// };

// /* ============================================================
//    RAZORPAY: VERIFY PAYMENT
// ============================================================ */

// export const verifyPayment = async (req, res) => {
//   try {
//     const {
//       razorpay_order_id,
//       razorpay_payment_id,
//       razorpay_signature,
//       name,
//       email,
//     } = req.body || {};

//     if (
//       !razorpay_order_id ||
//       !razorpay_payment_id ||
//       !razorpay_signature
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Missing payment details',
//       });
//     }

//     if (
//       typeof razorpay_order_id !== 'string' ||
//       typeof razorpay_payment_id !== 'string' ||
//       typeof razorpay_signature !== 'string' ||
//       !/^[a-f0-9]{64}$/i.test(razorpay_signature)
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid payment details format',
//       });
//     }

//     const secret = process.env.RAZORPAY_KEY_SECRET;

//     if (!secret) {
//       return res.status(500).json({
//         success: false,
//         error: 'Razorpay verification is not configured',
//       });
//     }

//     // Verify Razorpay signature.
//     const body = `${razorpay_order_id}|${razorpay_payment_id}`;

//     const expectedSignature = crypto
//       .createHmac('sha256', secret)
//       .update(body)
//       .digest();

//     const receivedSignature = Buffer.from(
//       razorpay_signature,
//       'hex'
//     );

//     const isAuthentic =
//       expectedSignature.length === receivedSignature.length &&
//       crypto.timingSafeEqual(expectedSignature, receivedSignature);

//     if (!isAuthentic) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid Razorpay payment signature',
//       });
//     }

//     // Verify actual payment details directly with Razorpay.
//     const { client } = getRazorpay();

//     const [payment, order] = await Promise.all([
//       client.payments.fetch(razorpay_payment_id),
//       client.orders.fetch(razorpay_order_id),
//     ]);

//     if (
//       payment.order_id !== razorpay_order_id ||
//       payment.status !== 'captured' ||
//       payment.currency !== 'INR' ||
//       order.currency !== 'INR' ||
//       Number(payment.amount) !== Number(order.amount)
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Payment amount, order or capture status could not be verified',
//       });
//     }

//     // Never trust an amount sent by the frontend.
//     const verifiedAmount = Number(payment.amount) / 100;

//     // Send receipt only after successful verification.
//     if (isValidEmail(email)) {
//       sendPaymentEmails({
//         customerEmail: email.trim(),
//         customerName: name,
//         amount: verifiedAmount,
//         currency: 'INR',
//         paymentId: razorpay_payment_id,
//         orderId: razorpay_order_id,
//         provider: 'Razorpay',
//       }).catch((error) => {
//         console.error('Razorpay email error:', getErrorMessage(error));
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: 'Payment verified successfully',
//       payment_id: razorpay_payment_id,
//       order_id: razorpay_order_id,
//       amount: verifiedAmount,
//       currency: payment.currency,
//       status: payment.status,
//     });
//   } catch (error) {
//     console.error('Razorpay verification error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to verify Razorpay payment',
//     });
//   }
// };

// /* ============================================================
//    PAYPAL: CREATE ORDER
// ============================================================ */

// export const createPayPalOrder = async (req, res) => {
//   try {
//     const amount = Number(req.body?.amount);
//     const currency = String(req.body?.currency || 'USD').toUpperCase();

//     // Supported currencies for this integration.
//     const supportedCurrencies = [
//       'USD',
//       'EUR',
//       'GBP',
//       'CAD',
//       'AUD',
//       'SGD',
//       'NZD',
//       'CHF',
//     ];

//     if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid PayPal payment amount',
//       });
//     }

//     if (!supportedCurrencies.includes(currency)) {
//       return res.status(400).json({
//         success: false,
//         error: 'Unsupported PayPal currency',
//       });
//     }

//     const accessToken = await getPayPalAccessToken();
//     const { baseUrl } = getPayPalConfig();
//     const { returnUrl, cancelUrl } = getPayPalRedirectUrls(req);

//     const response = await fetch(`${baseUrl}/v2/checkout/orders`, {
//       method: 'POST',
//       headers: {
//         Authorization: `Bearer ${accessToken}`,
//         'Content-Type': 'application/json',
//       },
//       body: JSON.stringify({
//         intent: 'CAPTURE',
//         purchase_units: [
//           {
//             reference_id: `dgp_${Date.now()}`,
//             description: 'Digital Growth Partner - Service payment',
//             amount: {
//               currency_code: currency,
//               value: amount.toFixed(2),
//             },
//           },
//         ],
//         application_context: {
//           brand_name: 'Digital Growth Partner',
//           shipping_preference: 'NO_SHIPPING',
//           user_action: 'PAY_NOW',
//           return_url: returnUrl,
//           cancel_url: cancelUrl,
//         },
//       }),
//     });

//     const data = await response.json();

//     if (!response.ok || !data.id) {
//       console.error('PayPal create-order error:', {
//         status: response.status,
//         message: data?.message,
//         details: data?.details,
//       });

//       return res.status(502).json({
//         success: false,
//         error: 'Unable to create PayPal order',
//       });
//     }

//     const approvalUrl = data.links?.find(
//       (link) => link.rel === 'approve' || link.rel === 'payer-action'
//     )?.href;

//     if (!approvalUrl) {
//       console.error('PayPal create-order response omitted approval link:', {
//         orderId: data.id,
//       });
//       return res.status(502).json({
//         success: false,
//         error: 'PayPal did not provide an approval link',
//       });
//     }

//     return res.status(201).json({
//       success: true,
//       id: data.id,
//       status: data.status,
//       approvalUrl,
//     });
//   } catch (error) {
//     console.error('PayPal order creation error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to create PayPal order',
//     });
//   }
// };

// /* ============================================================
//    PAYPAL: CAPTURE ORDER
// ============================================================ */

// export const capturePayPalOrder = async (req, res) => {
//   try {
//     const { orderId } = req.body || {};

//     if (
//       typeof orderId !== 'string' ||
//       !/^[A-Z0-9-]+$/i.test(orderId)
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid or missing PayPal order ID',
//       });
//     }

//     const accessToken = await getPayPalAccessToken();
//     const { baseUrl } = getPayPalConfig();

//     const response = await fetch(
//       `${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
//       {
//         method: 'POST',
//         headers: {
//           Authorization: `Bearer ${accessToken}`,
//           'Content-Type': 'application/json',
//         },
//       }
//     );

//     const data = await response.json();

//     if (!response.ok) {
//       console.error('PayPal capture error:', {
//         status: response.status,
//         message: data?.message,
//         details: data?.details,
//       });

//       return res.status(502).json({
//         success: false,
//         error: 'Unable to capture PayPal payment',
//       });
//     }

//     if (data.status !== 'COMPLETED') {
//       return res.status(400).json({
//         success: false,
//         error: `PayPal payment is not completed. Current status: ${data.status}`,
//       });
//     }

//     const capture =
//       data.purchase_units?.[0]?.payments?.captures?.find(
//         (item) => item.status === 'COMPLETED'
//       );

//     if (!capture?.id || !capture.amount?.value || !capture.amount?.currency_code) {
//       return res.status(400).json({
//         success: false,
//         error: 'PayPal capture details are incomplete',
//       });
//     }

//     const capturedAmount = Number(capture.amount.value);

//     if (!Number.isFinite(capturedAmount) || capturedAmount <= 0) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid captured payment amount',
//       });
//     }

//     // PayPal's returned payer information is used for receipt delivery.
//     const customerEmail = data.payer?.email_address;
//     const customerName = data.payer?.name?.given_name;

//     if (isValidEmail(customerEmail)) {
//       sendPaymentEmails({
//         customerEmail,
//         customerName,
//         amount: capturedAmount,
//         currency: capture.amount.currency_code,
//         paymentId: capture.id,
//         orderId: data.id,
//         provider: 'PayPal',
//       }).catch((error) => {
//         console.error('PayPal email error:', getErrorMessage(error));
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: 'PayPal payment captured successfully',
//       order_id: data.id,
//       capture_id: capture.id,
//       amount: capture.amount,
//       payer: data.payer || null,
//       status: data.status,
//     });
//   } catch (error) {
//     console.error('PayPal capture error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to capture PayPal payment',
//     });
//   }
// };

// /* ============================================================
//    PAYPAL: WEBHOOK VERIFICATION
// ============================================================ */

// export const verifyPayPalWebhook = async (req, res) => {
//   try {
//     const webhookId = process.env.PAYPAL_WEBHOOK_ID;

//     if (!webhookId) {
//       return res.status(500).json({
//         success: false,
//         error: 'PayPal webhook is not configured',
//       });
//     }

//     const authAlgo = req.headers['paypal-auth-algo'];
//     const certUrl = req.headers['paypal-cert-url'];
//     const transmissionId = req.headers['paypal-transmission-id'];
//     const transmissionSig = req.headers['paypal-transmission-sig'];
//     const transmissionTime = req.headers['paypal-transmission-time'];

//     if (
//       !authAlgo ||
//       !certUrl ||
//       !transmissionId ||
//       !transmissionSig ||
//       !transmissionTime ||
//       !req.body ||
//       typeof req.body !== 'object'
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Missing PayPal webhook headers or event body',
//       });
//     }

//     const accessToken = await getPayPalAccessToken();
//     const { baseUrl } = getPayPalConfig();

//     const response = await fetch(
//       `${baseUrl}/v1/notifications/verify-webhook-signature`,
//       {
//         method: 'POST',
//         headers: {
//           Authorization: `Bearer ${accessToken}`,
//           'Content-Type': 'application/json',
//         },
//         body: JSON.stringify({
//           auth_algo: authAlgo,
//           cert_url: certUrl,
//           transmission_id: transmissionId,
//           transmission_sig: transmissionSig,
//           transmission_time: transmissionTime,
//           webhook_id: webhookId,
//           webhook_event: req.body,
//         }),
//       }
//     );

//     const data = await response.json();

//     if (!response.ok || data.verification_status !== 'SUCCESS') {
//       console.error('PayPal webhook verification failed:', {
//         status: response.status,
//         verificationStatus: data?.verification_status,
//       });

//       return res.status(400).json({
//         success: false,
//         error: 'Invalid PayPal webhook signature',
//       });
//     }

//     // Signature verified. Process the event and update your database here.
//     // Do not mark an order paid based only on an unverified webhook.

//     return res.status(200).json({
//       success: true,
//       verified: true,
//     });
//   } catch (error) {
//     console.error('PayPal webhook error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to verify PayPal webhook',
//     });
//   }
// };













// import crypto from 'crypto';
// import Razorpay from 'razorpay';
// import nodemailer from 'nodemailer';
// import PDFDocument from 'pdfkit';

// /* ============================================================
//    CONFIGURATION & SHARED HELPERS
// ============================================================ */

// const getRazorpay = () => {
//   const key_id = process.env.RAZORPAY_KEY_ID;
//   const key_secret = process.env.RAZORPAY_KEY_SECRET;

//   if (!key_id || !key_secret) {
//     throw new Error('Razorpay credentials are not configured');
//   }

//   return {
//     client: new Razorpay({ key_id, key_secret }),
//     key_id,
//   };
// };

// const getPayPalConfig = () => {
//   const clientId = process.env.PAYPAL_CLIENT_ID;
//   const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

//   if (!clientId || !clientSecret) {
//     throw new Error('PayPal credentials are not configured');
//   }

//   const environment = (process.env.PAYPAL_ENV || 'sandbox').toLowerCase();

//   if (!['sandbox', 'live'].includes(environment)) {
//     throw new Error('Invalid PAYPAL_ENV configuration');
//   }

//   return {
//     clientId,
//     clientSecret,
//     environment,
//     baseUrl:
//       environment === 'live'
//         ? 'https://api-m.paypal.com'
//         : 'https://api-m.sandbox.paypal.com',
//   };
// };

// const getPayPalRedirectUrls = (req) => {
//   const allowedOrigins = (process.env.CLIENT_URL || '')
//     .split(',')
//     .map((origin) => origin.trim())
//     .filter(Boolean)
//     .map((origin) => {
//       try {
//         // Normalise to scheme + host + port only; strip any path.
//         return new URL(origin).origin;
//       } catch {
//         return null;
//       }
//     })
//     .filter(Boolean);

//   const requestOrigin = req.get('origin');
//   const frontendOrigin = allowedOrigins.includes(requestOrigin)
//     ? requestOrigin
//     : allowedOrigins.find((origin) => origin.startsWith('https://')) ||
//       allowedOrigins[0];

//   if (!frontendOrigin || frontendOrigin === '*') {
//     throw new Error('A trusted frontend origin is required for PayPal checkout');
//   }

//   return {
//     returnUrl: new URL('/payment?paypal=return', frontendOrigin).toString(),
//     cancelUrl: new URL('/payment?paypal=cancel', frontendOrigin).toString(),
//   };
// };

// const isValidEmail = (email) => {
//   return (
//     typeof email === 'string' &&
//     /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
//   );
// };

// const escapeHtml = (value = '') => {
//   return String(value).replace(/[&<>"']/g, (char) => {
//     const entities = {
//       '&': '&amp;',
//       '<': '&lt;',
//       '>': '&gt;',
//       '"': '&quot;',
//       "'": '&#39;',
//     };

//     return entities[char];
//   });
// };

// const getErrorMessage = (error) =>
//   error?.message || 'Unexpected payment error';

// /* ============================================================
//    PAYPAL ACCESS TOKEN CACHE
// ============================================================ */

// let paypalToken = null;
// let paypalTokenExpiresAt = 0;
// let paypalTokenRequest = null;

// const getPayPalAccessToken = async () => {
//   if (paypalToken && Date.now() < paypalTokenExpiresAt) {
//     return paypalToken;
//   }

//   if (paypalTokenRequest) {
//     return paypalTokenRequest;
//   }

//   paypalTokenRequest = (async () => {
//     const { clientId, clientSecret, baseUrl } = getPayPalConfig();

//     const auth = Buffer.from(
//       `${clientId}:${clientSecret}`
//     ).toString('base64');

//     const response = await fetch(`${baseUrl}/v1/oauth2/token`, {
//       method: 'POST',
//       headers: {
//         Authorization: `Basic ${auth}`,
//         'Content-Type': 'application/x-www-form-urlencoded',
//       },
//       body: 'grant_type=client_credentials',
//     });

//     const data = await response.json();

//     if (!response.ok || !data.access_token) {
//       console.error('PayPal authentication failed:', {
//         status: response.status,
//         message: data?.error_description || data?.message,
//       });

//       throw new Error('Unable to authenticate with PayPal');
//     }

//     paypalToken = data.access_token;

//     const expiresIn = Number(data.expires_in) || 300;

//     paypalTokenExpiresAt =
//       Date.now() + Math.max(expiresIn - 60, 30) * 1000;

//     return paypalToken;
//   })();

//   try {
//     return await paypalTokenRequest;
//   } finally {
//     paypalTokenRequest = null;
//   }
// };

// /* ============================================================
//    PAYPAL HELPERS
// ============================================================ */

// const PAYPAL_CURRENCY_DECIMALS = {
//   USD: 2, EUR: 2, GBP: 2, CAD: 2, AUD: 2, SGD: 2, NZD: 2, CHF: 2,
//   HKD: 2, SEK: 2, DKK: 2, NOK: 2, PLN: 2, CZK: 2, HUF: 2, ILS: 2,
//   MXN: 2, BRL: 2, MYR: 2, PHP: 2, THB: 2, TWD: 2, AED: 2, SAR: 2,
//   JPY: 0, KRW: 0,
// };

// const isSupportedPayPalCurrency = (currency) =>
//   Object.prototype.hasOwnProperty.call(PAYPAL_CURRENCY_DECIMALS, currency);

// const formatPayPalAmount = (amount, currency) => {
//   const decimals = PAYPAL_CURRENCY_DECIMALS[currency];
//   return Number(amount).toFixed(decimals);
// };

// // Recursively scan the whole order payload for an approval link.
// // PayPal can return links at the top level or nested, and the rel
// // can be "approve" (Orders v1 style), "payer-action" or
// // "payer_action" (Orders v2 style).
// const findPayPalApprovalLink = (order) => {
//   const rels = new Set(['approve', 'payer-action', 'payer_action']);
//   const seen = new Set();

//   const walk = (node) => {
//     if (!node || typeof node !== 'object' || seen.has(node)) {
//       return null;
//     }
//     seen.add(node);

//     if (Array.isArray(node.links)) {
//       for (const link of node.links) {
//         if (link && typeof link.href === 'string' && rels.has(link.rel)) {
//           return link.href;
//         }
//       }
//     }

//     const values = Array.isArray(node) ? node : Object.values(node);
//     for (const value of values) {
//       const found = walk(value);
//       if (found) return found;
//     }

//     return null;
//   };

//   return walk(order);
// };

// const describePayPalOrder = (order) => ({
//   id: order?.id ?? null,
//   status: order?.status ?? null,
//   intent: order?.intent ?? null,
//   linkRels: Array.isArray(order?.links)
//     ? order.links.map((l) => l?.rel).filter(Boolean)
//     : [],
//   debugId: order?.debug_id ?? null,
//   details: order?.details ?? null,
// });

// // GET is idempotent and returns the full order resource, including
// // the complete links array, even when POST returned a minimal body.
// const fetchPayPalOrder = async (orderId) => {
//   const accessToken = await getPayPalAccessToken();
//   const { baseUrl } = getPayPalConfig();

//   const response = await fetch(
//     `${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}`,
//     {
//       method: 'GET',
//       headers: {
//         Authorization: `Bearer ${accessToken}`,
//         'Content-Type': 'application/json',
//       },
//     }
//   );

//   let data = null;

//   try {
//     data = await response.json();
//   } catch {
//     data = null;
//   }

//   return { response, data };
// };

// const getPayPalUserAction = () => {
//   const value = (process.env.PAYPAL_USER_ACTION || 'PAY_NOW').toUpperCase();
//   return ['PAY_NOW', 'CONTINUE'].includes(value) ? value : 'PAY_NOW';
// };

// /* ============================================================
//    PDF RECEIPT GENERATOR
// ============================================================ */

// const generateReceiptPdf = ({
//   customerName = 'Customer',
//   customerEmail = '',
//   amount = 0,
//   currency = 'INR',
//   paymentId = '—',
//   orderId = '—',
//   provider = '—',
// }) => {
//   return new Promise((resolve, reject) => {
//     try {
//       const doc = new PDFDocument({
//         size: 'A4',
//         margin: 50,
//       });

//       const chunks = [];

//       doc.on('data', (chunk) => chunks.push(chunk));

//       doc.on('end', () => {
//         resolve(Buffer.concat(chunks));
//       });

//       doc.on('error', reject);

//       const amountStr = `${currency} ${Number(amount).toFixed(2)}`;

//       const dateStr = new Date().toLocaleString('en-IN', {
//         timeZone: 'Asia/Kolkata',
//         dateStyle: 'medium',
//         timeStyle: 'short',
//       });

//       const ORANGE = '#f26722';
//       const DARK = '#20201f';
//       const MUTED = '#77736e';
//       const LIGHT = '#f7f7f5';

//       doc.rect(0, 0, doc.page.width, 110).fill(ORANGE);

//       doc
//         .fillColor('#ffffff')
//         .font('Helvetica-Bold')
//         .fontSize(22)
//         .text('Digital Growth Partner', 50, 40);

//       doc
//         .font('Helvetica')
//         .fontSize(11)
//         .text('Payment Receipt', 50, 70);

//       doc
//         .roundedRect(doc.page.width - 170, 42, 120, 26, 13)
//         .fill('#ffffff');

//       doc
//         .fillColor(ORANGE)
//         .font('Helvetica-Bold')
//         .fontSize(9)
//         .text('PAYMENT CONFIRMED', doc.page.width - 162, 50, {
//           width: 104,
//           align: 'center',
//         });

//       let y = 150;

//       doc.fillColor(MUTED).font('Helvetica').fontSize(10);
//       doc.text('Receipt No.', 50, y);
//       doc.text('Date', 320, y);

//       doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11);
//       doc.text(String(paymentId), 50, y + 16);
//       doc.text(dateStr, 320, y + 16);

//       y += 50;

//       doc
//         .moveTo(50, y)
//         .lineTo(doc.page.width - 50, y)
//         .strokeColor('#e7e5e1')
//         .stroke();

//       y += 24;

//       doc.fillColor(MUTED).font('Helvetica').fontSize(10);
//       doc.text('BILLED TO', 50, y);

//       y += 16;

//       doc
//         .fillColor(DARK)
//         .font('Helvetica-Bold')
//         .fontSize(13)
//         .text(customerName || 'Customer', 50, y);

//       y += 18;

//       doc
//         .fillColor(MUTED)
//         .font('Helvetica')
//         .fontSize(10)
//         .text(customerEmail || '—', 50, y);

//       y += 40;

//       const tableTop = y;

//       doc
//         .rect(50, tableTop, doc.page.width - 100, 30)
//         .fill(LIGHT);

//       doc.fillColor(DARK).font('Helvetica-Bold').fontSize(10);

//       doc.text('Description', 62, tableTop + 10);

//       doc.text('Amount', doc.page.width - 180, tableTop + 10, {
//         width: 118,
//         align: 'right',
//       });

//       y = tableTop + 42;

//       doc.fillColor(DARK).font('Helvetica').fontSize(11);
//       doc.text('Service payment', 62, y);

//       doc.text(amountStr, doc.page.width - 180, y, {
//         width: 118,
//         align: 'right',
//       });

//       y += 28;

//       doc
//         .moveTo(50, y)
//         .lineTo(doc.page.width - 50, y)
//         .strokeColor('#e7e5e1')
//         .stroke();

//       y += 14;

//       doc.fillColor(DARK).font('Helvetica-Bold').fontSize(13);

//       doc.text('Total Paid', doc.page.width - 180, y, {
//         width: 118,
//         align: 'right',
//       });

//       doc.fillColor(ORANGE).fontSize(16);

//       doc.text(amountStr, doc.page.width - 180, y + 18, {
//         width: 118,
//         align: 'right',
//       });

//       y += 70;

//       const details = [
//         ['Payment Method', provider],
//         ['Payment ID', paymentId],
//         ['Order ID', orderId],
//       ];

//       details.forEach(([label, value]) => {
//         doc.fillColor(MUTED).font('Helvetica').fontSize(10);
//         doc.text(label, 50, y);

//         doc
//           .fillColor(DARK)
//           .font('Helvetica-Bold')
//           .text(String(value || '—'), 180, y);

//         y += 18;
//       });

//       const footerY = doc.page.height - 70;

//       doc
//         .fillColor(MUTED)
//         .font('Helvetica')
//         .fontSize(9)
//         .text(
//           'Thank you for your business. This is a computer-generated receipt and does not require a signature.',
//           50,
//           footerY,
//           {
//             width: doc.page.width - 100,
//             align: 'center',
//           }
//         );

//       doc.text('support@digitalgrowthpartner.com', 50, footerY + 16, {
//         width: doc.page.width - 100,
//         align: 'center',
//       });

//       doc.end();
//     } catch (error) {
//       reject(error);
//     }
//   });
// };

// /* ============================================================
//    PAYMENT EMAIL NOTIFICATIONS
// ============================================================ */

// export const sendPaymentEmails = async ({
//   customerEmail,
//   customerName,
//   amount,
//   currency = 'INR',
//   paymentId,
//   orderId,
//   provider,
// }) => {
//   if (!isValidEmail(customerEmail)) {
//     console.warn('Payment email skipped: invalid customer email');
//     return;
//   }

//   const smtpUser = process.env.SMTP_USER;
//   const smtpPass = process.env.SMTP_PASS;

//   if (!smtpUser || !smtpPass) {
//     console.warn('Payment email skipped: SMTP credentials not configured');
//     return;
//   }

//   const port = Number(process.env.SMTP_PORT) || 587;

//   const transporter = nodemailer.createTransport({
//     host: process.env.SMTP_HOST || 'smtp.gmail.com',
//     port,
//     secure: port === 465,
//     auth: {
//       user: smtpUser,
//       pass: smtpPass,
//     },
//   });

//   const safeName = escapeHtml(customerName || 'Customer');
//   const safeEmail = escapeHtml(customerEmail);
//   const safePaymentId = escapeHtml(paymentId || '—');
//   const safeOrderId = escapeHtml(orderId || '—');
//   const safeProvider = escapeHtml(provider || '—');
//   const safeAmount = escapeHtml(
//     `${currency} ${Number(amount).toFixed(2)}`
//   );

//   const timestamp = new Date().toLocaleString('en-IN', {
//     timeZone: 'Asia/Kolkata',
//     dateStyle: 'medium',
//     timeStyle: 'short',
//   });

//   let attachments = [];

//   try {
//     const pdfBuffer = await generateReceiptPdf({
//       customerName,
//       customerEmail,
//       amount,
//       currency,
//       paymentId,
//       orderId,
//       provider,
//     });

//     attachments = [
//       {
//         filename: `receipt-${paymentId || Date.now()}.pdf`,
//         content: pdfBuffer,
//         contentType: 'application/pdf',
//       },
//     ];
//   } catch (error) {
//     console.error('Receipt PDF generation failed:', getErrorMessage(error));
//   }

//   const customerMail = {
//     from: `"Digital Growth Partner" <${smtpUser}>`,
//     to: customerEmail,
//     subject: `Payment Confirmed — ${safeAmount} received`,
//     html: `
//       <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#20201f">
//         <div style="background:#fff9f3;padding:28px;border-bottom:3px solid #f26722">
//           <h2>Payment Received</h2>
//           <p>Thank you for your payment.</p>
//         </div>

//         <div style="padding:28px;border:1px solid #e7e5e1">
//           <p>Hi ${safeName},</p>

//           <p>
//             We have received your payment of
//             <strong>${safeAmount}</strong>.
//           </p>

//           <table style="width:100%;border-collapse:collapse;font-size:13px">
//             <tr>
//               <td>Amount</td>
//               <td style="text-align:right">${safeAmount}</td>
//             </tr>
//             <tr>
//               <td>Payment ID</td>
//               <td style="text-align:right">${safePaymentId}</td>
//             </tr>
//             <tr>
//               <td>Order ID</td>
//               <td style="text-align:right">${safeOrderId}</td>
//             </tr>
//             <tr>
//               <td>Method</td>
//               <td style="text-align:right">${safeProvider}</td>
//             </tr>
//             <tr>
//               <td>Date</td>
//               <td style="text-align:right">${escapeHtml(timestamp)}</td>
//             </tr>
//           </table>

//           <p>Your receipt is attached as a PDF.</p>
//           <p>— Digital Growth Partner Team</p>
//         </div>
//       </div>
//     `,
//     attachments,
//   };

//   const adminEmail = process.env.ADMIN_EMAIL;

//   const adminMail = isValidEmail(adminEmail)
//     ? {
//         from: `"DGP Payments" <${smtpUser}>`,
//         to: adminEmail,
//         subject: `New Payment: ${safeAmount} from ${safeEmail}`,
//         html: `
//           <div style="font-family:Arial,sans-serif">
//             <h2 style="color:#f26722">New Payment Received</h2>
//             <p><strong>Customer:</strong> ${safeName}</p>
//             <p><strong>Email:</strong> ${safeEmail}</p>
//             <p><strong>Amount:</strong> ${safeAmount}</p>
//             <p><strong>Provider:</strong> ${safeProvider}</p>
//             <p><strong>Payment ID:</strong> ${safePaymentId}</p>
//             <p><strong>Order ID:</strong> ${safeOrderId}</p>
//             <p><strong>Date:</strong> ${escapeHtml(timestamp)}</p>
//           </div>
//         `,
//         attachments,
//       }
//     : null;

//   const results = await Promise.allSettled([
//     transporter.sendMail(customerMail),
//     adminMail ? transporter.sendMail(adminMail) : Promise.resolve(),
//   ]);

//   results.forEach((result, index) => {
//     if (result.status === 'rejected') {
//       console.error(
//         `Payment email failed (${index === 0 ? 'customer' : 'admin'}):`,
//         getErrorMessage(result.reason)
//       );
//     }
//   });
// };

// /* ============================================================
//    RAZORPAY: CREATE ORDER
// ============================================================ */

// export const createOrder = async (req, res) => {
//   try {
//     const amount = Number(req.body?.amount);
//     const currency = req.body?.currency || 'INR';

//     if (
//       !Number.isSafeInteger(amount) ||
//       amount < 100 ||
//       amount > 100000000
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Amount must be between ₹1 and ₹1,000,000, in paise',
//       });
//     }

//     if (currency !== 'INR') {
//       return res.status(400).json({
//         success: false,
//         error: 'Only INR payments are supported by Razorpay',
//       });
//     }

//     const { client, key_id } = getRazorpay();

//     const order = await client.orders.create({
//       amount,
//       currency,
//       receipt: `dgp_${Date.now()}`,
//     });

//     return res.status(201).json({
//       success: true,
//       id: order.id,
//       amount: order.amount,
//       currency: order.currency,
//       key: key_id,
//     });
//   } catch (error) {
//     console.error('Razorpay order creation error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to create Razorpay payment order',
//     });
//   }
// };

// /* ============================================================
//    RAZORPAY: VERIFY PAYMENT
// ============================================================ */

// export const verifyPayment = async (req, res) => {
//   try {
//     const {
//       razorpay_order_id,
//       razorpay_payment_id,
//       razorpay_signature,
//       name,
//       email,
//     } = req.body || {};

//     if (
//       !razorpay_order_id ||
//       !razorpay_payment_id ||
//       !razorpay_signature
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Missing payment details',
//       });
//     }

//     if (
//       typeof razorpay_order_id !== 'string' ||
//       typeof razorpay_payment_id !== 'string' ||
//       typeof razorpay_signature !== 'string' ||
//       !/^[a-f0-9]{64}$/i.test(razorpay_signature)
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid payment details format',
//       });
//     }

//     const secret = process.env.RAZORPAY_KEY_SECRET;

//     if (!secret) {
//       return res.status(500).json({
//         success: false,
//         error: 'Razorpay verification is not configured',
//       });
//     }

//     const body = `${razorpay_order_id}|${razorpay_payment_id}`;

//     const expectedSignature = crypto
//       .createHmac('sha256', secret)
//       .update(body)
//       .digest();

//     const receivedSignature = Buffer.from(
//       razorpay_signature,
//       'hex'
//     );

//     const isAuthentic =
//       expectedSignature.length === receivedSignature.length &&
//       crypto.timingSafeEqual(expectedSignature, receivedSignature);

//     if (!isAuthentic) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid Razorpay payment signature',
//       });
//     }

//     const { client } = getRazorpay();

//     const [payment, order] = await Promise.all([
//       client.payments.fetch(razorpay_payment_id),
//       client.orders.fetch(razorpay_order_id),
//     ]);

//     // Only require payment captured + amount/currency match. Do not
//     // require order.status === 'paid' because Razorpay can leave the
//     // order in 'attempted' while the payment is already captured.
//     if (
//       payment.order_id !== razorpay_order_id ||
//       payment.status !== 'captured' ||
//       payment.currency !== 'INR' ||
//       order.currency !== 'INR' ||
//       Number(payment.amount) !== Number(order.amount)
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Payment amount, order or capture status could not be verified',
//       });
//     }

//     const verifiedAmount = Number(payment.amount) / 100;

//     if (isValidEmail(email)) {
//       sendPaymentEmails({
//         customerEmail: email.trim(),
//         customerName: name,
//         amount: verifiedAmount,
//         currency: 'INR',
//         paymentId: razorpay_payment_id,
//         orderId: razorpay_order_id,
//         provider: 'Razorpay',
//       }).catch((error) => {
//         console.error('Razorpay email error:', getErrorMessage(error));
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: 'Payment verified successfully',
//       payment_id: razorpay_payment_id,
//       order_id: razorpay_order_id,
//       amount: verifiedAmount,
//       currency: payment.currency,
//       status: payment.status,
//     });
//   } catch (error) {
//     console.error('Razorpay verification error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to verify Razorpay payment',
//     });
//   }
// };

// /* ============================================================
//    PAYPAL: CREATE ORDER
// ============================================================ */

// export const createPayPalOrder = async (req, res) => {
//   try {
//     const amount = Number(req.body?.amount);
//     const currency = String(req.body?.currency || 'USD').toUpperCase();

//     if (
//       !Number.isFinite(amount) ||
//       amount <= 0 ||
//       amount > 1000000
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid PayPal payment amount',
//       });
//     }

//     if (!isSupportedPayPalCurrency(currency)) {
//       return res.status(400).json({
//         success: false,
//         error: `Unsupported PayPal currency: ${currency}`,
//       });
//     }

//     const { baseUrl, environment } = getPayPalConfig();
//     const accessToken = await getPayPalAccessToken();
//     const { returnUrl, cancelUrl } = getPayPalRedirectUrls(req);

//     const payload = {
//       intent: 'CAPTURE',
//       purchase_units: [
//         {
//           reference_id: `dgp_${Date.now()}`,
//           description: 'Digital Growth Partner - Service payment',
//           amount: {
//             currency_code: currency,
//             value: formatPayPalAmount(amount, currency),
//           },
//         },
//       ],
//       application_context: {
//         brand_name: 'Digital Growth Partner',
//         shipping_preference: 'NO_SHIPPING',
//         user_action: getPayPalUserAction(),
//         return_url: returnUrl,
//         cancel_url: cancelUrl,
//       },
//     };

//     const response = await fetch(`${baseUrl}/v2/checkout/orders`, {
//       method: 'POST',
//       headers: {
//         Authorization: `Bearer ${accessToken}`,
//         'Content-Type': 'application/json',
//       },
//       body: JSON.stringify(payload),
//     });

//     let data = null;

//     try {
//       data = await response.json();
//     } catch {
//       data = null;
//     }

//     console.log('PayPal create-order response:', {
//       environment,
//       httpStatus: response.status,
//       body: data,
//     });

//     if (!response.ok || !data?.id) {
//       console.error('PayPal create-order failed:', {
//         status: response.status,
//         body: data,
//       });

//       return res.status(502).json({
//         success: false,
//         error: 'Unable to create PayPal order',
//         code: 'PAYPAL_CREATE_ORDER_FAILED',
//       });
//     }

//     let approvalUrl = findPayPalApprovalLink(data);
//     let orderSummary = describePayPalOrder(data);

//     // Recovery path: if the create response omitted the approval link,
//     // GET the full order resource. GET is idempotent and returns the
//     // complete links array even when POST returned a minimal payload.
//     if (!approvalUrl) {
//       const { response: getResponse, data: fullOrder } =
//         await fetchPayPalOrder(data.id);

//       console.log('PayPal get-order response:', {
//         httpStatus: getResponse.status,
//         body: fullOrder,
//       });

//       if (getResponse.ok && fullOrder?.id) {
//         const recovered = findPayPalApprovalLink(fullOrder);

//         if (recovered) {
//           approvalUrl = recovered;
//         }

//         data = fullOrder;
//         orderSummary = describePayPalOrder(fullOrder);
//       }
//     }

//     if (!approvalUrl) {
//       console.error('PayPal order has no approval link:', orderSummary);

//       const payableStatus =
//         orderSummary.status === 'PAYER_ACTION_REQUIRED' ||
//         orderSummary.status === 'CREATED';

//       return res.status(502).json({
//         success: false,
//         error: payableStatus
//           ? 'PayPal did not return an approval link for this order'
//           : `PayPal order is not payable (status: ${orderSummary.status}). Check your PayPal live account status, restrictions, and business verification.`,
//         code: 'PAYPAL_NO_APPROVAL_LINK',
//         orderId: orderSummary.id,
//         paypalStatus: orderSummary.status,
//         linkRels: orderSummary.linkRels,
//         debugId: orderSummary.debugId,
//       });
//     }

//     return res.status(201).json({
//       success: true,
//       id: data.id,
//       status: data.status,
//       approvalUrl,
//     });
//   } catch (error) {
//     console.error('PayPal order creation error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to create PayPal order',
//       code: 'PAYPAL_CREATE_ORDER_EXCEPTION',
//     });
//   }
// };

// /* ============================================================
//    PAYPAL: CAPTURE ORDER
// ============================================================ */

// export const capturePayPalOrder = async (req, res) => {
//   try {
//     const { orderId } = req.body || {};

//     if (
//       typeof orderId !== 'string' ||
//       !/^[A-Z0-9-]+$/i.test(orderId)
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid or missing PayPal order ID',
//       });
//     }

//     const accessToken = await getPayPalAccessToken();
//     const { baseUrl } = getPayPalConfig();

//     const response = await fetch(
//       `${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
//       {
//         method: 'POST',
//         headers: {
//           Authorization: `Bearer ${accessToken}`,
//           'Content-Type': 'application/json',
//         },
//       }
//     );

//     let data = null;

//     try {
//       data = await response.json();
//     } catch {
//       data = null;
//     }

//     if (!response.ok) {
//       console.error('PayPal capture error:', {
//         status: response.status,
//         body: data,
//       });

//       return res.status(502).json({
//         success: false,
//         error: 'Unable to capture PayPal payment',
//         code: 'PAYPAL_CAPTURE_FAILED',
//       });
//     }

//     if (data?.status !== 'COMPLETED') {
//       return res.status(400).json({
//         success: false,
//         error: `PayPal payment is not completed. Current status: ${data?.status}`,
//         code: 'PAYPAL_NOT_COMPLETED',
//       });
//     }

//     const capture =
//       data.purchase_units?.[0]?.payments?.captures?.find(
//         (item) => item.status === 'COMPLETED'
//       );

//     if (
//       !capture?.id ||
//       !capture.amount?.value ||
//       !capture.amount?.currency_code
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'PayPal capture details are incomplete',
//         code: 'PAYPAL_CAPTURE_INCOMPLETE',
//       });
//     }

//     const capturedAmount = Number(capture.amount.value);

//     if (!Number.isFinite(capturedAmount) || capturedAmount <= 0) {
//       return res.status(400).json({
//         success: false,
//         error: 'Invalid captured payment amount',
//         code: 'PAYPAL_INVALID_AMOUNT',
//       });
//     }

//     // Cross-check the captured amount against the order's purchase unit.
//     const unitAmount =
//       data.purchase_units?.[0]?.amount?.value != null
//         ? Number(data.purchase_units[0].amount.value)
//         : null;
//     const unitCurrency = data.purchase_units?.[0]?.amount?.currency_code;

//     if (
//       unitAmount !== null &&
//       Number.isFinite(unitAmount) &&
//       (Math.abs(unitAmount - capturedAmount) > 0.001 ||
//         (unitCurrency &&
//           unitCurrency !== capture.amount.currency_code))
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Captured amount/currency does not match the PayPal order',
//         code: 'PAYPAL_AMOUNT_MISMATCH',
//       });
//     }

//     const customerEmail = data.payer?.email_address;
//     const customerName = data.payer?.name?.given_name;

//     if (isValidEmail(customerEmail)) {
//       sendPaymentEmails({
//         customerEmail,
//         customerName,
//         amount: capturedAmount,
//         currency: capture.amount.currency_code,
//         paymentId: capture.id,
//         orderId: data.id,
//         provider: 'PayPal',
//       }).catch((error) => {
//         console.error('PayPal email error:', getErrorMessage(error));
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       message: 'PayPal payment captured successfully',
//       order_id: data.id,
//       capture_id: capture.id,
//       amount: capture.amount,
//       payer: data.payer || null,
//       status: data.status,
//     });
//   } catch (error) {
//     console.error('PayPal capture error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to capture PayPal payment',
//       code: 'PAYPAL_CAPTURE_EXCEPTION',
//     });
//   }
// };

// /* ============================================================
//    PAYPAL: WEBHOOK VERIFICATION
// ============================================================ */

// const isTrustedPayPalCertUrl = (certUrl) => {
//   try {
//     const url = new URL(certUrl);
//     return (
//       url.protocol === 'https:' &&
//       (url.hostname.endsWith('.paypal.com') ||
//         url.hostname === 'api.paypal.com' ||
//         url.hostname === 'api.sandbox.paypal.com')
//     );
//   } catch {
//     return false;
//   }
// };

// export const verifyPayPalWebhook = async (req, res) => {
//   try {
//     const webhookId = process.env.PAYPAL_WEBHOOK_ID;

//     if (!webhookId) {
//       return res.status(500).json({
//         success: false,
//         error: 'PayPal webhook is not configured',
//       });
//     }

//     const authAlgo = req.headers['paypal-auth-algo'];
//     const certUrl = req.headers['paypal-cert-url'];
//     const transmissionId = req.headers['paypal-transmission-id'];
//     const transmissionSig = req.headers['paypal-transmission-sig'];
//     const transmissionTime = req.headers['paypal-transmission-time'];

//     if (
//       !authAlgo ||
//       !certUrl ||
//       !transmissionId ||
//       !transmissionSig ||
//       !transmissionTime ||
//       !req.body ||
//       typeof req.body !== 'object'
//     ) {
//       return res.status(400).json({
//         success: false,
//         error: 'Missing PayPal webhook headers or event body',
//       });
//     }

//     if (!isTrustedPayPalCertUrl(certUrl)) {
//       return res.status(400).json({
//         success: false,
//         error: 'Untrusted PayPal certificate URL',
//       });
//     }

//     const accessToken = await getPayPalAccessToken();
//     const { baseUrl } = getPayPalConfig();

//     const response = await fetch(
//       `${baseUrl}/v1/notifications/verify-webhook-signature`,
//       {
//         method: 'POST',
//         headers: {
//           Authorization: `Bearer ${accessToken}`,
//           'Content-Type': 'application/json',
//         },
//         body: JSON.stringify({
//           auth_algo: authAlgo,
//           cert_url: certUrl,
//           transmission_id: transmissionId,
//           transmission_sig: transmissionSig,
//           transmission_time: transmissionTime,
//           webhook_id: webhookId,
//           webhook_event: req.body,
//         }),
//       }
//     );

//     let data = null;

//     try {
//       data = await response.json();
//     } catch {
//       data = null;
//     }

//     if (!response.ok || data?.verification_status !== 'SUCCESS') {
//       console.error('PayPal webhook verification failed:', {
//         status: response.status,
//         verificationStatus: data?.verification_status,
//       });

//       return res.status(400).json({
//         success: false,
//         error: 'Invalid PayPal webhook signature',
//       });
//     }

//     // Signature verified. Process the event idempotently here, e.g.
//     // switch on req.body.event_type and update your database by
//     // req.body.resource.id / req.body.id. Do not mark an order paid
//     // based only on an unverified webhook.

//     return res.status(200).json({
//       success: true,
//       verified: true,
//       eventType: req.body.event_type || null,
//       eventId: req.body.id || null,
//     });
//   } catch (error) {
//     console.error('PayPal webhook error:', getErrorMessage(error));

//     return res.status(500).json({
//       success: false,
//       error: 'Unable to verify PayPal webhook',
//     });
//   }
// };























import { getPlan } from './paymentCatalog.js';
import { priceForProvider } from './currency.js';
import { env, razorpay, paypal, safeEqualHex } from './providers.js';
import { readQuoteToken } from './subscriptionController.js';

const fail = (status, message) => Object.assign(new Error(message), { status });

const handle = (fn) => async (req, res) => {
  try {
    res.json({ success: true, ...(await fn(req.body || {})) });
  } catch (error) {
    console.error('Payment error:', error.message || error.error?.description);
    res.status(error.status || 502).json({
      success: false,
      error: error.status ? error.message : 'The payment could not be processed. If you were charged, do not pay again; contact us.',
    });
  }
};

const readInput = (body, provider) => {
  const plan = getPlan(body.planKey);
  // Previously plans were restricted to their original provider; keep that rule
  // documented here while allowing either provider to receive a converted quote.
  // if (!plan || plan.provider !== provider) throw fail(400, 'This plan is not available with this payment method');
  if (!plan || !['razorpay', 'paypal'].includes(provider)) throw fail(400, 'This plan is not available with this payment method');
  const name = String(body.name || '').replace(/[\r\n|<>]/g, ' ').trim().slice(0, 80);
  const email = String(body.email || '').trim();
  if (!name || email.length > 100 || !/^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(email)) throw fail(400, 'Enter a valid name and email');
  if (!/^[0-9a-f-]{36}$/i.test(body.requestId || '')) throw fail(400, 'Invalid request');
  return { plan, name, email, requestId: body.requestId };
};

export const startRazorpay = handle(async (body) => {
  const { plan, name, email } = readInput(body, 'razorpay');
  const client = razorpay();
  // Previous fresh quote calculation: const quote = await priceForProvider(plan, 'razorpay');
  const quote = body.quoteToken
    ? readQuoteToken(body.quoteToken, 'razorpay', plan.key)
    : await priceForProvider(plan, 'razorpay');
  // Recurring billing is intentionally disabled. Every checkout creates one converted INR order.
  const notes = {
    kind: 'one_time', plan_key: plan.key, name, email,
    payment_amount: String(quote.amount), payment_currency: quote.currency,
    fx_rate: String(quote.rate), fx_rate_date: quote.rateDate || 'same-currency',
  };
  const key = env('RAZORPAY_KEY_ID');
  /* Previous same-currency-only order creation is kept commented:
   * const order = await client.orders.create({ amount: plan.amount, currency: plan.currency, ... });
   */
  const order = await client.orders.create({ amount: quote.amount, currency: quote.currency, receipt: `dgp_${Date.now()}`, notes });
  return { key, orderId: order.id, amount: order.amount, currency: order.currency };
});

// For the UI only. Invoices are sent by webhooks.
export const verifyRazorpay = handle(async (body) => {
  const { razorpay_payment_id: paymentId, razorpay_order_id: orderId, razorpay_signature: signature } = body;
  if (!paymentId || !orderId || !safeEqualHex(`${orderId}|${paymentId}`, signature, env('RAZORPAY_KEY_SECRET')))
    throw fail(400, 'Payment signature is invalid');
  const client = razorpay();
  const [payment, order] = await Promise.all([
    client.payments.fetch(paymentId),
    client.orders.fetch(orderId),
  ]);
  const plan = getPlan(order.notes?.plan_key);
  // The fallback also accepts already-created pre-conversion INR orders during rollout.
  const expectedAmount = Number(order.notes?.payment_amount || plan?.baseAmount);
  const expectedCurrency = order.notes?.payment_currency || plan?.baseCurrency;
  if (order.notes?.kind !== 'one_time' || !plan || payment.order_id !== orderId
    || !Number.isSafeInteger(expectedAmount) || payment.amount !== expectedAmount
    || order.amount !== expectedAmount || payment.currency !== expectedCurrency
    || order.currency !== expectedCurrency || order.currency !== 'INR') {
    throw fail(400, 'Payment does not match the selected plan');
  }
  return { state: payment.status === 'captured' ? 'paid' : 'pending' };
});

export const startPayPal = handle(async (body) => {
  const { plan, name, email, requestId } = readInput(body, 'paypal');
  // Previous fresh quote calculation: const quote = await priceForProvider(plan, 'paypal');
  const quote = body.quoteToken
    ? readQuoteToken(body.quoteToken, 'paypal', plan.key)
    : await priceForProvider(plan, 'paypal');
  const page = new URL('/payment', env('CLIENT_URL').split(',')[0].trim());
  page.searchParams.set('plan', plan.key);
  const url = (result) => `${page}&paypal=${result}`;
  const context = { brand_name: 'Digital Growth Partner', shipping_preference: 'NO_SHIPPING', cancel_url: url('cancel') };
  // PayPal Subscriptions API is intentionally disabled; create a single CAPTURE order only.
  const custom_id = `one|${plan.key}|${email}`;
  /* Previous same-currency-only PayPal amount is kept commented:
   * amount: { currency_code: plan.currency, value: (plan.amount / 100).toFixed(2) }
   */
  const result = await paypal('/v2/checkout/orders', { method: 'POST', requestId, body: {
    intent: 'CAPTURE',
    purchase_units: [{
      custom_id,
      invoice_id: `DGP-${requestId}-${quote.currency}-${quote.amount}`,
      description: plan.name,
      amount: { currency_code: quote.currency, value: (quote.amount / 100).toFixed(2) },
    }],
    application_context: { ...context, user_action: 'PAY_NOW', return_url: url('return') },
  } });
  const approvalUrl = result.links?.find((l) => ['approve', 'payer-action'].includes(l.rel))?.href;
  if (!approvalUrl) throw new Error('PayPal returned no approval link');
  return { approvalUrl };
});

const validId = (id) => { if (!/^[A-Z0-9-]{5,50}$/i.test(id || '')) throw fail(400, 'Invalid ID'); return id; };

export const capturePayPal = handle(async (body) => {
  const id = validId(body.orderId);
  // Validate the provider order's server-written plan marker and price before capture.
  let order = await paypal(`/v2/checkout/orders/${id}`);
  const unit = order.purchase_units?.[0];
  const [kind, planKey, email] = String(unit?.custom_id || '').split('|');
  const plan = getPlan(planKey);
  const value = Number(unit?.amount?.value);
  const invoiceMatch = /^DGP-[0-9a-f-]{36}-USD-(\d+)$/i.exec(unit?.invoice_id || '');
  const orderAmount = Math.round(value * 100);
  // Accept an in-flight legacy PayPal order at its original USD catalog price.
  const legacyUsdOrder = !unit?.invoice_id && plan?.baseCurrency === 'USD' && orderAmount === plan.baseAmount;
  if (kind !== 'one' || !plan || !email || unit?.amount?.currency_code !== 'USD'
    || (!legacyUsdOrder && (!invoiceMatch || Number(invoiceMatch[1]) !== orderAmount))
    || order.purchase_units?.length !== 1) {
    throw fail(400, 'PayPal order does not match the selected plan');
  }
  if (order.status === 'APPROVED') {
    try {
      order = await paypal(`/v2/checkout/orders/${id}/capture`, { method: 'POST', requestId: `capture-${id}` });
    } catch (error) {
      if (error.issue === 'INSTRUMENT_DECLINED') throw fail(402, 'PayPal declined that payment method. Please try again with another.');
      if (error.issue !== 'ORDER_ALREADY_CAPTURED') throw error;
      order = await paypal(`/v2/checkout/orders/${id}`);
    }
  } else if (order.status !== 'COMPLETED') {
    throw fail(402, 'PayPal order has not been approved');
  }
  const captures = order.purchase_units?.[0]?.payments?.captures || [];
  const completed = captures.filter((capture) => capture.status === 'COMPLETED');
  const status = completed.length ? 'COMPLETED' : captures[0]?.status;
  const capturedTotal = completed.reduce((total, capture) => {
    if (capture.amount?.currency_code !== 'USD') throw fail(400, 'Captured payment currency does not match the selected plan');
    return total + Math.round(Number(capture.amount.value) * 100);
  }, 0);
  const expectedCapturedAmount = invoiceMatch ? Number(invoiceMatch[1]) : plan.baseAmount;
  if (completed.length && capturedTotal !== expectedCapturedAmount) {
    throw fail(400, 'Captured payment does not match the selected plan');
  }
  if (status === 'COMPLETED') return { state: 'paid' };
  if (status === 'PENDING') return { state: 'pending' };
  throw fail(402, 'PayPal did not complete the payment');
});

// Subscription status and cancellation handlers are intentionally disabled with the recurring checkout flow.
