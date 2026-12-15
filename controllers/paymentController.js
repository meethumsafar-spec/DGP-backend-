import crypto from 'crypto';
import Razorpay from 'razorpay';
import nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';

/* ============================================================
   SHARED HELPERS
   ============================================================ */

const getRazorpay = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error('Razorpay credentials are not configured');
  }
  return { client: new Razorpay({ key_id, key_secret }), key_id };
};

const getPayPalConfig = () => {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('PayPal credentials are not configured');
  }
  return {
    clientId,
    clientSecret,
    baseUrl:
      process.env.PAYPAL_ENV === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com',
  };
};

/* PayPal OAuth token cache (module-level, survives across requests) */
let paypalToken = null;
let paypalTokenExpiresAt = 0;

const getPayPalAccessToken = async () => {
  if (paypalToken && Date.now() < paypalTokenExpiresAt) return paypalToken;

  const { clientId, clientSecret, baseUrl } = getPayPalConfig();
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const response = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`PayPal auth failed: ${response.status} ${text}`);
  }

  const data = await response.json();
  paypalToken = data.access_token;
  // Refresh 60s before actual expiry
  paypalTokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;
  return paypalToken;
};

/* ============================================================
   PDF RECEIPT GENERATOR
   ============================================================ */

/**
 * Generates a payment receipt PDF in memory and returns a Buffer.
 * No temp files, no Chromium — uses pdfkit's built-in Helvetica font.
 */
const generateReceiptPdf = ({
  customerName = 'Customer',
  customerEmail = '',
  amount = 0,
  currency = 'INR',
  paymentId = '—',
  orderId = '—',
  provider = '—',
  date = new Date(),
}) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const amountStr = `${currency} ${Number(amount).toFixed(2)}`;
      const dateStr = date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      const ORANGE = '#f26722';
      const DARK = '#20201f';
      const MUTED = '#77736e';
      const LIGHT = '#f7f7f5';

      /* ---------- Header band ---------- */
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

      /* ---------- Status pill ---------- */
      doc
        .roundedRect(doc.page.width - 170, 42, 120, 26, 13)
        .fill('#ffffff');
      doc
        .fillColor(ORANGE)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('PAYMENT CONFIRMED', doc.page.width - 162, 50, {
          width: 104,
          align: 'center',
        });

      /* ---------- Meta ---------- */
      let y = 150;
      doc.fillColor(MUTED).font('Helvetica').fontSize(10);
      doc.text('Receipt No.', 50, y);
      doc.text('Date', 320, y);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11);
      doc.text(String(paymentId), 50, y + 16);
      doc.text(dateStr, 320, y + 16);

      /* ---------- Divider ---------- */
      y += 50;
      doc
        .moveTo(50, y)
        .lineTo(doc.page.width - 50, y)
        .strokeColor('#e7e5e1')
        .lineWidth(1)
        .stroke();

      /* ---------- Billed to ---------- */
      y += 24;
      doc.fillColor(MUTED).font('Helvetica').fontSize(10).text('BILLED TO', 50, y);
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

      /* ---------- Table ---------- */
      y += 40;
      const tableTop = y;
      doc.rect(50, tableTop, doc.page.width - 100, 30).fill(LIGHT);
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

      /* ---------- Divider ---------- */
      y += 28;
      doc
        .moveTo(50, y)
        .lineTo(doc.page.width - 50, y)
        .strokeColor('#e7e5e1')
        .stroke();

      /* ---------- Total ---------- */
      y += 14;
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(13);
      doc.text('Total Paid', doc.page.width - 180, y, {
        width: 118,
        align: 'right',
      });
      doc.fillColor(ORANGE).font('Helvetica-Bold').fontSize(16);
      doc.text(amountStr, doc.page.width - 180, y + 18, {
        width: 118,
        align: 'right',
      });

      /* ---------- Payment details ---------- */
      y += 70;
      const details = [
        ['Payment Method', provider],
        ['Payment ID', paymentId],
        ['Order ID', orderId],
      ];
      doc.fontSize(10);
      details.forEach(([label, value]) => {
        doc.fillColor(MUTED).font('Helvetica').text(label, 50, y);
        doc
          .fillColor(DARK)
          .font('Helvetica-Bold')
          .text(String(value || '—'), 180, y);
        y += 18;
      });

      /* ---------- Footer ---------- */
      const footerY = doc.page.height - 70;
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(9)
        .text(
          'Thank you for your business. This is a computer-generated receipt and does not require a signature.',
          50,
          footerY,
          { width: doc.page.width - 100, align: 'center' }
        );
      doc.text('support@digitalgrowthpartner.com', 50, footerY + 16, {
        width: doc.page.width - 100,
        align: 'center',
      });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });

/* ============================================================
   EMAIL NOTIFICATION
   ============================================================ */

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

/**
 * Sends payment confirmation emails to both the customer and the admin,
 * with a PDF receipt attached.
 * Fire-and-forget: callers should .catch() and not await it.
 */
export const sendPaymentEmails = async ({
  customerEmail,
  customerName,
  amount,
  currency,
  paymentId,
  orderId,
  provider,
}) => {
  const transporter = createTransporter();
  const adminEmail = process.env.ADMIN_EMAIL;
  const fromAddress = process.env.SMTP_USER;

  const amountStr = `${currency} ${Number(amount).toFixed(2)}`;
  const timestamp = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  /* ---------- Build PDF receipt (in memory) ---------- */
  let pdfBuffer = null;
  try {
    pdfBuffer = await generateReceiptPdf({
      customerName,
      customerEmail,
      amount,
      currency,
      paymentId,
      orderId,
      provider,
    });
  } catch (err) {
    console.error('Receipt PDF generation failed:', err?.message || err);
    // Continue without attachment — email still sends
  }

  const attachment = pdfBuffer
    ? {
        filename: `receipt-${paymentId || Date.now()}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      }
    : null;

  /* ---------- Customer email ---------- */
  const customerMail = {
    from: `"Digital Growth Partner" <${fromAddress}>`,
    to: customerEmail,
    subject: `Payment Confirmed — ${amountStr} received`,
    html: `
      <div style="font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;color:#20201f">
        <div style="background:#fff9f3;padding:28px 32px;border-radius:16px 16px 0 0;border-bottom:3px solid #f26722">
          <h2 style="margin:0;font-size:20px;color:#20201f">Payment Received ✅</h2>
          <p style="margin:6px 0 0;font-size:13px;color:#6a6864">Thank you for your payment.</p>
        </div>
        <div style="padding:28px 32px;border:1px solid #e7e5e1;border-top:0;border-radius:0 0 16px 16px">
          <p style="font-size:14px;line-height:1.7">Hi ${customerName || 'there'},</p>
          <p style="font-size:14px;line-height:1.7">
            We've received your payment of <strong>${amountStr}</strong>.
            Your transaction has been confirmed and our team will be in touch shortly
            regarding your service.
          </p>
          <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:13px">
            <tr>
              <td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Amount</td>
              <td style="padding:8px 0;text-align:right;font-weight:600;border-bottom:1px solid #f0eeea">${amountStr}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Payment ID</td>
              <td style="padding:8px 0;text-align:right;font-family:monospace;font-size:12px;border-bottom:1px solid #f0eeea">${paymentId || '—'}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Order ID</td>
              <td style="padding:8px 0;text-align:right;font-family:monospace;font-size:12px;border-bottom:1px solid #f0eeea">${orderId || '—'}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Method</td>
              <td style="padding:8px 0;text-align:right;font-weight:600;border-bottom:1px solid #f0eeea">${provider}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#77736e">Date</td>
              <td style="padding:8px 0;text-align:right;border-bottom:1px solid #f0eeea">${timestamp}</td>
            </tr>
          </table>
          <p style="font-size:12px;color:#77736e;line-height:1.7">
            Your receipt is attached as a PDF. If you have any questions, reply to this email
            or contact us via our website.
          </p>
          <p style="font-size:13px;margin-top:24px">— Digital Growth Partner Team</p>
        </div>
      </div>
    `,
    ...(attachment ? { attachments: [attachment] } : {}),
  };

  /* ---------- Admin email ---------- */
  const adminMail = adminEmail
    ? {
        from: `"DGP Payments" <${fromAddress}>`,
        to: adminEmail,
        subject: `💰 New Payment: ${amountStr} from ${customerEmail}`,
        html: `
          <div style="font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;color:#20201f">
            <h2 style="color:#f26722">New Payment Received</h2>
            <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:16px">
              <tr><td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Customer</td><td style="padding:8px 0;text-align:right;border-bottom:1px solid #f0eeea">${customerName || 'N/A'} &lt;${customerEmail || 'N/A'}&gt;</td></tr>
              <tr><td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Amount</td><td style="padding:8px 0;text-align:right;font-weight:600;border-bottom:1px solid #f0eeea">${amountStr}</td></tr>
              <tr><td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Provider</td><td style="padding:8px 0;text-align:right;border-bottom:1px solid #f0eeea">${provider}</td></tr>
              <tr><td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Payment ID</td><td style="padding:8px 0;text-align:right;font-family:monospace;font-size:12px;border-bottom:1px solid #f0eeea">${paymentId || '—'}</td></tr>
              <tr><td style="padding:8px 0;color:#77736e;border-bottom:1px solid #f0eeea">Order ID</td><td style="padding:8px 0;text-align:right;font-family:monospace;font-size:12px;border-bottom:1px solid #f0eeea">${orderId || '—'}</td></tr>
              <tr><td style="padding:8px 0;color:#77736e">Time (IST)</td><td style="padding:8px 0;text-align:right">${timestamp}</td></tr>
            </table>
            <p style="font-size:12px;color:#77736e;margin-top:20px">This is an automated notification from your payment system.</p>
          </div>
        `,
        ...(attachment ? { attachments: [attachment] } : {}),
      }
    : null;

  // Send both in parallel; one failure won't block the other
  const results = await Promise.allSettled([
    transporter.sendMail(customerMail),
    adminMail ? transporter.sendMail(adminMail) : Promise.resolve(),
  ]);

  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.error(
        `Email send failed (${i === 0 ? 'customer' : 'admin'}):`,
        r.reason?.message || r.reason
      );
    }
  });
};

/* ============================================================
   RAZORPAY CONTROLLERS
   ============================================================ */

export const createOrder = async (req, res) => {
  try {
    const { amount, currency = 'INR' } = req.body;

    if (!Number.isInteger(amount) || amount < 100 || amount > 100000000) {
      return res
        .status(400)
        .json({ error: 'Amount must be between ₹1 and ₹1,000,000, in paise' });
    }
    if (currency !== 'INR') {
      return res.status(400).json({ error: 'Only INR payments are supported' });
    }

    const { client, key_id } = getRazorpay();
    const order = await client.orders.create({
      amount,
      currency,
      receipt: `dgp_${Date.now()}`,
    });

    return res.status(201).json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      key: key_id,
    });
  } catch (error) {
    console.error('Razorpay order creation error:', error);
    return res.status(500).json({ error: 'Unable to create payment order' });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      // Optional — pass these from the frontend for email notifications
      name,
      email,
      amount,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment details' });
    }

    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return res
        .status(500)
        .json({ error: 'Payment verification is not configured' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    const expected = Buffer.from(expectedSignature, 'hex');
    const received = Buffer.from(razorpay_signature, 'hex');
    const isAuthentic =
      expected.length === received.length &&
      crypto.timingSafeEqual(expected, received);

    if (isAuthentic) {
      // Payment is authentic — update your DB, mark order as paid, etc.
      // Example: await Order.update({ status: 'paid' }, { where: { id: razorpay_order_id } });

      // Fire-and-forget email notifications (don't block the response)
      if (email) {
        sendPaymentEmails({
          customerEmail: email,
          customerName: name,
          amount: amount ? amount / 100 : 0, // paise → rupees
          currency: 'INR',
          paymentId: razorpay_payment_id,
          orderId: razorpay_order_id,
          provider: 'Razorpay',
        }).catch((err) => console.error('Email notification failed:', err));
      }

      return res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        payment_id: razorpay_payment_id,
      });
    }

    return res.status(400).json({
      success: false,
      error: 'Invalid signature — payment verification failed',
    });
  } catch (error) {
    console.error('Razorpay verification error:', error);
    return res
      .status(500)
      .json({ error: 'Internal server error during verification' });
  }
};

/* ============================================================
   PAYPAL CONTROLLERS
   ============================================================ */

export const createPayPalOrder = async (req, res) => {
  try {
    const { amount, currency = 'USD', name, email } = req.body;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res
        .status(400)
        .json({ error: 'Amount must be a positive number' });
    }
    if (currency === 'INR') {
      return res.status(400).json({
        error: 'PayPal does not support INR. Use USD or another supported currency.',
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
            description: 'Digital Growth Partner — Service payment',
            amount: {
              currency_code: currency,
              value: numericAmount.toFixed(2),
            },
          },
        ],
        payer: {
          ...(name ? { name: { given_name: name } } : {}),
          ...(email ? { email_address: email } : {}),
        },
        application_context: {
          brand_name: 'Digital Growth Partner',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'PAY_NOW',
        },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('PayPal create-order error:', data);
      return res.status(502).json({
        error: data?.message || 'Unable to create PayPal order',
        details: data?.details,
      });
    }

    return res.status(201).json({ id: data.id, status: data.status });
  } catch (error) {
    console.error('PayPal order creation error:', error);
    return res.status(500).json({ error: 'Unable to create PayPal order' });
  }
};

export const capturePayPalOrder = async (req, res) => {
  try {
    const { orderId } = req.body;
    if (!orderId) {
      return res.status(400).json({ error: 'Missing orderId' });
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
      console.error('PayPal capture error:', data);
      return res.status(502).json({
        error: data?.message || 'Unable to capture PayPal payment',
        details: data?.details,
      });
    }

    if (data.status !== 'COMPLETED') {
      return res.status(400).json({
        error: `PayPal payment not completed (status: ${data.status})`,
      });
    }

    const capture = data.purchase_units?.[0]?.payments?.captures?.[0] || null;

    // Payment is authentic — update your DB, mark order as paid, etc.
    // Example: await Order.update({ status: 'paid' }, { where: { id: orderId } });

    // Fire-and-forget email notifications (with PDF receipt)
    sendPaymentEmails({
      customerEmail: data.payer?.email_address,
      customerName: data.payer?.name?.given_name,
      amount: capture?.amount?.value,
      currency: capture?.amount?.currency_code || 'USD',
      paymentId: capture?.id,
      orderId: data.id,
      provider: 'PayPal',
    }).catch((err) => console.error('Email notification failed:', err));

    return res.status(200).json({
      success: true,
      message: 'PayPal payment captured successfully',
      order_id: data.id,
      capture_id: capture?.id || null,
      amount: capture?.amount || null,
      payer: data.payer || null,
    });
  } catch (error) {
    console.error('PayPal capture error:', error);
    return res
      .status(500)
      .json({ error: 'Internal server error during capture' });
  }
};

/* ============================================================
   PAYPAL WEBHOOK VERIFICATION (optional, production-ready stub)
   ============================================================ */

export const verifyPayPalWebhook = async (req, res) => {
  try {
    const webhookId = process.env.PAYPAL_WEBHOOK_ID;
    if (!webhookId) {
      return res
        .status(500)
        .json({ error: 'PayPal webhook is not configured' });
    }

    const {
      'paypal-auth-algo': authAlgo,
      'paypal-cert-url': certUrl,
      'paypal-transmission-id': transmissionId,
      'paypal-transmission-sig': transmissionSig,
      'paypal-transmission-time': transmissionTime,
    } = req.headers;

    if (
      !authAlgo ||
      !certUrl ||
      !transmissionId ||
      !transmissionSig ||
      !transmissionTime
    ) {
      return res.status(400).json({ error: 'Missing PayPal webhook headers' });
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
      return res.status(400).json({
        success: false,
        error: 'Invalid PayPal webhook signature',
        verification_status: data?.verification_status,
      });
    }

    // Event is verified — handle it (e.g. PAYMENT.CAPTURE.COMPLETED)
    // Example: await Order.update({ status: 'paid' }, { where: { id: req.body.resource?.supplementary_data?.related_ids?.order_id } });

    return res.status(200).json({ success: true, verified: true });
  } catch (error) {
    console.error('PayPal webhook verification error:', error);
    return res
      .status(500)
      .json({ error: 'Internal server error during webhook verification' });
  }
};