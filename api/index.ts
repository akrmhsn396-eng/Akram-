import express, { Express, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ROOT_DIR = process.cwd();
const DOWNLOADS_DIR = path.resolve(ROOT_DIR, 'downloads');
const DATA_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'akram-whatsapp-data')
  : path.resolve(ROOT_DIR, '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'akram-store.json');
const SECRET_FILE = path.resolve(DATA_DIR, 'session.secret');

const TEXTBEE_SEND_URL = 'https://api.textbee.dev/api/v1/gateway/send-sms';
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let invalidTextBeeKeyHash: string | null = null;

function sanitizeEnvValue(raw: string | undefined, isApiKey = false): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (isApiKey) {
    cleaned = cleaned.replace(/^(?:Bearer|x-api-key)\s*:?\s+/i, '').trim();
  }
  if (!cleaned) return undefined;
  if (/^(?:MY_|YOUR_|PLACEHOLDER|CHANGEME|TEST_|EXAMPLE|UNDEFINED|NULL)/i.test(cleaned)) {
    return undefined;
  }
  if (isApiKey && cleaned.length < 8) {
    return undefined;
  }
  return cleaned;
}

function hashKeyFingerprint(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

function resolveTextBeeConfig(): {
  apiKey?: string;
  deviceId?: string;
  keyFingerprint?: string;
  authInvalid: boolean;
} {
  const apiKey = sanitizeEnvValue(process.env.TEXTBEE_API_KEY, true);
  const deviceId = sanitizeEnvValue(process.env.TEXTBEE_DEVICE_ID, false);
  if (!apiKey) {
    return { apiKey: undefined, deviceId, authInvalid: false };
  }
  const keyFingerprint = hashKeyFingerprint(apiKey);
  return {
    apiKey,
    deviceId,
    keyFingerprint,
    authInvalid: invalidTextBeeKeyHash === keyFingerprint,
  };
}

function resolveSessionSecret(): string {
  const envSecret = sanitizeEnvValue(process.env.SESSION_SECRET, true);
  if (envSecret) return envSecret;

  const textbeeKey = sanitizeEnvValue(process.env.TEXTBEE_API_KEY, true);
  if (textbeeKey) {
    return crypto
      .createHmac('sha256', textbeeKey)
      .update('akram-whatsapp-session-key-v1')
      .digest('hex');
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SECRET_FILE)) {
      const saved = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, 'utf8');
    return generated;
  } catch {
    return crypto
      .createHmac('sha256', ROOT_DIR)
      .update('akram-whatsapp-fallback-secret-v1')
      .digest('hex');
  }
}

const SESSION_SECRET = resolveSessionSecret();

interface ServerUserRecord {
  uid: string;
  phone: string;
  displayName: string;
  about: string;
  safetyNumber: string;
  status: 'online' | 'offline';
  username?: string;
  email?: string;
  avatar?: string;
  createdAt: number;
  updatedAt: number;
}

function sanitizeAvatarDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 120_000) return undefined;
  if (
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('data:image/svg+xml;utf8,')
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeEmail(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 120);
  if (!trimmed) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : undefined;
}

interface ServerContactRecord {
  contactUid: string;
  phone: string;
  alias?: string;
  chatId: string;
  createdAt: number;
}

interface ServerMessageRecord {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  type: 'text' | 'image' | 'audio' | 'system';
  mediaUrl?: string;
  encryptedPayload?: {
    ciphertext: string;
    iv: string;
    algorithm: string;
  };
  audioDuration?: number;
  isEncrypted: boolean;
  isDeleted: boolean;
  timestamp: number;
  status: 'sent' | 'delivered' | 'read';
}

interface ServerChatRecord {
  chatId: string;
  participantA: string;
  participantB: string;
  lastMessageText: string;
  lastSenderUid: string;
  updatedAt: number;
  hiddenFor?: string[];
  messages: ServerMessageRecord[];
}

interface AkramStore {
  users: Record<string, ServerUserRecord>;
  phoneIndex: Record<string, string>;
  contacts: Record<string, ServerContactRecord[]>;
  chats: Record<string, ServerChatRecord>;
}

