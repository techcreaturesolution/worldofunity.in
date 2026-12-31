import 'dotenv/config';

const list = (v: string | undefined): string[] =>
  (v || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const bool = (v: string | undefined, def = false): boolean => (v === undefined || v === '' ? def : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));
const num = (v: string | undefined, def: number): number => (v === undefined || v === '' || Number.isNaN(Number(v)) ? def : Number(v));

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: num(process.env.PORT, 5000),
  trustProxy: (/^\d+$/.test(process.env.TRUST_PROXY || '') ? Number(process.env.TRUST_PROXY) : bool(process.env.TRUST_PROXY, false)) as number | boolean,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/worldofunity',
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '7d') as `${number}${'s' | 'm' | 'h' | 'd'}` | number,
  clientOrigins: list(process.env.CLIENT_ORIGIN || 'http://localhost:5173'),
  publicUrl: (process.env.PUBLIC_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  uploadMaxKb: num(process.env.UPLOAD_MAX_KB, 2048),
  // Unpaid Razorpay orders release their stock after this many minutes.
  paymentHoldMinutes: num(process.env.PAYMENT_HOLD_MINUTES, 30),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: num(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'World of Unity <no-reply@worldofunity.in>',
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  shipway: {
    authToken: (process.env.SHIPWAY_AUTH_TOKEN || '').replace(/^Basic\s+/i, '').trim(),
    email: process.env.SHIPWAY_EMAIL || '',
    licenseKey: process.env.SHIPWAY_LICENSE_KEY || '',
    baseUrl: (process.env.SHIPWAY_BASE_URL || 'https://app.shipway.com/api').replace(/\/+$/, ''),
    warehouseId: process.env.SHIPWAY_WAREHOUSE_ID || '',
    webhookToken: process.env.SHIPWAY_WEBHOOK_TOKEN || '',
  },
  // Without provider keys, payments and shipments run in demo mode (never in production).
  demoMode: (process.env.NODE_ENV || 'development') !== 'production' && bool(process.env.DEMO_MODE, true),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'worldofunity',
  },
};

export const razorpayLive = () => Boolean(env.razorpay.keyId && env.razorpay.keySecret);
export const shipwayLive = () => Boolean(env.shipway.authToken || (env.shipway.email && env.shipway.licenseKey));
export const cloudinaryLive = () => Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);

export function assertSecureConfig() {
  const devLike = ['development', 'test'].includes(process.env.NODE_ENV ?? '');
  if (!devLike && env.jwtSecret === 'change-me-in-production') {
    throw new Error('Set JWT_SECRET to a long random value (or NODE_ENV=development for local use)');
  }
}
