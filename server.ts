/**
 * Self-hosted Express + Vite server for Coffee O'Clock Nepal CMS.
 *
 * - Development: runs on PORT (default 3000) with Vite middleware and persists data to DATA_DIR (default .local-data/).
 * - Self-hosted Production (`NODE_ENV=production`): serves built dist/ SPA + full /api/* backend with persistent local disk storage.
 * - Also matches the /api/* contract of /functions/api/[[route]].ts if deployed on Cloudflare Pages.
 */
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.resolve(process.cwd(), '.local-data');
const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
const ATTACHMENTS_DIR = path.resolve(DATA_DIR, 'attachments');
const CMS_FILE = path.resolve(DATA_DIR, 'cms.json');
const SUBMISSIONS_FILE = path.resolve(DATA_DIR, 'submissions.json');
const ADMIN_CRED_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const SIGNING_SECRET_FILE = path.resolve(DATA_DIR, 'signing-secret.key');

const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const MAX_MEDIA_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB per registration attachment
const SAFE_KEY_REGEX = /^[a-zA-Z0-9._-]{3,120}$/;
const SAFE_ATTACHMENT_URL_REGEX = /^\/api\/submissions\/attachment\/(att_[a-zA-Z0-9._-]{6,90})$/;

const ALLOWED_MEDIA_MIMES = new Set([
  'image/webp',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/avif',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
  'application/pdf',
]);

// Strict allowlist for public event registration attachments (excludes SVG/HTML/scripts)
const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

interface StoredAdminCredential {
  adminId: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

interface TokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

interface StoredSubmissionAttachment {
  id: string;
  fieldName: string;
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

let cachedAuthSecret: string | null = null;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const attachmentUploads = new Map<string, { count: number; resetAt: number }>();

function ensureDataDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });
  if (!fs.existsSync(ATTACHMENTS_DIR)) fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });
}

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (cachedAuthSecret) return cachedAuthSecret;

  ensureDataDirs();
  try {
    if (fs.existsSync(SIGNING_SECRET_FILE)) {
      const existing = fs.readFileSync(SIGNING_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) {
        cachedAuthSecret = existing;
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SIGNING_SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    cachedAuthSecret = generated;
    return generated;
  } catch {
    cachedAuthSecret = crypto.randomBytes(32).toString('hex');
    return cachedAuthSecret;
  }
}

function hasEnvCredentials(): boolean {
  return Boolean(process.env.ADMIN_ID?.trim() && process.env.ADMIN_PASSWORD?.trim());
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonFile(filePath: string, data: unknown) {
  ensureDataDirs();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPasswordScrypt(password: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 32);
  return {
    saltHex: salt.toString('hex'),
    hashHex: derived.toString('hex'),
  };
}

function verifyPasswordScrypt(password: string, stored: StoredAdminCredential): boolean {
  const computed = hashPasswordScrypt(password, stored.saltHex);
  const a = Buffer.from(computed.hashHex, 'hex');
  const b = Buffer.from(stored.hashHex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sigStr] = parts;
  const expected = crypto.createHmac('sha256', getAuthSecret()).update(body).digest();
  let provided: Buffer;
  try {
    provided = Buffer.from(sigStr, 'base64url');
  } catch {
    return null;
  }
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() / 1000 > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const customHeader = req.headers['x-admin-token'];
  const customToken = typeof customHeader === 'string' ? customHeader.trim() : '';
  const auth = req.headers.authorization || '';
  const bearerToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const token = customToken || bearerToken;
  if (!token) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  (req as Request & { adminUser?: TokenPayload }).adminUser = user;
  next();
}

function checkLoginThrottle(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return { allowed: true };
  }
  if (entry.count >= 12) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true };
}

function checkAttachmentThrottle(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = attachmentUploads.get(ip);
  if (!entry || now > entry.resetAt) {
    attachmentUploads.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return { allowed: true };
  }
  if (entry.count >= 20) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true };
}

function sanitizeDownloadName(name: string): string {
  const base = name.replace(/[/\\]/g, '_').replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  return (base || 'attachment').slice(0, 120);
}

