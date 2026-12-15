import crypto from 'crypto';
import Razorpay from 'razorpay';
import nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';

/* ============================================================
   CONFIGURATION & SHARED HELPERS
============================================================ */

const getRazorpay = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    throw new Error('Razorpay credentials are not configured');
  }

  return {
    client: new Razorpay({ key_id, key_secret }),
    key_id,
  };
};

const getPayPalConfig = () => {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('PayPal credentials are not configured');
  }

  const environment = (process.env.PAYPAL_ENV || 'sandbox').toLowerCase();

  if (!['sandbox', 'live'].includes(environment)) {
    throw new Error('Invalid PAYPAL_ENV configuration');
  }

  return {
    clientId,
    clientSecret,
    baseUrl:
      environment === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com',
  };
};

const isValidEmail = (email) => {
  return (
    typeof email === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
};

const escapeHtml = (value = '') => {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[char];
  });
};

const getErrorMessage = (error) =>
  error?.message || 'Unexpected payment error';

/* ============================================================
   PAYPAL ACCESS TOKEN CACHE
============================================================ */

let paypalToken = null;
let paypalTokenExpiresAt = 0;
let paypalTokenRequest = null;

const getPayPalAccessToken = async () => {
  if (paypalToken && Date.now() < paypalTokenExpiresAt) {
    return paypalToken;
  }

  // Prevent simultaneous requests from fetching multiple tokens.
  if (paypalTokenRequest) {
    return paypalTokenRequest;
  }

  paypalTokenRequest = (async () => {
    const { clientId, clientSecret, baseUrl } = getPayPalConfig();

    const auth = Buffer.from(
      `${clientId}:${clientSecret}`
    ).toString('base64');

    const response = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });

    const data = await response.json();

    if (!response.ok || !data.access_token) {
      console.error('PayPal authentication failed:', {
        status: response.status,
        message: data?.error_description || data?.message,
      });

      throw new Error('Unable to authenticate with PayPal');
    }

    paypalToken = data.access_token;

    const expiresIn = Number(data.expires_in) || 300;

    // Refresh before expiry.
    paypalTokenExpiresAt =
      Date.now() + Math.max(expiresIn - 60, 30) * 1000;

    return paypalToken;
  })();

  try {
    return await paypalTokenRequest;
  } finally {
    paypalTokenRequest = null;
  }
};

/* ============================================================
   PDF RECEIPT GENERATOR
============================================================ */