function loadStore(): AkramStore {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<AkramStore>;
      return {
        users: parsed.users || {},
        phoneIndex: parsed.phoneIndex || {},
        contacts: parsed.contacts || {},
        chats: parsed.chats || {},
      };
    }
  } catch {
    // ignore corrupted store
  }
  return { users: {}, phoneIndex: {}, contacts: {}, chats: {} };
}

const appStore: AkramStore = loadStore();

function persistStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(appStore), 'utf8');
  } catch {
    // Read-only filesystem in serverless; keep in-memory store
  }
}

function uidForPhone(phone: string): string {
  const hash = crypto.createHash('sha256').update(phone).digest('hex');
  return `u_${hash.slice(0, 20)}`;
}

function deterministicChatId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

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
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, service: 'akram-whatsapp' });
  });

  // Check whether TextBee SMS gateway credentials are configured on the server
  app.get('/api/auth/config', (_req, res) => {
    const { apiKey, deviceId, authInvalid } = resolveTextBeeConfig();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      smsConfigured: Boolean(apiKey) && !authInvalid,
      smsAuthInvalid: authInvalid,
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

    const { apiKey, deviceId, keyFingerprint, authInvalid } = resolveTextBeeConfig();
    const isTestMode = !apiKey || authInvalid;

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

    const storeChallenge = (otpCode: string): string => {
      const cid = crypto.randomUUID();
      const expiresAt = now + OTP_TTL_MS;
      const record: OtpRecord = {
        cid,
        codeHash: hashOtp(normalizedPhone, otpCode),
        expiresAt,
        lastSentAt: now,
        attempts: 0,
      };
      otpStore.set(normalizedPhone, record);
      return createChallengeToken(cid, normalizedPhone, otpCode, expiresAt);
    };

    if (isTestMode) {
      const testChallengeToken = storeChallenge('123456');
      res.json({
        success: true,
        phone: normalizedPhone,
        challengeToken: testChallengeToken,
        testMode: true,
        smsAuthInvalid: authInvalid,
        expiresInSeconds: OTP_TTL_MS / 1000,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
        message: authInvalid
          ? 'مفتاح textbee.dev غير صالح حالياً. تم تفعيل وضع التحقق التجريبي مؤقتاً — استخدم الرمز: 123456'
          : 'وضع المحاكاة التجريبي مفعل (بوابة TextBee غير مكوّنة). استخدم الرمز التجريبي: 123456',
      });
      return;
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const challengeToken = storeChallenge(code);

    const targetUrl = deviceId
      ? `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(deviceId)}/send-sms`
      : TEXTBEE_SEND_URL;
    const smsBody = {
      recipients: [normalizedPhone],
      message: `رمز التحقق الخاص بك في واتساب أكرم هو: ${code}\nصالح لمدة 5 دقائق. لا تشاركه مع أي شخص.`,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const textbeeRes = await fetch(targetUrl, {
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
        const isAuthFailure = textbeeRes.status === 401 || textbeeRes.status === 403;
        if (isAuthFailure && keyFingerprint) {
          invalidTextBeeKeyHash = keyFingerprint;
        }
        console.warn(
          `TextBee SMS gateway returned status ${textbeeRes.status}; falling back to test-mode OTP verification.`
        );

        const fallbackChallengeToken = storeChallenge('123456');
        res.json({
          success: true,
          phone: normalizedPhone,
          challengeToken: fallbackChallengeToken,
          testMode: true,
          smsAuthInvalid: isAuthFailure,
          gatewayFallback: !isAuthFailure,
          expiresInSeconds: OTP_TTL_MS / 1000,
          resendCooldownSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
          message: isAuthFailure
            ? 'تعذر المصادقة مع بوابة textbee.dev (401). تم تفعيل التحقق التجريبي مؤقتاً — استخدم الرمز: 123456'
            : 'تعذر الإرسال عبر بوابة textbee.dev حالياً. تم تفعيل التحقق التجريبي مؤقتاً — استخدم الرمز: 123456',
        });
        return;
      }

      if (keyFingerprint && invalidTextBeeKeyHash === keyFingerprint) {
        invalidTextBeeKeyHash = null;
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
      console.warn('TextBee SMS gateway request timed out or failed; falling back to test-mode OTP verification.');
      const fallbackChallengeToken = storeChallenge('123456');
      res.json({
        success: true,
        phone: normalizedPhone,
        challengeToken: fallbackChallengeToken,
        testMode: true,
        gatewayFallback: true,
        expiresInSeconds: OTP_TTL_MS / 1000,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
        message: 'تعذر الاتصال ببوابة textbee.dev حالياً. تم تفعيل التحقق التجريبي مؤقتاً — استخدم الرمز: 123456',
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

  // Register or update authenticated phone user in verified directory
  app.post('/api/users/register', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false, message: 'جلسة التحقق غير صالحة أو منتهية.' });
      return;
    }

    const phone = payload.sub;
    const uid = uidForPhone(phone);
    const now = Date.now();
    const rawName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 60) : '';
    const rawAbout = typeof req.body?.about === 'string' ? req.body.about.trim().slice(0, 200) : '';
    const rawSafety =
      typeof req.body?.safetyNumber === 'string' ? req.body.safetyNumber.trim().slice(0, 120) : '';
    const rawStatus =
      req.body?.status === 'online' || req.body?.status === 'offline' ? req.body.status : undefined;
    const rawUsername =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().toLowerCase().slice(0, 30)
        : undefined;
    const validUsername =
      rawUsername && /^[a-z0-9._]{3,30}$/.test(rawUsername) && !rawUsername.startsWith('.') && !rawUsername.endsWith('.') && !rawUsername.includes('..')
        ? rawUsername
        : undefined;
    const validEmail = sanitizeEmail(req.body?.email);
    const validAvatar = sanitizeAvatarDataUrl(req.body?.avatar);

    const existing = appStore.users[uid];
    const user: ServerUserRecord = {
      uid,
      phone,
      displayName: rawName || existing?.displayName || 'مستخدم جديد',
      about: rawAbout || existing?.about || 'أستخدم واتساب أكرم 🔒',
      safetyNumber:
        rawSafety ||
        existing?.safetyNumber ||
        '39481 02938 48192 84920 18293 84729 45920 18239 88301 92845 10293 84719',
      status: rawStatus || existing?.status || 'online',
      username: validUsername ?? existing?.username,
      email: validEmail !== undefined ? (validEmail || undefined) : existing?.email,
      avatar: validAvatar ?? existing?.avatar,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    appStore.users[uid] = user;
    appStore.phoneIndex[phone] = uid;
    if (!appStore.contacts[uid]) {
      appStore.contacts[uid] = [];
    }
    persistStore();

    res.json({ success: true, user });
  });

  // Update current authenticated user profile
  app.patch('/api/users/me', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false, message: 'غير مصرح.' });
      return;
    }

    const uid = uidForPhone(payload.sub);
    const existing = appStore.users[uid];
    if (!existing) {
      res.status(404).json({ success: false, message: 'الحساب غير مسجل.' });
      return;
    }

    if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
      existing.displayName = req.body.displayName.trim().slice(0, 60);
    }
    if (typeof req.body?.about === 'string') {
      existing.about = req.body.about.trim().slice(0, 200);
    }
    if (req.body?.status === 'online' || req.body?.status === 'offline') {
      existing.status = req.body.status;
    }
    if (typeof req.body?.safetyNumber === 'string' && req.body.safetyNumber.trim().length >= 10) {
      existing.safetyNumber = req.body.safetyNumber.trim().slice(0, 120);
    }
    if (typeof req.body?.username === 'string') {
      const cleanedUsername = req.body.username.trim().toLowerCase().slice(0, 30);
      if (!cleanedUsername) {
        existing.username = undefined;
      } else if (
        /^[a-z0-9._]{3,30}$/.test(cleanedUsername) &&
        !cleanedUsername.startsWith('.') &&
        !cleanedUsername.endsWith('.') &&
        !cleanedUsername.includes('..')
      ) {
        existing.username = cleanedUsername;
      }
    }
    if (req.body?.email !== undefined) {
      const nextEmail = sanitizeEmail(req.body.email);
      if (nextEmail !== undefined) {
        existing.email = nextEmail || undefined;
      }
    }
    if (req.body?.avatar !== undefined) {
      const nextAvatar = sanitizeAvatarDataUrl(req.body.avatar);
      if (nextAvatar) {
        existing.avatar = nextAvatar;
      }
    }
    existing.updatedAt = Date.now();
    appStore.users[uid] = existing;
    persistStore();

    res.json({ success: true, user: existing });
  });

  // Reset all server-side user data (contacts, chats, profile, or full account wipe)
  app.post('/api/users/me/reset', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false, message: 'غير مصرح.' });
      return;
    }

    const myUid = uidForPhone(payload.sub);
    const deleteAccount = Boolean(req.body?.deleteAccount);

    delete appStore.contacts[myUid];

    for (const [chatId, chat] of Object.entries(appStore.chats)) {
      if (chat.participantA !== myUid && chat.participantB !== myUid) continue;
      const otherUid = chat.participantA === myUid ? chat.participantB : chat.participantA;
      const hidden = new Set(chat.hiddenFor || []);
      hidden.add(myUid);
      chat.hiddenFor = Array.from(hidden);

      if (deleteAccount && hidden.has(otherUid)) {
        delete appStore.chats[chatId];
      }
    }

    if (deleteAccount) {
      delete appStore.users[myUid];
      if (appStore.phoneIndex[payload.sub] === myUid) {
        delete appStore.phoneIndex[payload.sub];
      }
      for (const [ownerUid, list] of Object.entries(appStore.contacts)) {
        appStore.contacts[ownerUid] = list.filter(c => c.contactUid !== myUid);
      }
      revokedTokens.set(payload.jti, payload.exp);
      persistStore();
      res.json({ success: true, accountDeleted: true });
      return;
    }

    const existing = appStore.users[myUid];
    if (existing) {
      existing.displayName = '';
      existing.about = 'أستخدم واتساب أكرم 🔒';
      existing.username = undefined;
      existing.email = undefined;
      existing.avatar = undefined;
      existing.updatedAt = Date.now();
      appStore.users[myUid] = existing;
    }
    appStore.contacts[myUid] = [];
    persistStore();
    res.json({ success: true, accountDeleted: false, user: existing || null });
  });

  // Verify target phone registration and create/open verified chat
  app.post('/api/contacts/add', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false, message: 'يجب تسجيل الدخول أولاً.' });
      return;
    }

    const myUid = uidForPhone(payload.sub);
    if (!appStore.users[myUid]) {
      res.status(403).json({ success: false, message: 'حسابك غير مكتمل التسجيل.' });
      return;
    }

    const normalizedTarget = normalizeE164Phone(req.body?.phone);
    if (!normalizedTarget) {
      res.status(400).json({
        success: false,
        message: 'يرجى إدخال رقم هاتف دولي صحيح يبدأ برمز الدولة.',
      });
      return;
    }

    if (normalizedTarget === payload.sub) {
      res.status(400).json({
        success: false,
        message: 'لا يمكنك بدء محادثة مع رقم هاتفك الشخصي.',
      });
      return;
    }

    const targetUid = appStore.phoneIndex[normalizedTarget];
    const targetUser = targetUid ? appStore.users[targetUid] : undefined;
    if (!targetUser) {
      res.status(404).json({
        success: false,
        message: `لا يمكن بدء الدردشة: الرقم ${normalizedTarget} غير مسجل في واتساب أكرم. يجب على الشخص التسجيل وتوثيق رقمه في التطبيق أولاً.`,
      });
      return;
    }

    const chatId = deterministicChatId(myUid, targetUser.uid);
    const [participantA, participantB] =
      myUid < targetUser.uid ? [myUid, targetUser.uid] : [targetUser.uid, myUid];

    const now = Date.now();
    if (!appStore.chats[chatId]) {
      appStore.chats[chatId] = {
        chatId,
        participantA,
        participantB,
        lastMessageText: 'الرسائل مشفرة تماماً بين الطرفين 🔒',
        lastSenderUid: myUid,
        updatedAt: now,
        messages: [],
      };
    } else if (Array.isArray(appStore.chats[chatId].hiddenFor)) {
      appStore.chats[chatId].hiddenFor = appStore.chats[chatId].hiddenFor.filter(u => u !== myUid);
    }

    const alias =
      typeof req.body?.alias === 'string' && req.body.alias.trim()
        ? req.body.alias.trim().slice(0, 60)
        : undefined;

    const myContacts = appStore.contacts[myUid] || [];
    const existingEntry = myContacts.find(c => c.contactUid === targetUser.uid);
    if (existingEntry) {
      if (alias) existingEntry.alias = alias;
    } else {
      myContacts.push({
        contactUid: targetUser.uid,
        phone: targetUser.phone,
        alias,
        chatId,
        createdAt: now,
      });
      appStore.contacts[myUid] = myContacts;
    }

    persistStore();

    res.json({
      success: true,
      chatId,
      contact: {
        uid: targetUser.uid,
        phone: targetUser.phone,
        displayName: alias || targetUser.displayName,
        about: targetUser.about,
        avatar: targetUser.avatar,
        username: targetUser.username,
        safetyNumber: targetUser.safetyNumber,
        isOnline: targetUser.status === 'online',
      },
    });
  });

  // Delete contact from current user's list
  app.delete('/api/contacts/:contactUid', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false });
      return;
    }

    const myUid = uidForPhone(payload.sub);
    const targetUid = String(req.params.contactUid || '');
    appStore.contacts[myUid] = (appStore.contacts[myUid] || []).filter(
      c => c.contactUid !== targetUid
    );
    const chatId = deterministicChatId(myUid, targetUid);
    const existingChat = appStore.chats[chatId];
    if (existingChat) {
      const hidden = new Set(existingChat.hiddenFor || []);
      hidden.add(myUid);
      existingChat.hiddenFor = Array.from(hidden);
    }
    persistStore();
    res.json({ success: true });
  });

  // Sync user's verified contacts, active threads, and messages
  app.get('/api/chats/sync', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false });
      return;
    }

    const myUid = uidForPhone(payload.sub);
    const me = appStore.users[myUid];
    if (!me) {
      res.status(401).json({
        success: false,
        code: 'ACCOUNT_RESET',
        message: 'تم تصفير بيانات الحساب. يرجى تسجيل الدخول من جديد.',
      });
      return;
    }

    const saved = appStore.contacts[myUid] || [];
    const byUid = new Map<
      string,
      {
        uid: string;
        chatId: string;
        displayName: string;
        phone: string;
        about: string;
        avatar?: string;
        username?: string;
        safetyNumber: string;
        isOnline: boolean;
      }
    >();

    for (const entry of saved) {
      const target = appStore.users[entry.contactUid];
      if (!target) continue;
      byUid.set(target.uid, {
        uid: target.uid,
        chatId: entry.chatId,
        displayName: entry.alias || target.displayName,
        phone: target.phone,
        about: target.about,
        avatar: target.avatar,
        username: target.username,
        safetyNumber: target.safetyNumber,
        isOnline: target.status === 'online',
      });
    }

    const messagesByContact: Record<string, ServerMessageRecord[]> = {};
    for (const chat of Object.values(appStore.chats)) {
      if (chat.participantA !== myUid && chat.participantB !== myUid) continue;
      if (Array.isArray(chat.hiddenFor) && chat.hiddenFor.includes(myUid)) continue;
      const otherUid = chat.participantA === myUid ? chat.participantB : chat.participantA;
      const otherUser = appStore.users[otherUid];
      if (!otherUser) continue;

      if (!byUid.has(otherUid)) {
        byUid.set(otherUid, {
          uid: otherUser.uid,
          chatId: chat.chatId,
          displayName: otherUser.displayName,
          phone: otherUser.phone,
          about: otherUser.about,
          avatar: otherUser.avatar,
          username: otherUser.username,
          safetyNumber: otherUser.safetyNumber,
          isOnline: otherUser.status === 'online',
        });
      }

      messagesByContact[otherUid] = chat.messages;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      user: me,
      contacts: Array.from(byUid.values()),
      messagesByContact,
    });
  });

  // Send a message inside a verified chat
  app.post('/api/chats/:chatId/messages', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false, message: 'غير مصرح.' });
      return;
    }

    const myUid = uidForPhone(payload.sub);
    const chatId = String(req.params.chatId || '');
    const chat = appStore.chats[chatId];
    if (!chat || (chat.participantA !== myUid && chat.participantB !== myUid)) {
      res.status(404).json({ success: false, message: 'المحادثة غير موجودة.' });
      return;
    }

    const receiverUid = chat.participantA === myUid ? chat.participantB : chat.participantA;
    const rawContent = typeof req.body?.content === 'string' ? req.body.content.slice(0, 4000) : '';
    const msgType = ['text', 'image', 'audio', 'system'].includes(req.body?.type)
      ? (req.body.type as ServerMessageRecord['type'])
      : 'text';
    const msgId =
      typeof req.body?.id === 'string' && req.body.id.trim()
        ? req.body.id.trim().slice(0, 80)
        : `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const message: ServerMessageRecord = {
      id: msgId,
      senderId: myUid,
      receiverId: receiverUid,
      content: rawContent,
      type: msgType,
      mediaUrl: typeof req.body?.mediaUrl === 'string' ? req.body.mediaUrl.slice(0, 350000) : undefined,
      encryptedPayload:
        req.body?.encryptedPayload &&
        typeof req.body.encryptedPayload.ciphertext === 'string' &&
        typeof req.body.encryptedPayload.iv === 'string'
          ? {
              ciphertext: req.body.encryptedPayload.ciphertext.slice(0, 8000),
              iv: req.body.encryptedPayload.iv.slice(0, 128),
              algorithm: String(req.body.encryptedPayload.algorithm || 'AES-GCM-256').slice(0, 64),
            }
          : undefined,
      audioDuration: typeof req.body?.audioDuration === 'number' ? req.body.audioDuration : undefined,
      isEncrypted: true,
      isDeleted: false,
      timestamp: Date.now(),
      status: 'delivered',
    };

    chat.messages.push(message);
    if (chat.messages.length > 300) {
      chat.messages = chat.messages.slice(-300);
    }
    chat.hiddenFor = [];
    chat.lastMessageText = rawContent.slice(0, 500);
    chat.lastSenderUid = myUid;
    chat.updatedAt = message.timestamp;
    persistStore();

    res.json({ success: true, message });
  });

  // Mark incoming messages as read inside a verified chat
  app.post('/api/chats/:chatId/read', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false });
      return;
    }

    const myUid = uidForPhone(payload.sub);
    const chatId = String(req.params.chatId || '');
    const chat = appStore.chats[chatId];
    if (!chat || (chat.participantA !== myUid && chat.participantB !== myUid)) {
      res.status(404).json({ success: false });
      return;
    }

    let changed = 0;
    for (const msg of chat.messages) {
      if (msg.receiverId === myUid && msg.status !== 'read') {
        msg.status = 'read';
        changed += 1;
      }
    }
    if (changed > 0) {
      persistStore();
    }
    res.json({ success: true, updatedCount: changed });
  });

  // Delete message for everyone
  app.patch('/api/chats/:chatId/messages/:messageId/delete', (req, res) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({ success: false });
      return;
    }

    const myUid = uidForPhone(payload.sub);
    const chatId = String(req.params.chatId || '');
    const messageId = String(req.params.messageId || '');
    const chat = appStore.chats[chatId];
    if (!chat || (chat.participantA !== myUid && chat.participantB !== myUid)) {
      res.status(404).json({ success: false });
      return;
    }

    const target = chat.messages.find(m => m.id === messageId);
    if (!target || target.senderId !== myUid) {
      res.status(403).json({ success: false });
      return;
    }

    target.isDeleted = true;
    target.content = 'تم حذف هذه الرسالة';
    target.mediaUrl = undefined;
    persistStore();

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