function sanitizeSubmissionAttachments(raw: unknown): StoredSubmissionAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: StoredSubmissionAttachment[] = [];
  for (const item of raw) {
    if (out.length >= 5) break;
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const url = typeof rec.url === 'string' ? rec.url.trim() : '';
    if (!SAFE_ATTACHMENT_URL_REGEX.test(url)) continue;
    out.push({
      id:
        typeof rec.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(rec.id)
          ? rec.id
          : `att_${out.length + 1}`,
      fieldName: String(rec.fieldName || 'attachment').slice(0, 80),
      label: String(rec.label || 'Attachment').slice(0, 120),
      fileName: sanitizeDownloadName(String(rec.fileName || 'attachment')),
      mimeType: String(rec.mimeType || 'application/octet-stream').slice(0, 100),
      sizeBytes: Math.max(0, Math.min(MAX_ATTACHMENT_BYTES, Number(rec.sizeBytes) || 0)),
      url,
    });
  }
  return out;
}

function stripPrivateCmsFields(cms: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...cms };
  clone.submissions = [];
  if (clone.settings && typeof clone.settings === 'object' && !Array.isArray(clone.settings)) {
    const settingsCopy = { ...(clone.settings as Record<string, unknown>) };
    delete settingsCopy.adminPasscode;
    clone.settings = settingsCopy;
  }
  return clone;
}

function sanitizeExtension(mime: string, fileName?: string): string {
  const mimeMap: Record<string, string> = {
    'image/webp': 'webp',
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/gif': 'gif',
    'image/avif': 'avif',
    'image/svg+xml': 'svg',
    'image/x-icon': 'ico',
    'image/vnd.microsoft.icon': 'ico',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'video/x-m4v': 'm4v',
    'video/ogg': 'ogv',
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  };
  if (mimeMap[mime]) return mimeMap[mime];
  const ext = (fileName || '').split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  return ext && ext.length <= 5 ? ext : 'bin';
}

