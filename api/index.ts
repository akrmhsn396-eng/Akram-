import express, { Express, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ROOT_DIR = process.cwd();
const DOWNLOADS_DIR = path.resolve(ROOT_DIR, 'downloads');

const TEXTBEE_SEND_URL = 'https://api.textbee.dev/api/v1/gateway/send-sms';
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() ||
  (process.env.TEXTBEE_API_KEY?.trim()
    ? crypto
        .createHmac('sha256', process.env.TEXTBEE_API_KEY.trim())
        .update('akram-whatsapp-session-key-v1')
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));

interface OtpRecord {
  cid: string;
  codeHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

interface SessionPayload {
  sub: string;
  jti: string;
  iat: number;
  exp: number;
}

interface ChallengeMeta {
  cid: string;
  sub: string;
  exp: number;
}

const otpStore = new Map<string, OtpRecord>();
const revokedTokens = new Map<string, number>();
const usedChallenges = new Map<string, number>();
const challengeAttempts = new Map<string, { count: number; exp: number }>();

function normalizeE164Phone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function hashOtp(phone: string, code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${phone}:${code}`)
    .digest('hex');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  if (!/^[0-9a-f]+$/i.test(aHex) || !/^[0-9a-f]+$/i.test(bHex)) return false;
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function timingSafeUtf8Equal(aStr: string, bStr: string): boolean {
  const aBuf = Buffer.from(aStr, 'utf8');
  const bBuf = Buffer.from(bStr, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function createChallengeToken(cid: string, phone: string, code: string, exp: number): string {
  const meta: ChallengeMeta = { cid, sub: phone, exp };
  const metaB64 = Buffer.from(JSON.stringify(meta)).toString('base64url');
  const proofSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${metaB64}:${code}`)
    .digest('base64url');
  return `${metaB64}.${proofSig}`;
}

function parseChallengeMeta(
  challengeToken: string
): { metaB64: string; proofSig: string; meta: ChallengeMeta } | null {
  const parts = challengeToken.split('.');
  if (parts.length !== 2) return null;
  const [metaB64, proofSig] = parts;
  if (!metaB64 || !proofSig) return null;
  try {
    const meta = JSON.parse(Buffer.from(metaB64, 'base64url').toString('utf8')) as ChallengeMeta;
    if (!meta || typeof meta.cid !== 'string' || typeof meta.sub !== 'string' || typeof meta.exp !== 'number') {
      return null;
    }
    return { metaB64, proofSig, meta };
  } catch {
    return null;
  }
}

