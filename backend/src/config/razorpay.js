import './env.js'; // loads .env

const keyId = process.env.RAZORPAY_KEY_ID || '';
const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

export const razorpay = Object.freeze({
  keyId,
  keySecret,
  webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  // Test keys only for now, so no real money can move by accident.
  enabled: keyId.startsWith('rzp_test_') && keySecret.length > 0,
});