function mimeFromExtension(key: string): string {
  const ext = key.split('.').pop()?.toLowerCase();
  const map: Record<string, string> = {
    webp: 'image/webp',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    avif: 'image/avif',
    svg: 'image/svg+xml',
    ico: 'image/x-icon',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    m4v: 'video/x-m4v',
    ogv: 'video/ogg',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  return (ext && map[ext]) || 'application/octet-stream';
}

async function startServer() {
  ensureDataDirs();
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security & strict anti-cache headers on API responses
  app.use('/api', (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
    const origin = req.headers.origin;
    if (allowedOrigin && origin && origin === allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization, X-Admin-Token, X-File-Name, X-Payload-Encoding, Content-Type'
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use('/api/cms', express.json({ limit: '8mb' }));
  app.use('/api/cms', express.text({ type: 'text/plain', limit: '12mb' }));
  app.use('/api/auth', express.json({ limit: '32kb' }));
  app.use('/api/submissions', express.json({ limit: '128kb' }));

  const runtimeMode = IS_PROD ? 'self-hosted' : 'local-preview';

  // 1. Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      runtime: runtimeMode,
      kvBound: true,
      r2Bound: true,
    });
  });

  // 2. Auth status
  app.get('/api/auth/status', (_req, res) => {
    if (hasEnvCredentials()) {
      res.json({
        configured: true,
        mode: 'env',
        kvBound: true,
        r2Bound: true,
        runtime: runtimeMode,
      });
      return;
    }
    const stored = readJsonFile<StoredAdminCredential>(ADMIN_CRED_FILE);
    if (stored?.adminId && stored?.hashHex) {
      res.json({
        configured: true,
        mode: 'claimed',
        kvBound: true,
        r2Bound: true,
        runtime: runtimeMode,
      });
      return;
    }
    res.json({
      configured: false,
      mode: 'setup-required',
      kvBound: true,
      r2Bound: true,
      runtime: runtimeMode,
    });
  });

  // 3. One-time Admin Setup
  app.post('/api/auth/setup', (req, res) => {
    if (hasEnvCredentials()) {
      res.status(403).json({ error: 'Admin credentials are managed via environment secrets.' });
      return;
    }
    const existing = readJsonFile<StoredAdminCredential>(ADMIN_CRED_FILE);
    if (existing?.adminId && existing?.hashHex) {
      res.status(409).json({ error: 'Admin account has already been set up.' });
      return;
    }

    const adminId = typeof req.body?.adminId === 'string' ? req.body.adminId.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (adminId.length < 3 || adminId.length > 64) {
      res.status(400).json({ error: 'Admin ID must be 3 to 64 characters.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const { saltHex, hashHex } = hashPasswordScrypt(password);
    const record: StoredAdminCredential = {
      adminId,
      saltHex,
      hashHex,
      createdAt: new Date().toISOString(),
    };
    writeJsonFile(ADMIN_CRED_FILE, record);

    const now = Math.floor(Date.now() / 1000);
    const exp = now + TOKEN_TTL_SECONDS;
    const token = signToken({ sub: adminId, iat: now, exp });
    res.json({
      ok: true,
      token,
      adminId,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });

  // 4. Admin Login (Admin ID + Password)
  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'local';
    const throttle = checkLoginThrottle(ip);
    if (!throttle.allowed) {
      res.setHeader('Retry-After', String(throttle.retryAfterSec || 300));
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }

    const adminId = typeof req.body?.adminId === 'string' ? req.body.adminId.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!adminId || !password || adminId.length > 64 || password.length > 128) {
      res.status(400).json({ error: 'Please enter both Admin ID and password.' });
      return;
    }

    let valid = false;
    let resolvedAdminId = adminId;

    if (hasEnvCredentials()) {
      const envId = process.env.ADMIN_ID!.trim();
      const envPass = process.env.ADMIN_PASSWORD!;
      valid = timingSafeEqualStrings(adminId, envId) && timingSafeEqualStrings(password, envPass);
      resolvedAdminId = envId;
    } else {
      const stored = readJsonFile<StoredAdminCredential>(ADMIN_CRED_FILE);
      if (!stored) {
        res.status(403).json({
          error: 'Admin account has not been initialized yet.',
          setupRequired: true,
        });
        return;
      }
      valid = timingSafeEqualStrings(adminId, stored.adminId) && verifyPasswordScrypt(password, stored);
      resolvedAdminId = stored.adminId;
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid Admin ID or password.' });
      return;
    }

    loginAttempts.delete(ip);
    const now = Math.floor(Date.now() / 1000);
    const exp = now + TOKEN_TTL_SECONDS;
    const token = signToken({ sub: resolvedAdminId, iat: now, exp });
    res.json({
      ok: true,
      token,
      adminId: resolvedAdminId,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });

  // 5. Verify current session
  app.get('/api/auth/me', requireAdmin, (req, res) => {
    const user = (req as Request & { adminUser: TokenPayload }).adminUser;
    res.json({
      authenticated: true,
      adminId: user.sub,
      expiresAt: new Date(user.exp * 1000).toISOString(),
    });
  });

  // 6. Change Admin ID / Password
  app.post('/api/auth/change-credentials', requireAdmin, (req, res) => {
    if (hasEnvCredentials()) {
      res.status(409).json({
        error:
          'Credentials are managed via ADMIN_ID and ADMIN_PASSWORD environment secrets. Update them in your hosting environment.',
      });
      return;
    }
    const stored = readJsonFile<StoredAdminCredential>(ADMIN_CRED_FILE);
    if (!stored) {
      res.status(404).json({ error: 'No stored admin account found.' });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newAdminId =
      typeof req.body?.newAdminId === 'string' && req.body.newAdminId.trim()
        ? req.body.newAdminId.trim()
        : stored.adminId;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!verifyPasswordScrypt(currentPassword, stored)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newAdminId.length < 3 || newAdminId.length > 64) {
      res.status(400).json({ error: 'Admin ID must be 3 to 64 characters.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }

    const { saltHex, hashHex } = hashPasswordScrypt(newPassword);
    writeJsonFile(ADMIN_CRED_FILE, {
      adminId: newAdminId,
      saltHex,
      hashHex,
      createdAt: new Date().toISOString(),
    });

    const now = Math.floor(Date.now() / 1000);
    const exp = now + TOKEN_TTL_SECONDS;
    const token = signToken({ sub: newAdminId, iat: now, exp });
    res.json({
      ok: true,
      token,
      adminId: newAdminId,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });

  // 7. Public CMS Read (stripped of submissions)
  app.get('/api/cms', (_req, res) => {
    const stored = readJsonFile<Record<string, unknown>>(CMS_FILE);
    res.json({ data: stored ? stripPrivateCmsFields(stored) : null });
  });

  // 8. Authenticated CMS Save (supports both POST and PUT, plus WAF-safe base64 envelope)
  const handleSaveCms = (req: Request, res: Response) => {
    let payload: Record<string, unknown> | null = null;
    const encoding = String(req.headers['x-payload-encoding'] || '').trim().toLowerCase();
    if (encoding === 'base64' && typeof req.body === 'string') {
      try {
        const decoded = Buffer.from(req.body.trim(), 'base64').toString('utf8');
        if (decoded.length <= 8 * 1024 * 1024) {
          payload = JSON.parse(decoded) as Record<string, unknown>;
        }
      } catch {
        payload = null;
      }
    } else if (req.body && typeof req.body === 'object') {
      payload = req.body as Record<string, unknown>;
    }
    if (!payload || typeof payload !== 'object' || !payload.settings || !Array.isArray(payload.pages)) {
      res.status(400).json({ error: 'Invalid CMS payload structure.' });
      return;
    }
    const sanitized = stripPrivateCmsFields(payload);
    sanitized.updatedAt = new Date().toISOString();
    writeJsonFile(CMS_FILE, sanitized);
    res.json({ ok: true, updatedAt: sanitized.updatedAt });
  };
  app.put('/api/cms', requireAdmin, handleSaveCms);
  app.post('/api/cms', requireAdmin, handleSaveCms);

  // 9a. Public Visitor Form Attachment Upload (rate-limited, strict allowlist, max 10 MB)
  app.post(
    '/api/submissions/attachment',
    express.raw({ type: '*/*', limit: `${MAX_ATTACHMENT_BYTES}` }),
    (req, res) => {
      const ip = req.ip || 'local';
      const throttle = checkAttachmentThrottle(ip);
      if (!throttle.allowed) {
        res.setHeader('Retry-After', String(throttle.retryAfterSec || 300));
        res.status(429).json({ error: 'Too many file uploads. Please wait a few minutes.' });
        return;
      }

      let fileNameHeader = 'attachment';
      try {
        fileNameHeader = decodeURIComponent(String(req.headers['x-file-name'] || 'attachment'));
      } catch {
        fileNameHeader = String(req.headers['x-file-name'] || 'attachment');
      }
      const safeOriginalName = sanitizeDownloadName(fileNameHeader);

      let contentType = (req.headers['content-type'] || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (!contentType || contentType === 'application/octet-stream') {
        contentType = mimeFromExtension(safeOriginalName);
      }
      if (!ALLOWED_ATTACHMENT_MIMES.has(contentType)) {
        res.status(415).json({
          error: 'Unsupported attachment type. Please upload a PDF, JPG, PNG, WebP, GIF, or Word document.',
        });
        return;
      }

      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
        res.status(413).json({ error: 'Attachment must be between 1 byte and 10 MB.' });
        return;
      }

      const ext = sanitizeExtension(contentType, safeOriginalName);
      const key = `att_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.resolve(ATTACHMENTS_DIR, key);
      if (!targetPath.startsWith(ATTACHMENTS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid attachment target path.' });
        return;
      }

      ensureDataDirs();
      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({
        ok: true,
        key,
        url: `/api/submissions/attachment/${key}`,
        fileName: safeOriginalName,
        mimeType: contentType,
        sizeBytes: buffer.length,
      });
    }
  );

  // 9b. Admin-Only Private Attachment Download (never publicly readable)
  app.get('/api/submissions/attachment/:key', requireAdmin, (req, res) => {
    const key = req.params.key;
    if (!SAFE_KEY_REGEX.test(key) || !key.startsWith('att_') || key.includes('..')) {
      res.status(400).json({ error: 'Invalid attachment key.' });
      return;
    }
    const targetPath = path.resolve(ATTACHMENTS_DIR, key);
    if (!targetPath.startsWith(ATTACHMENTS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Attachment file not found.' });
      return;
    }
    const mime = mimeFromExtension(key);
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizeDownloadName(key)}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.sendFile(targetPath);
  });

  // 9c. Public Visitor Form Submission
  app.post('/api/submissions', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body.formId !== 'string' || typeof body.formName !== 'string') {
      res.status(400).json({ error: 'Invalid submission payload.' });
      return;
    }
    const rawFields =
      body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : {};
    const cleanFields: Record<string, string> = {};
    let count = 0;
    for (const [k, v] of Object.entries(rawFields)) {
      if (count >= 30) break;
      cleanFields[String(k).slice(0, 80)] = String(v ?? '').slice(0, 4000);
      count++;
    }
    const attachments = sanitizeSubmissionAttachments(body.attachments);

    const submission = {
      id:
        typeof body.id === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(body.id)
          ? body.id
          : `sub_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      formId: String(body.formId).slice(0, 80),
      formName: String(body.formName).slice(0, 160),
      targetEmail: String(body.targetEmail || '').slice(0, 160),
      submittedAt: new Date().toISOString(),
      status: 'new',
      deliveryMethod:
        body.deliveryMethod === 'formsubmit' || body.deliveryMethod === 'webhook'
          ? body.deliveryMethod
          : 'mailto',
      deliveryNote: String(body.deliveryNote || '').slice(0, 400),
      payload: cleanFields,
      ...(attachments.length > 0 ? { attachments } : {}),
    };

    const existing = readJsonFile<unknown[]>(SUBMISSIONS_FILE) || [];
    writeJsonFile(SUBMISSIONS_FILE, [submission, ...existing].slice(0, 500));
    res.status(201).json({ ok: true, submission });
  });

  // 10. Authenticated Admin Submissions Inbox
  app.get('/api/submissions', requireAdmin, (_req, res) => {
    const submissions = readJsonFile<unknown[]>(SUBMISSIONS_FILE) || [];
    res.json({ submissions });
  });

  app.patch('/api/submissions/:id', requireAdmin, (req, res) => {
    const allowedStatuses = new Set(['new', 'read', 'replied', 'archived']);
    const status = typeof req.body?.status === 'string' ? req.body.status : '';
    if (!allowedStatuses.has(status)) {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }
    const existing = readJsonFile<Array<{ id: string; status?: string }>>(SUBMISSIONS_FILE) || [];
    const next = existing.map((s) => (s.id === req.params.id ? { ...s, status } : s));
    writeJsonFile(SUBMISSIONS_FILE, next);
    res.json({ ok: true });
  });

  app.delete('/api/submissions/:id', requireAdmin, (req, res) => {
    const existing =
      readJsonFile<Array<{ id: string; attachments?: StoredSubmissionAttachment[] }>>(
        SUBMISSIONS_FILE
      ) || [];
    const removed = existing.find((s) => s.id === req.params.id);
    if (removed?.attachments) {
      for (const att of removed.attachments) {
        const match = SAFE_ATTACHMENT_URL_REGEX.exec(att.url || '');
        if (match?.[1]) {
          const filePath = path.resolve(ATTACHMENTS_DIR, match[1]);
          if (filePath.startsWith(ATTACHMENTS_DIR + path.sep) && fs.existsSync(filePath)) {
            try {
              fs.unlinkSync(filePath);
            } catch {
              // ignore cleanup errors
            }
          }
        }
      }
    }
    writeJsonFile(
      SUBMISSIONS_FILE,
      existing.filter((s) => s.id !== req.params.id)
    );
    res.json({ ok: true });
  });

  // 11. Authenticated Media Upload (raw binary body matching Cloudflare endpoint, max 25 MB)
  app.post(
    '/api/media',
    requireAdmin,
    express.raw({ type: '*/*', limit: `${MAX_MEDIA_BYTES}` }),
    (req, res) => {
      let fileNameHeader = 'upload';
      try {
        fileNameHeader = decodeURIComponent(String(req.headers['x-file-name'] || 'upload'));
      } catch {
        fileNameHeader = String(req.headers['x-file-name'] || 'upload');
      }
      let contentType = (req.headers['content-type'] || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (!contentType || contentType === 'application/octet-stream') {
        contentType = mimeFromExtension(fileNameHeader);
      }
      if (!ALLOWED_MEDIA_MIMES.has(contentType)) {
        res.status(415).json({ error: `Unsupported media type: ${contentType}` });
        return;
      }
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buffer.length === 0 || buffer.length > MAX_MEDIA_BYTES) {
        res.status(413).json({ error: 'File must be between 1 byte and 25 MB.' });
        return;
      }

      const ext = sanitizeExtension(contentType, fileNameHeader);
      const key = `m_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.resolve(MEDIA_DIR, key);
      if (!targetPath.startsWith(MEDIA_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid target media path.' });
        return;
      }

      ensureDataDirs();
      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({
        ok: true,
        key,
        url: `/api/media/${key}`,
        sizeBytes: buffer.length,
        mimeType: contentType,
      });
    }
  );

  // 12. Public Media Serve & Authenticated Media Delete
  app.get('/api/media/:key', (req, res) => {
    const key = req.params.key;
    if (!SAFE_KEY_REGEX.test(key) || key.includes('..')) {
      res.status(400).json({ error: 'Invalid media key.' });
      return;
    }
    const targetPath = path.resolve(MEDIA_DIR, key);
    if (!targetPath.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }
    const mime = mimeFromExtension(key);
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (mime === 'image/svg+xml' || mime === 'application/octet-stream') {
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    }
    res.sendFile(targetPath);
  });

  app.delete('/api/media/:key', requireAdmin, (req, res) => {
    const key = req.params.key;
    if (!SAFE_KEY_REGEX.test(key) || key.includes('..')) {
      res.status(400).json({ error: 'Invalid media key.' });
      return;
    }
    const targetPath = path.resolve(MEDIA_DIR, key);
    if (targetPath.startsWith(MEDIA_DIR + path.sep) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    res.json({ ok: true });
  });

  // Frontend serving: Vite middleware in dev, static dist/ in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Coffee O'Clock Nepal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
