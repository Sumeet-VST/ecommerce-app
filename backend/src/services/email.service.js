import nodemailer from 'nodemailer';
import { config } from '../config/env.js';
import { pool } from '../config/db.js';

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
const port = Number(SMTP_PORT) || 465;

const transporter =
  SMTP_HOST && SMTP_USER && SMTP_PASS
    ? nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      })
    : null;

const escapeHtml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const send = async ({ to, subject, text }) => {
  if (process.env.BREVO_API_KEY) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'ShopEase', email: process.env.MAIL_FROM },
        to: [{ email: to }],
        subject,
        textContent: text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Email API error ${res.status}: ${await res.text()}`);
    return;
  }
  if (!transporter) {
    if (config.isProd) console.warn('[email] Not configured; email not sent');
    else console.log(`\n[email:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  const html = `<div style="font-family:Arial,sans-serif;white-space:pre-line">${escapeHtml(text)}</div>`;
  await transporter.sendMail({ from: `"ShopEase" <${SMTP_USER}>`, to, subject, text, html });
};

export const sendPasswordResetEmail = ({ to, name, resetUrl }) =>
  send({
    to,
    subject: 'Reset your ShopEase password',
    text: `Hi ${name},\n\nReset your password here:\n${resetUrl}\n\nIf you didn't ask for this, ignore this email.`,
  });

// Accepts an order id or order number. Never throws, so an email problem can't break an order.
export const sendOrderEmail = async (ref) => {
  try {
    const column = String(ref).startsWith('ORD') ? 'order_number' : 'id';
    const { rows } = await pool.query(`SELECT * FROM orders WHERE ${column} = $1`, [ref]);
    const o = rows[0];
    if (!o) return;
    const status = o.order_status.replaceAll('_', ' ');
    await send({
      to: o.customer_email,
      subject: `Order ${o.order_number}: ${status}`,
      text: `Hi ${o.customer_name},\n\nYour order ${o.order_number} is now: ${status}.\nTotal: Rs. ${o.total_amount}\n\nView it: ${config.clientUrl}/orders/${o.order_number}`,
    });
  } catch (err) {
    console.error('Order email failed:', err.message);
  }
};