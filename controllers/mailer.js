import nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';
import { env } from './providers.js';

const pdf = (lines) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
  doc.fontSize(20).fillColor('#f26722').text('Digital Growth Partner').moveDown();
  doc.fontSize(14).fillColor('#20201f').text('Payment invoice').moveDown();
  doc.fontSize(11);
  lines.forEach((line) => doc.text(line));
  doc.end();
});

export const money = (minor, currency) => `${currency} ${(minor / 100).toFixed(2)}`;

export const send = async (to, subject, lines, invoiceId) => {
  const port = Number(process.env.SMTP_PORT) || 587;
  // Existing deployments use SMTP_PASSWORD; accept the setup guide's SMTP_PASS too.
  const smtpPassword = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;
  if (!smtpPassword) throw new Error('Missing env SMTP_PASS (or SMTP_PASSWORD)');
  const transport = nodemailer.createTransport({
    host: env('SMTP_HOST'), port, secure: port === 465,
    auth: { user: env('SMTP_USER'), pass: smtpPassword },
    connectionTimeout: 8000, socketTimeout: 8000,
  });
  await transport.sendMail({
    from: `"Digital Growth Partner" <${env('SMTP_USER')}>`,
    to, subject, text: lines.join('\n'),
    attachments: invoiceId ? [{ filename: `invoice-${invoiceId}.pdf`, content: await pdf(lines) }] : [],
  });
};