function signSessionToken(phone: string): { token: string; payload: SessionPayload } {
  const now = Date.now();
  const payload: SessionPayload = {
    sub: phone,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    payload,
  };
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeUtf8Equal(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.sub || !parsed.jti || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    if (revokedTokens.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token || null;
}

function resolveSafeDownloadFile(fileName: 'akram-whatsapp.apk' | 'apk-info.json'): string | null {
  const resolved = path.resolve(DOWNLOADS_DIR, fileName);
  if (!resolved.startsWith(DOWNLOADS_DIR + path.sep)) {
    return null;
  }
  return fs.existsSync(resolved) ? resolved : null;
}

function pruneExpiredState() {
  const now = Date.now();
  for (const [key, val] of otpStore.entries()) {
    if (now > val.expiresAt) otpStore.delete(key);
  }
  for (const [jti, exp] of revokedTokens.entries()) {
    if (now > exp) revokedTokens.delete(jti);
  }
  for (const [cid, exp] of usedChallenges.entries()) {
    if (now > exp) usedChallenges.delete(cid);
  }
  for (const [cid, entry] of challengeAttempts.entries()) {
    if (now > entry.exp) challengeAttempts.delete(cid);
  }
}

const ALLOWED_NATIVE_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_NATIVE_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, service: 'akram-whatsapp' });
  });

  // Check whether TextBee SMS gateway credentials are configured on the server
  app.get('/api/auth/config', (_req, res) => {
    const apiKey = process.env.TEXTBEE_API_KEY?.trim();
    const deviceId = process.env.TEXTBEE_DEVICE_ID?.trim();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      smsConfigured: Boolean(apiKey),
      hasDeviceId: Boolean(deviceId),
      provider: 'textbee.dev',
      otpLength: 6,
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
    });
  });

  // Send 6-digit OTP via TextBee.dev SMS Gateway
  app.post('/api/auth/send-otp', async (req, res) => {
    pruneExpiredState();

    const normalizedPhone = normalizeE164Phone(req.body?.phone);
    if (!normalizedPhone) {
      res.status(400).json({
        success: false,
        message: 'يرجى إدخال رقم هاتف دولي صحيح يبدأ برمز الدولة (مثال: +966501234567).',
      });
      return;
    }

    const apiKey = process.env.TEXTBEE_API_KEY?.trim();
    const deviceId = process.env.TEXTBEE_DEVICE_ID?.trim();

    if (!apiKey) {
      res.status(503).json({
        success: false,
        configured: false,
        message:
          'خدمة إرسال SMS عبر textbee.dev غير مفعّلة بعد. أضف TEXTBEE_API_KEY في إعدادات الأسرار (Secrets) ثم أعد المحاولة.',
      });
      return;
    }

    const existing = otpStore.get(normalizedPhone);
    const now = Date.now();
    if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({
        success: false,
        retryAfterSeconds: waitSeconds,
        message: `يرجى الانتظار ${waitSeconds} ثانية قبل طلب رمز جديد.`,
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const cid = crypto.randomUUID();
    const expiresAt = now + OTP_TTL_MS;
    const record: OtpRecord = {
      cid,
      codeHash: hashOtp(normalizedPhone, code),
      expiresAt,
      lastSentAt: now,
      attempts: 0,
    };
    otpStore.set(normalizedPhone, record);
    const challengeToken = createChallengeToken(cid, normalizedPhone, code, expiresAt);

    const smsBody: {
      recipients: string[];
      message: string;
      deviceId?: string;
    } = {
      recipients: [normalizedPhone],
      message: `رمز التحقق الخاص بك في واتساب أكرم هو: ${code}\nصالح لمدة 5 دقائق. لا تشاركه مع أي شخص.`,
    };
    if (deviceId) {
      smsBody.deviceId = deviceId;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const textbeeRes = await fetch(TEXTBEE_SEND_URL, {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(smsBody),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!textbeeRes.ok) {
        otpStore.delete(normalizedPhone);
        const errPayload = await textbeeRes.text().catch(() => '');
        console.error('TextBee SMS gateway error status:', textbeeRes.status, errPayload.slice(0, 200));

        if (textbeeRes.status === 401 || textbeeRes.status === 403) {
          res.status(502).json({
            success: false,
            message: 'تعذر المصادقة مع textbee.dev. تأكد من صحة TEXTBEE_API_KEY.',
          });
          return;
        }
        res.status(502).json({
          success: false,
          message: 'تعذر إرسال الرسالة النصية عبر بوابة textbee.dev. تأكد من اتصال جهاز الإرسال والـ Device ID.',
        });
        return;
      }

      res.json({
        success: true,
        phone: normalizedPhone,
        challengeToken,
        expiresInSeconds: OTP_TTL_MS / 1000,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
        message: 'تم إرسال رمز التحقق بنجاح عبر رسالة نصية SMS.',
      });
    } catch {
      clearTimeout(timeout);
      otpStore.delete(normalizedPhone);
      res.status(504).json({
        success: false,
        message: 'انتهت مهلة الاتصال ببوابة textbee.dev. يرجى المحاولة مرة أخرى.',
      });
    }
  });

  // Verify 6-digit OTP and issue signed Bearer session token
  app.post('/api/auth/verify-otp', (req, res) => {
    pruneExpiredState();

    const normalizedPhone = normalizeE164Phone(req.body?.phone);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const challengeToken =
      typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';

    if (!normalizedPhone || !/^\d{6}$/.test(code)) {
      res.status(400).json({
        success: false,
        message: 'يرجى إدخال رقم هاتف صحيح ورمز تحقق مكوّن من 6 أرقام.',
      });
      return;
    }

    const record = otpStore.get(normalizedPhone);
    if (record) {
      if (Date.now() > record.expiresAt) {
        otpStore.delete(normalizedPhone);
        res.status(400).json({
          success: false,
          message: 'انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.',
        });
        return;
      }

      if (record.attempts >= OTP_MAX_ATTEMPTS) {
        otpStore.delete(normalizedPhone);
        res.status(429).json({
          success: false,
          message: 'تم تجاوز الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد.',
        });
        return;
      }

      const submittedHash = hashOtp(normalizedPhone, code);
      if (!timingSafeHexEqual(submittedHash, record.codeHash)) {
        record.attempts += 1;
        const remaining = OTP_MAX_ATTEMPTS - record.attempts;
        if (remaining <= 0) {
          otpStore.delete(normalizedPhone);
        }
        res.status(401).json({
          success: false,
          remainingAttempts: Math.max(0, remaining),
          message:
            remaining > 0
              ? `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}`
              : 'تم استنفاد المحاولات المسموحة. اطلب رمزاً جديداً.',
        });
        return;
      }

      // Single-use OTP: delete immediately and record challenge ID
      otpStore.delete(normalizedPhone);
      usedChallenges.set(record.cid, record.expiresAt);
    } else if (challengeToken) {
      // Stateless fallback for serverless cold starts when in-memory otpStore is unavailable
      const parsedChallenge = parseChallengeMeta(challengeToken);
      if (!parsedChallenge || parsedChallenge.meta.sub !== normalizedPhone) {
        res.status(400).json({
          success: false,
          message: 'لا يوجد رمز تحقق نشط لهذا الرقم. اطلب رمزاً جديداً.',
        });
        return;
      }

      const { metaB64, proofSig, meta } = parsedChallenge;
      if (Date.now() > meta.exp) {
        res.status(400).json({
          success: false,
          message: 'انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.',
        });
        return;
      }

      if (usedChallenges.has(meta.cid)) {
        res.status(400).json({
          success: false,
          message: 'تم استخدام رمز التحقق مسبقاً. يرجى طلب رمز جديد.',
        });
        return;
      }

      const attemptEntry = challengeAttempts.get(meta.cid) || { count: 0, exp: meta.exp };
      if (attemptEntry.count >= OTP_MAX_ATTEMPTS) {
        res.status(429).json({
          success: false,
          message: 'تم تجاوز الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد.',
        });
        return;
      }

      const expectedProofSig = crypto
        .createHmac('sha256', SESSION_SECRET)
        .update(`${metaB64}:${code}`)
        .digest('base64url');

      if (!timingSafeUtf8Equal(proofSig, expectedProofSig)) {
        attemptEntry.count += 1;
        challengeAttempts.set(meta.cid, attemptEntry);
        const remaining = OTP_MAX_ATTEMPTS - attemptEntry.count;
        res.status(401).json({
          success: false,
          remainingAttempts: Math.max(0, remaining),
          message:
            remaining > 0
              ? `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}`
              : 'تم استنفاد المحاولات المسموحة. اطلب رمزاً جديداً.',
        });
        return;
      }

      usedChallenges.set(meta.cid, meta.exp);
      challengeAttempts.delete(meta.cid);
    } else {
      res.status(400).json({
        success: false,
        message: 'لا يوجد رمز تحقق نشط لهذا الرقم. اطلب رمزاً جديداً.',
      });
      return;
    }

    const { token, payload } = signSessionToken(normalizedPhone);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      token,
      phone: normalizedPhone,
      verifiedAt: payload.iat,
      expiresAt: payload.exp,
    });
  });

  // Verify current Bearer session
  app.get('/api/auth/me', (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ authenticated: false });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: true,
      phone: payload.sub,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
    });
  });

  // Revoke current Bearer session
  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ success: false });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ success: false });
      return;
    }
    revokedTokens.set(payload.jti, payload.exp);
    res.json({ success: true });
  });

  // APK metadata endpoint
  app.get('/api/apk/info', (_req, res) => {
    const apkPath = resolveSafeDownloadFile('akram-whatsapp.apk');
    const infoPath = resolveSafeDownloadFile('apk-info.json');

    if (!apkPath) {
      res.status(404).json({
        available: false,
        message: 'حزمة التثبيت غير متوفرة حالياً على السيرفر.',
      });
      return;
    }

    try {
      const stat = fs.statSync(apkPath);
      let metadata: Record<string, unknown> = {};
      if (infoPath) {
        metadata = JSON.parse(fs.readFileSync(infoPath, 'utf-8'));
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        available: true,
        downloadUrl: '/api/download/apk',
        fileName: 'akram-whatsapp.apk',
        sizeBytes: stat.size,
        sizeMB: (stat.size / (1024 * 1024)).toFixed(2),
        ...metadata,
      });
    } catch {
      res.status(500).json({
        available: false,
        message: 'تعذر قراءة بيانات حزمة التثبيت.',
      });
    }
  });

  // Real APK file download endpoint
  app.get('/api/download/apk', (req, res) => {
    const apkPath = resolveSafeDownloadFile('akram-whatsapp.apk');
    if (!apkPath) {
      res.status(404).json({ error: 'APK file not found' });
      return;
    }

    const stat = fs.statSync(apkPath);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="akram-whatsapp.apk"');
    res.setHeader('Content-Length', stat.size.toString());
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache');

    if (req.method === 'HEAD') {
      res.status(200).end();
      return;
    }

    const stream = fs.createReadStream(apkPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).end();
      }
    });
    stream.pipe(res);
  });

  return app;
}

const app = createApiApp();

// Restore original /api/<subpath> when Vercel rewrites /api/* -> /api/index?__vpath=...
export default function vercelHandler(req: Request, res: Response) {
  const rawUrl = req.url || '/';
  if (rawUrl.includes('__vpath=')) {
    try {
      const parsed = new URL(rawUrl, 'http://localhost');
      const vpath = parsed.searchParams.get('__vpath');
      parsed.searchParams.delete('__vpath');
      const qs = parsed.searchParams.toString();
      if (
        vpath !== null &&
        (parsed.pathname === '/api/index' ||
          parsed.pathname === '/api/index.ts' ||
          parsed.pathname === '/api')
      ) {
        const cleanSubpath = vpath.replace(/^\/+/, '');
        req.url = `/api/${cleanSubpath}${qs ? `?${qs}` : ''}`;
      } else {
        req.url = `${parsed.pathname}${qs ? `?${qs}` : ''}`;
      }
    } catch {
      // keep original req.url on parse fallback
    }
  }
  return app(req, res);
}