const generateReceiptPdf = ({
  customerName = 'Customer',
  customerEmail = '',
  amount = 0,
  currency = 'INR',
  paymentId = '—',
  orderId = '—',
  provider = '—',
}) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
      });

      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));

      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });

      doc.on('error', reject);

      const amountStr = `${currency} ${Number(amount).toFixed(2)}`;

      const dateStr = new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      const ORANGE = '#f26722';
      const DARK = '#20201f';
      const MUTED = '#77736e';
      const LIGHT = '#f7f7f5';

      // Header
      doc.rect(0, 0, doc.page.width, 110).fill(ORANGE);

      doc
        .fillColor('#ffffff')
        .font('Helvetica-Bold')
        .fontSize(22)
        .text('Digital Growth Partner', 50, 40);

      doc
        .font('Helvetica')
        .fontSize(11)
        .text('Payment Receipt', 50, 70);

      // Status
      doc
        .roundedRect(doc.page.width - 170, 42, 120, 26, 13)
        .fill('#ffffff');

      doc
        .fillColor(ORANGE)
        .font('Helvetica-Bold')
        .fontSize(9)
        .text('PAYMENT CONFIRMED', doc.page.width - 162, 50, {
          width: 104,
          align: 'center',
        });

      // Receipt metadata
      let y = 150;

      doc.fillColor(MUTED).font('Helvetica').fontSize(10);
      doc.text('Receipt No.', 50, y);
      doc.text('Date', 320, y);

      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11);
      doc.text(String(paymentId), 50, y + 16);
      doc.text(dateStr, 320, y + 16);

      // Divider
      y += 50;

      doc
        .moveTo(50, y)
        .lineTo(doc.page.width - 50, y)
        .strokeColor('#e7e5e1')
        .stroke();

      // Customer details
      y += 24;

      doc.fillColor(MUTED).font('Helvetica').fontSize(10);
      doc.text('BILLED TO', 50, y);

      y += 16;

      doc
        .fillColor(DARK)
        .font('Helvetica-Bold')
        .fontSize(13)
        .text(customerName || 'Customer', 50, y);

      y += 18;

      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(10)
        .text(customerEmail || '—', 50, y);

      // Payment table
      y += 40;

      const tableTop = y;

      doc
        .rect(50, tableTop, doc.page.width - 100, 30)
        .fill(LIGHT);

      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(10);

      doc.text('Description', 62, tableTop + 10);

      doc.text('Amount', doc.page.width - 180, tableTop + 10, {
        width: 118,
        align: 'right',
      });

      y = tableTop + 42;

      doc.fillColor(DARK).font('Helvetica').fontSize(11);
      doc.text('Service payment', 62, y);

      doc.text(amountStr, doc.page.width - 180, y, {
        width: 118,
        align: 'right',
      });

      // Total divider
      y += 28;

      doc
        .moveTo(50, y)
        .lineTo(doc.page.width - 50, y)
        .strokeColor('#e7e5e1')
        .stroke();

      // Total
      y += 14;

      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(13);

      doc.text('Total Paid', doc.page.width - 180, y, {
        width: 118,
        align: 'right',
      });

      doc.fillColor(ORANGE).fontSize(16);

      doc.text(amountStr, doc.page.width - 180, y + 18, {
        width: 118,
        align: 'right',
      });

      // Payment details
      y += 70;

      const details = [
        ['Payment Method', provider],
        ['Payment ID', paymentId],
        ['Order ID', orderId],
      ];

      details.forEach(([label, value]) => {
        doc.fillColor(MUTED).font('Helvetica').fontSize(10);
        doc.text(label, 50, y);

        doc
          .fillColor(DARK)
          .font('Helvetica-Bold')
          .text(String(value || '—'), 180, y);

        y += 18;
      });

      // Footer
      const footerY = doc.page.height - 70;

      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(9)
        .text(
          'Thank you for your business. This is a computer-generated receipt and does not require a signature.',
          50,
          footerY,
          {
            width: doc.page.width - 100,
            align: 'center',
          }
        );

      doc.text('support@digitalgrowthpartner.com', 50, footerY + 16, {
        width: doc.page.width - 100,
        align: 'center',
      });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

/* ============================================================
   PAYMENT EMAIL NOTIFICATIONS
============================================================ */

