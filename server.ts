import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import path from 'path';
import QRCode from 'qrcode';
import { fileURLToPath } from 'url';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminAuth = getAuth();

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

const OTP_SECRET = process.env.OTP_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

interface OtpEntry {
  hash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  lockedUntil: number;
  channel: 'email' | 'sms';
}

const otpStore = new Map<string, OtpEntry>();

function hashOtp(target: string, code: string): string {
  return crypto.createHmac('sha256', OTP_SECRET).update(`${target}:${code}`).digest('hex');
}

function getSmtpTransporter() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function sendRealSms(to: string, body: string): Promise<{ sent: boolean; reason?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_PHONE_NUMBER?.trim();
  if (!sid || !token || !from) {
    return {
      sent: false,
      reason: 'SMS gateway is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER in environment secrets.',
    };
  }

  const normalizedTo = to.startsWith('+') ? to : `+91${to.replace(/\D/g, '')}`;
  const params = new URLSearchParams({
    To: normalizedTo,
    From: from,
    Body: body,
  });

  const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Twilio SMS delivery failed (${resp.status}): ${errText}`);
  }

  return { sent: true };
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

import { SEED_PRODUCTS } from './src/data/seedCatalog.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Allow requests from the authorized Netlify production domain, Cloud Run preview URLs, and localhost
  const ALLOWED_ORIGINS = new Set<string>([
    'https://navodayamart.netlify.app',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  if (process.env.APP_URL) {
    ALLOWED_ORIGINS.add(process.env.APP_URL.replace(/\/+$/, ''));
  }

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (ALLOWED_ORIGINS.has(origin) ||
        /^https:\/\/[a-z0-9-]+-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(origin) ||
        /^https:\/\/navodayamart\.netlify\.app$/i.test(origin))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Google Search Console HTML verification
  app.get('/google556bd4b1aa874639.html', (_req, res) => {
    res.type('text/html').send('google-site-verification: google556bd4b1aa874639.html\n');
  });

  // Dynamic robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.PUBLIC_SITE_URL || process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /owner-dashboard\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  // Dynamic XML Sitemap covering all storefront routes and products
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const today = new Date().toISOString().slice(0, 10);
    const staticPages = [
      { path: '/', priority: '1.0', changefreq: 'daily' },
      { path: '/products', priority: '0.95', changefreq: 'daily' },
      { path: '/categories', priority: '0.9', changefreq: 'weekly' },
      { path: '/about', priority: '0.7', changefreq: 'monthly' },
      { path: '/contact', priority: '0.7', changefreq: 'monthly' },
      { path: '/help-desk', priority: '0.6', changefreq: 'weekly' },
      { path: '/order-tracking', priority: '0.6', changefreq: 'weekly' },
      { path: '/privacy', priority: '0.4', changefreq: 'yearly' },
      { path: '/terms', priority: '0.4', changefreq: 'yearly' },
    ];
    const productUrls = SEED_PRODUCTS.map((p) => ({
      path: `/product/${encodeURIComponent(p.id)}`,
      priority: '0.85',
      changefreq: 'weekly',
    }));

    const urlsXml = [...staticPages, ...productUrls]
      .map(
        (u) =>
          `  <url>\n    <loc>${baseUrl}${u.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`
    );
  });

  // Public integration capabilities check (never returns secret values)
  app.get('/api/capabilities', (_req, res) => {
    const emailOtpReady = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
    const smsOtpReady = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
    const razorpayReady = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    res.json({
      emailOtpReady,
      smsOtpReady,
      razorpayReady,
      razorpayKeyId: razorpayReady ? process.env.RAZORPAY_KEY_ID : null,
      upiId: '7001830925@fam',
    });
  });

  // Generate genuine scannable UPI QR Code for exact payable amount
  app.get('/api/payments/upi-qr', async (req, res) => {
    try {
      const amount = Number(req.query.amount || 0);
      const orderRef = String(req.query.ref || 'NAVODAYA-ORDER').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      const upiId = String(req.query.upiId || '7001830925@fam').trim();
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ error: 'Valid positive amount is required' });
      }
      const formattedAmount = amount.toFixed(2);
      const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('NAVODAYA MART')}&am=${formattedAmount}&cu=INR&tn=${encodeURIComponent(`Order ${orderRef}`)}`;
      const qrDataUrl = await QRCode.toDataURL(upiUri, {
        width: 280,
        margin: 2,
        color: { dark: '#0f2a4a', light: '#ffffff' },
      });
      res.json({ upiUri, qrDataUrl, amount: formattedAmount, upiId });
    } catch (err) {
      console.error('QR generation error:', err);
      res.status(500).json({ error: 'Failed to generate UPI QR code' });
    }
  });

  // Genuine OTP Send (Email via SMTP or SMS via Twilio; never simulated)
  app.post('/api/otp/send', requireAuth, async (req: AuthRequest, res) => {
    try {
      const channel = req.body?.channel === 'sms' ? 'sms' : 'email';
      const targetRaw = String(req.body?.target || '').trim();
      if (!targetRaw || targetRaw.length > 160) {
        return res.status(400).json({ error: 'Valid email or mobile number is required' });
      }

      const key = `${req.user!.uid}:${channel}:${targetRaw.toLowerCase()}`;
      const existing = otpStore.get(key);
      const now = Date.now();

      if (existing && existing.lockedUntil > now) {
        const waitSec = Math.ceil((existing.lockedUntil - now) / 1000);
        return res.status(429).json({ error: `Too many failed attempts. Please try again in ${waitSec}s.` });
      }

      if (existing && now - existing.lastSentAt < 45_000) {
        const waitSec = Math.ceil((45_000 - (now - existing.lastSentAt)) / 1000);
        return res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
      }

      const code = String(crypto.randomInt(100000, 999999));

      if (channel === 'email') {
        const transporter = getSmtpTransporter();
        if (!transporter) {
          return res.status(503).json({
            error: 'Email OTP service is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in Secrets, or continue with your Google-verified account.',
            code: 'SMTP_NOT_CONFIGURED',
          });
        }
        await transporter.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: targetRaw,
          subject: 'NAVODAYA MART — Your Verification Code',
          text: `Your NAVODAYA MART verification code is ${code}. It expires in 5 minutes. Do not share this code with anyone.`,
          html: `<div style="font-family:sans-serif;padding:24px;color:#0f172a;"><h2>NAVODAYA MART Verification</h2><p>Your 6-digit verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px;color:#0f2a4a;">${code}</p><p>This code expires in 5 minutes.</p></div>`,
        });
      } else {
        const smsResult = await sendRealSms(
          targetRaw,
          `NAVODAYA MART: Your OTP verification code is ${code}. Valid for 5 minutes.`
        );
        if (!smsResult.sent) {
          return res.status(503).json({
            error: smsResult.reason,
            code: 'SMS_NOT_CONFIGURED',
          });
        }
      }

      otpStore.set(key, {
        hash: hashOtp(key, code),
        expiresAt: now + 5 * 60_000,
        lastSentAt: now,
        attempts: 0,
        lockedUntil: 0,
        channel,
      });

      res.json({
        sent: true,
        channel,
        expiresInSeconds: 300,
        resendCooldownSeconds: 45,
      });
    } catch (err: any) {
      console.error('OTP send error:', err);
      res.status(500).json({ error: err?.message || 'Failed to send OTP' });
    }
  });

  // Genuine OTP Verify
  app.post('/api/otp/verify', requireAuth, (req: AuthRequest, res) => {
    const channel = req.body?.channel === 'sms' ? 'sms' : 'email';
    const targetRaw = String(req.body?.target || '').trim();
    const code = String(req.body?.code || '').trim();

    if (!targetRaw || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Enter a valid 6-digit numeric OTP code' });
    }

    const key = `${req.user!.uid}:${channel}:${targetRaw.toLowerCase()}`;
    const entry = otpStore.get(key);
    const now = Date.now();

    if (!entry) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new code.' });
    }
    if (entry.lockedUntil > now) {
      const waitSec = Math.ceil((entry.lockedUntil - now) / 1000);
      return res.status(429).json({ error: `Verification locked due to repeated attempts. Try again in ${waitSec}s.` });
    }
    if (entry.expiresAt < now) {
      otpStore.delete(key);
      return res.status(400).json({ error: 'OTP has expired. Please request a new code.' });
    }

    const candidateHash = hashOtp(key, code);
    const expectedBuf = Buffer.from(entry.hash, 'hex');
    const candidateBuf = Buffer.from(candidateHash, 'hex');

    if (expectedBuf.length !== candidateBuf.length || !crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
      entry.attempts += 1;
      if (entry.attempts >= 5) {
        entry.lockedUntil = now + 15 * 60_000;
      }
      otpStore.set(key, entry);
      const remaining = Math.max(0, 5 - entry.attempts);
      return res.status(400).json({
        error: remaining > 0 ? `Incorrect OTP. ${remaining} attempt(s) remaining.` : 'Maximum OTP attempts exceeded. Locked for 15 minutes.',
      });
    }

    otpStore.delete(key);
    res.json({ verified: true, target: targetRaw, channel });
  });

  // Razorpay Create Order
  app.post('/api/payments/razorpay/create-order', requireAuth, async (req: AuthRequest, res) => {
    try {
      const keyId = process.env.RAZORPAY_KEY_ID?.trim();
      const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
      if (!keyId || !keySecret) {
        return res.status(503).json({
          error: 'Razorpay gateway credentials are not configured. Use Direct UPI QR (7001830925@fam) with UTR verification or COD.',
          code: 'RAZORPAY_NOT_CONFIGURED',
        });
      }

      const amountInr = Number(req.body?.amount || 0);
      const receipt = String(req.body?.receipt || `NM_${Date.now()}`).slice(0, 40);
      if (!Number.isFinite(amountInr) || amountInr <= 0) {
        return res.status(400).json({ error: 'Invalid payable amount' });
      }

      const amountPaise = Math.round(amountInr * 100);
      const resp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            customerUid: req.user!.uid,
            platform: 'NAVODAYA MART',
          },
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        return res.status(resp.status).json({ error: data?.error?.description || 'Failed to create Razorpay order' });
      }

      res.json({
        orderId: data.id,
        amount: data.amount,
        currency: data.currency,
        keyId,
      });
    } catch (err: any) {
      console.error('Razorpay order error:', err);
      res.status(500).json({ error: err?.message || 'Payment gateway error' });
    }
  });

  // Razorpay Verify HMAC Signature
  app.post('/api/payments/razorpay/verify', requireAuth, (req: AuthRequest, res) => {
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keySecret) {
      return res.status(503).json({ error: 'Razorpay key secret not configured' });
    }
    const orderId = String(req.body?.razorpay_order_id || '');
    const paymentId = String(req.body?.razorpay_payment_id || '');
    const signature = String(req.body?.razorpay_signature || '');
    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ error: 'Missing payment verification parameters' });
    }

    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const a = Buffer.from(expectedSig, 'hex');
    const b = Buffer.from(signature, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(400).json({ verified: false, error: 'Payment signature mismatch' });
    }

    res.json({ verified: true, gatewayOrderId: orderId, gatewayPaymentId: paymentId });
  });

  // Genuine Order / Status Email & SMS Dispatch (when SMTP / Twilio configured)
  app.post('/api/notifications/dispatch', requireAuth, async (req: AuthRequest, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
      const subject = String(req.body?.subject || 'NAVODAYA MART Update').slice(0, 140);
      const message = String(req.body?.message || '').slice(0, 600);

      if (!message) {
        return res.status(400).json({ error: 'Message body is required' });
      }

      const results: { emailSent: boolean; smsSent: boolean } = { emailSent: false, smsSent: false };

      const transporter = getSmtpTransporter();
      if (transporter && email) {
        try {
          await transporter.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to: email,
            subject,
            text: message,
          });
          results.emailSent = true;
        } catch (emailErr) {
          console.error('Notification email dispatch failed:', emailErr);
        }
      }

      if (phone) {
        try {
          const sms = await sendRealSms(phone, message);
          results.smsSent = sms.sent;
        } catch (smsErr) {
          console.error('Notification SMS dispatch failed:', smsErr);
        }
      }

      res.json(results);
    } catch (err) {
      console.error('Notification dispatch error:', err);
      res.status(500).json({ error: 'Failed to dispatch notification' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NAVODAYA MART server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
