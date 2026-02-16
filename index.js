require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;

// Email Transporter (Gmail)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER, // User must set this
    pass: process.env.GMAIL_APP_PASSWORD, // User must set this (App Password, not login password)
  },
});

app.use(cors());
app.use(bodyParser.json());

// Mock Database for OTPs
const otpStore = {};

app.get('/', (req, res) => {
  res.send('CINIX Backend is Running');
});

// --- STRIPE PAYMENT INTENT ---
app.post('/create-payment-intent', async (req, res) => {
  try {
    const { amount, currency } = req.body;

    // Create a PaymentIntent with the order amount and currency
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount, // Amount in smallest currency unit (e.g., paise for INR)
      currency: currency || 'inr',
      automatic_payment_methods: {
        enabled: true,
      },
    });

    res.send({
      clientSecret: paymentIntent.client_secret,
    });
  } catch (e) {
    console.error(e);
    res.status(400).send({ error: e.message });
  }
});

// --- OTP GENERATION (Mock) ---
app.post('/send-otp', (req, res) => {
  const { contact } = req.body;
  // In production, integrate functionality to send SMS/Email here.
  // For now, we generate a fixed or random OTP and log it.

  const otp = '123456'; // Fixed for demo, or Math.floor(100000 + Math.random() * 900000).toString();
  otpStore[contact] = otp;

  console.log(`OTP for ${contact}: ${otp}`);

  res.json({ success: true, message: 'OTP sent successfully' });
});

// --- OTP VERIFICATION ---
app.post('/verify-otp', (req, res) => {
  const { contact, otp } = req.body;

  if (otpStore[contact] === otp) {
    delete otpStore[contact]; // Invalidate after use
    res.json({ success: true, token: 'mock-session-token-123', message: 'Verification successful' });
  } else {
    res.status(400).json({ success: false, message: 'Invalid OTP' });
  }
});



// --- EMAIL NOTIFICATION ---
app.post('/send-email', async (req, res) => {
  const { email, subject, text, html } = req.body;

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    return res.status(503).json({ success: false, message: 'Email credentials not set in .env' });
  }

  const mailOptions = {
    from: `"Cinix Movie Booking" <${process.env.GMAIL_USER}>`,
    to: email,
    subject: subject || 'Booking Confirmation',
    text: text,
    html: html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent: ' + info.response);
    res.json({ success: true, message: 'Email sent successfully' });
  } catch (error) {
    console.error('Email error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