export const sendPaymentEmails = async ({
  customerEmail,
  customerName,
  amount,
  currency = 'INR',
  paymentId,
  orderId,
  provider,
}) => {
  if (!isValidEmail(customerEmail)) {
    console.warn('Payment email skipped: invalid customer email');
    return;
  }

  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    console.warn('Payment email skipped: SMTP credentials not configured');
    return;
  }

  const port = Number(process.env.SMTP_PORT) || 587;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  const safeName = escapeHtml(customerName || 'Customer');
  const safeEmail = escapeHtml(customerEmail);
  const safePaymentId = escapeHtml(paymentId || '—');
  const safeOrderId = escapeHtml(orderId || '—');
  const safeProvider = escapeHtml(provider || '—');
  const safeAmount = escapeHtml(
    `${currency} ${Number(amount).toFixed(2)}`
  );

  const timestamp = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  let attachments = [];

  try {
    const pdfBuffer = await generateReceiptPdf({
      customerName,
      customerEmail,
      amount,
      currency,
      paymentId,
      orderId,
      provider,
    });

    attachments = [
      {
        filename: `receipt-${paymentId || Date.now()}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ];
  } catch (error) {
    console.error('Receipt PDF generation failed:', getErrorMessage(error));
  }

  const customerMail = {
    from: `"Digital Growth Partner" <${smtpUser}>`,
    to: customerEmail,
    subject: `Payment Confirmed — ${safeAmount} received`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#20201f">
        <div style="background:#fff9f3;padding:28px;border-bottom:3px solid #f26722">
          <h2>Payment Received</h2>
          <p>Thank you for your payment.</p>
        </div>

        <div style="padding:28px;border:1px solid #e7e5e1">
          <p>Hi ${safeName},</p>

          <p>
            We have received your payment of
            <strong>${safeAmount}</strong>.
          </p>

          <table style="width:100%;border-collapse:collapse;font-size:13px">
            <tr>
              <td>Amount</td>
              <td style="text-align:right">${safeAmount}</td>
            </tr>
            <tr>
              <td>Payment ID</td>
              <td style="text-align:right">${safePaymentId}</td>
            </tr>
            <tr>
              <td>Order ID</td>
              <td style="text-align:right">${safeOrderId}</td>
            </tr>
            <tr>
              <td>Method</td>
              <td style="text-align:right">${safeProvider}</td>
            </tr>
            <tr>
              <td>Date</td>
              <td style="text-align:right">${escapeHtml(timestamp)}</td>
            </tr>
          </table>

          <p>Your receipt is attached as a PDF.</p>
          <p>— Digital Growth Partner Team</p>
        </div>
      </div>
    `,
    attachments,
  };

  const adminEmail = process.env.ADMIN_EMAIL;

  const adminMail = isValidEmail(adminEmail)
    ? {
        from: `"DGP Payments" <${smtpUser}>`,
        to: adminEmail,
        subject: `New Payment: ${safeAmount} from ${safeEmail}`,
        html: `
          <div style="font-family:Arial,sans-serif">
            <h2 style="color:#f26722">New Payment Received</h2>
            <p><strong>Customer:</strong> ${safeName}</p>
            <p><strong>Email:</strong> ${safeEmail}</p>
            <p><strong>Amount:</strong> ${safeAmount}</p>
            <p><strong>Provider:</strong> ${safeProvider}</p>
            <p><strong>Payment ID:</strong> ${safePaymentId}</p>
            <p><strong>Order ID:</strong> ${safeOrderId}</p>
            <p><strong>Date:</strong> ${escapeHtml(timestamp)}</p>
          </div>
        `,
        attachments,
      }
    : null;

  const results = await Promise.allSettled([
    transporter.sendMail(customerMail),
    adminMail ? transporter.sendMail(adminMail) : Promise.resolve(),
  ]);

  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      console.error(
        `Payment email failed (${index === 0 ? 'customer' : 'admin'}):`,
        getErrorMessage(result.reason)
      );
    }
  });
};

/* ============================================================
   RAZORPAY: CREATE ORDER
============================================================ */

export const createOrder = async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    const currency = req.body?.currency || 'INR';

    if (
      !Number.isSafeInteger(amount) ||
      amount < 100 ||
      amount > 100000000
    ) {
      return res.status(400).json({
        success: false,
        error: 'Amount must be between ₹1 and ₹1,000,000, in paise',
      });
    }

    if (currency !== 'INR') {
      return res.status(400).json({
        success: false,
        error: 'Only INR payments are supported by Razorpay',
      });
    }

    const { client, key_id } = getRazorpay();

    const order = await client.orders.create({
      amount,
      currency,
      receipt: `dgp_${Date.now()}`,
    });

    return res.status(201).json({
      success: true,
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      key: key_id,
    });
  } catch (error) {
    console.error('Razorpay order creation error:', getErrorMessage(error));

    return res.status(500).json({
      success: false,
      error: 'Unable to create Razorpay payment order',
    });
  }
};

/* ============================================================
   RAZORPAY: VERIFY PAYMENT
============================================================ */

export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      name,
      email,
    } = req.body || {};

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        error: 'Missing payment details',
      });
    }

    if (
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_signature !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid payment details format',
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;

    if (!secret) {
      return res.status(500).json({
        success: false,
        error: 'Razorpay verification is not configured',
      });
    }

    // Verify Razorpay signature.
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest();

    const receivedSignature = Buffer.from(
      razorpay_signature,
      'hex'
    );

    const isAuthentic =
      expectedSignature.length === receivedSignature.length &&
      crypto.timingSafeEqual(expectedSignature, receivedSignature);

    if (!isAuthentic) {
      return res.status(400).json({
        success: false,
        error: 'Invalid Razorpay payment signature',
      });
    }

    // Verify actual payment details directly with Razorpay.
    const { client } = getRazorpay();

    const [payment, order] = await Promise.all([
      client.payments.fetch(razorpay_payment_id),
      client.orders.fetch(razorpay_order_id),
    ]);

    if (
      payment.order_id !== razorpay_order_id ||
      payment.status !== 'captured' ||
      payment.currency !== 'INR' ||
      order.currency !== 'INR' ||
      Number(payment.amount) !== Number(order.amount)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Payment amount, order or capture status could not be verified',
      });
    }

    // Never trust an amount sent by the frontend.
    const verifiedAmount = Number(payment.amount) / 100;

    // Send receipt only after successful verification.
    if (isValidEmail(email)) {
      sendPaymentEmails({
        customerEmail: email.trim(),
        customerName: name,
        amount: verifiedAmount,
        currency: 'INR',
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
        provider: 'Razorpay',
      }).catch((error) => {
        console.error('Razorpay email error:', getErrorMessage(error));
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Payment verified successfully',
      payment_id: razorpay_payment_id,
      order_id: razorpay_order_id,
      amount: verifiedAmount,
      currency: payment.currency,
      status: payment.status,
    });
  } catch (error) {
    console.error('Razorpay verification error:', getErrorMessage(error));

    return res.status(500).json({
      success: false,
      error: 'Unable to verify Razorpay payment',
    });
  }
};

/* ============================================================
   PAYPAL: CREATE ORDER
============================================================ */

export const createPayPalOrder = async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    const currency = String(req.body?.currency || 'USD').toUpperCase();

    // Supported currencies for this integration.
    const supportedCurrencies = [
      'USD',
      'EUR',
      'GBP',
      'CAD',
      'AUD',
      'SGD',
      'NZD',
      'CHF',
    ];

    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      return res.status(400).json({
        success: false,
        error: 'Invalid PayPal payment amount',
      });
    }

    if (!supportedCurrencies.includes(currency)) {
      return res.status(400).json({
        success: false,
        error: 'Unsupported PayPal currency',
      });
    }

    const accessToken = await getPayPalAccessToken();
    const { baseUrl } = getPayPalConfig();

    const response = await fetch(`${baseUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: `dgp_${Date.now()}`,
            description: 'Digital Growth Partner - Service payment',
            amount: {
              currency_code: currency,
              value: amount.toFixed(2),
            },
          },
        ],
        application_context: {
          brand_name: 'Digital Growth Partner',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'PAY_NOW',
        },
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.id) {
      console.error('PayPal create-order error:', {
        status: response.status,
        message: data?.message,
        details: data?.details,
      });

      return res.status(502).json({
        success: false,
        error: 'Unable to create PayPal order',
      });
    }

    return res.status(201).json({
      success: true,
      id: data.id,
      status: data.status,
    });
  } catch (error) {
    console.error('PayPal order creation error:', getErrorMessage(error));

    return res.status(500).json({
      success: false,
      error: 'Unable to create PayPal order',
    });
  }
};

/* ============================================================
   PAYPAL: CAPTURE ORDER
============================================================ */

export const capturePayPalOrder = async (req, res) => {
  try {
    const { orderId } = req.body || {};

    if (
      typeof orderId !== 'string' ||
      !/^[A-Z0-9-]+$/i.test(orderId)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or missing PayPal order ID',
      });
    }

    const accessToken = await getPayPalAccessToken();
    const { baseUrl } = getPayPalConfig();

    const response = await fetch(
      `${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('PayPal capture error:', {
        status: response.status,
        message: data?.message,
        details: data?.details,
      });

      return res.status(502).json({
        success: false,
        error: 'Unable to capture PayPal payment',
      });
    }

    if (data.status !== 'COMPLETED') {
      return res.status(400).json({
        success: false,
        error: `PayPal payment is not completed. Current status: ${data.status}`,
      });
    }

    const capture =
      data.purchase_units?.[0]?.payments?.captures?.find(
        (item) => item.status === 'COMPLETED'
      );

    if (!capture?.id || !capture.amount?.value || !capture.amount?.currency_code) {
      return res.status(400).json({
        success: false,
        error: 'PayPal capture details are incomplete',
      });
    }

    const capturedAmount = Number(capture.amount.value);

    if (!Number.isFinite(capturedAmount) || capturedAmount <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid captured payment amount',
      });
    }

    // PayPal's returned payer information is used for receipt delivery.
    const customerEmail = data.payer?.email_address;
    const customerName = data.payer?.name?.given_name;

    if (isValidEmail(customerEmail)) {
      sendPaymentEmails({
        customerEmail,
        customerName,
        amount: capturedAmount,
        currency: capture.amount.currency_code,
        paymentId: capture.id,
        orderId: data.id,
        provider: 'PayPal',
      }).catch((error) => {
        console.error('PayPal email error:', getErrorMessage(error));
      });
    }

    return res.status(200).json({
      success: true,
      message: 'PayPal payment captured successfully',
      order_id: data.id,
      capture_id: capture.id,
      amount: capture.amount,
      payer: data.payer || null,
      status: data.status,
    });
  } catch (error) {
    console.error('PayPal capture error:', getErrorMessage(error));

    return res.status(500).json({
      success: false,
      error: 'Unable to capture PayPal payment',
    });
  }
};

/* ============================================================
   PAYPAL: WEBHOOK VERIFICATION
============================================================ */

export const verifyPayPalWebhook = async (req, res) => {
  try {
    const webhookId = process.env.PAYPAL_WEBHOOK_ID;

    if (!webhookId) {
      return res.status(500).json({
        success: false,
        error: 'PayPal webhook is not configured',
      });
    }

    const authAlgo = req.headers['paypal-auth-algo'];
    const certUrl = req.headers['paypal-cert-url'];
    const transmissionId = req.headers['paypal-transmission-id'];
    const transmissionSig = req.headers['paypal-transmission-sig'];
    const transmissionTime = req.headers['paypal-transmission-time'];

    if (
      !authAlgo ||
      !certUrl ||
      !transmissionId ||
      !transmissionSig ||
      !transmissionTime ||
      !req.body ||
      typeof req.body !== 'object'
    ) {
      return res.status(400).json({
        success: false,
        error: 'Missing PayPal webhook headers or event body',
      });
    }

    const accessToken = await getPayPalAccessToken();
    const { baseUrl } = getPayPalConfig();

    const response = await fetch(
      `${baseUrl}/v1/notifications/verify-webhook-signature`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          auth_algo: authAlgo,
          cert_url: certUrl,
          transmission_id: transmissionId,
          transmission_sig: transmissionSig,
          transmission_time: transmissionTime,
          webhook_id: webhookId,
          webhook_event: req.body,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || data.verification_status !== 'SUCCESS') {
      console.error('PayPal webhook verification failed:', {
        status: response.status,
        verificationStatus: data?.verification_status,
      });

      return res.status(400).json({
        success: false,
        error: 'Invalid PayPal webhook signature',
      });
    }

    // Signature verified. Process the event and update your database here.
    // Do not mark an order paid based only on an unverified webhook.

    return res.status(200).json({
      success: true,
      verified: true,
    });
  } catch (error) {
    console.error('PayPal webhook error:', getErrorMessage(error));

    return res.status(500).json({
      success: false,
      error: 'Unable to verify PayPal webhook',
    });
  }
};