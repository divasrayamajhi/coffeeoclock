/**
 * Cloudflare Pages Functions API for Coffee O'Clock Nepal CMS.
 * Automatically handles all /api/* routes when deployed to Cloudflare Pages.
 *
 * Bindings expected in Cloudflare Pages (wrangler.toml or Dashboard -> Settings -> Bindings):
 * - CMS_KV (KVNamespace): Persists CMS content, form submissions, and optional claimed admin hash.
 * - MEDIA_BUCKET (R2Bucket): Persists uploaded images, videos, logos, cursors, and PDFs.
 *
 * Environment Secrets (Cloudflare Dashboard -> Settings -> Environment variables, encrypted):
 * - ADMIN_ID: Admin login ID (recommended for production).
 * - ADMIN_PASSWORD: Admin login password (recommended for production).
 * - AUTH_SECRET: Random 32+ byte secret used to sign Bearer session tokens (HMAC-SHA256).
 * - ALLOWED_ORIGIN: Optional explicit CORS origin if frontend runs on a different domain.
 */

interface KVNamespace {
  get(key: string, options?: { type?: 'text' | 'json' }): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface R2PutOptions {
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  customMetadata?: Record<string, string>;
}

interface R2ObjectHead {
  size: number;
  httpEtag?: string;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

interface R2ObjectBody extends R2ObjectHead {
  body: ReadableStream;
}

interface R2GetOptions {
  range?: { offset?: number; length?: number; suffix?: number };
}

interface R2Bucket {
  head(key: string): Promise<R2ObjectHead | null>;
  get(key: string, options?: R2GetOptions): Promise<R2ObjectBody | null>;
  put(key: string, value: ArrayBuffer | ReadableStream | string, options?: R2PutOptions): Promise<unknown>;
  delete(key: string): Promise<void>;
}

interface Env {
  CMS_KV?: KVNamespace;
  MEDIA_BUCKET?: R2Bucket;
  ADMIN_ID?: string;
  ADMIN_PASSWORD?: string;
  AUTH_SECRET?: string;
  ALLOWED_ORIGIN?: string;
  [key: string]: unknown;
}

function isKvNamespace(value: unknown): value is KVNamespace {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.get === 'function' &&
    typeof candidate.put === 'function' &&
    typeof candidate.delete === 'function' &&
    typeof candidate.list === 'function' &&
    typeof candidate.head !== 'function'
  );
}

function isR2Bucket(value: unknown): value is R2Bucket {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.get === 'function' &&
    typeof candidate.put === 'function' &&
    typeof candidate.delete === 'function' &&
    typeof candidate.head === 'function'
  );
}

function hasBasicKvMethods(value: unknown): value is KVNamespace {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.get === 'function' && typeof candidate.put === 'function';
}

function hasBasicR2Methods(value: unknown): value is R2Bucket {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.get === 'function' && typeof candidate.put === 'function';
}

function resolveKv(env: Env): KVNamespace | null {
  if (hasBasicKvMethods(env.CMS_KV)) return env.CMS_KV;
  if (hasBasicKvMethods(env.cms_kv)) return env.cms_kv;
  if (hasBasicKvMethods(env.KV)) return env.KV;
  for (const [key, val] of Object.entries(env)) {
    if (key === 'ASSETS') continue;
    if (isKvNamespace(val)) return val;
  }
  return null;
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.MEDIA_DB) {
      return Response.json(
        { error: "MEDIA_DB binding is missing in Cloudflare Pages Settings -> Bindings." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file"); // match the key your frontend appends

    if (!file || typeof file === "string") {
      return Response.json({ error: "No file provided" }, { status: 400 });
    }

    // Keep files under ~1.5 MB for D1 + free Worker CPU/memory limits
    const maxBytes = 1.5 * 1024 * 1024;
    if (file.size > maxBytes) {
      return Response.json(
        { error: "File too large. Compress images under 1.5 MB before uploading." },
        { status: 413 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64 = btoa(binary);

    const id = crypto.randomUUID();
    const mimeType = file.type || "application/octet-stream";

    await env.MEDIA_DB.prepare(
      "INSERT INTO media (id, mime_type, data, created_at) VALUES (?, ?, ?, ?)"
    )
      .bind(id, mimeType, base64, Date.now())
      .run();

    return Response.json({
      id,
      url: `/api/media/${id}`,
    });
  } catch (err) {
    return Response.json({ error: err.message || "Upload failed" }, { status: 500 });
  }
}
interface PagesContext {
  request: Request;
  env: Env;
  params: { route?: string | string[] };
}

interface StoredAdminCredential {
  adminId: string;
  saltHex: string;
  hashHex: string;
  iterations: number;
  createdAt: string;
}

interface TokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

const CMS_DATA_KEY = 'cms:data:v1';
const SUBMISSIONS_KEY = 'cms:submissions:v1';
const ADMIN_CRED_KEY = 'cms:auth:admin_v1';
const SIGNING_SECRET_KEY = 'cms:auth:signing_secret_v1';
const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const MAX_MEDIA_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_CMS_BYTES = 8 * 1024 * 1024; // 8 MB JSON guard
const SAFE_KEY_REGEX = /^[a-zA-Z0-9._-]{3,120}$/;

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

// Cached secret per isolate (persisted in KV when AUTH_SECRET env var isn't set so all Edge isolates match)
let cachedAuthSecret: string | null = null;
// Simple in-isolate login throttle (IP -> { count, resetAt })
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

async function getAuthSecret(env: Env): Promise<string> {
  const configured = env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (cachedAuthSecret) return cachedAuthSecret;

  const kv = resolveKv(env);
  if (kv) {
    try {
      const stored = (await kv.get(SIGNING_SECRET_KEY, { type: 'text' })) as string | null;
      if (stored && stored.length >= 32) {
        cachedAuthSecret = stored;
        return stored;
      }
      const generated = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
      await kv.put(SIGNING_SECRET_KEY, generated);
      cachedAuthSecret = generated;
      return generated;
    } catch {
      // Fall through to in-memory secret if KV read/write fails
    }
  }

  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  cachedAuthSecret = bytesToHex(bytes);
  return cachedAuthSecret;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(new ArrayBuffer(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return timingSafeEqualBytes(new Uint8Array(hashA), new Uint8Array(hashB));
}

async function hashPasswordPbkdf2(
  password: string,
  salt?: Uint8Array<ArrayBuffer>,
  iterations = 100000
): Promise<{
  saltHex: string;
  hashHex: string;
  iterations: number;
}> {
  const saltBytes = salt || crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    saltHex: bytesToHex(saltBytes),
    hashHex: bytesToHex(new Uint8Array(derived)),
    iterations,
  };
}

async function verifyPasswordPbkdf2(password: string, stored: StoredAdminCredential): Promise<boolean> {
  const salt = hexToBytes(stored.saltHex);
  const computed = await hashPasswordPbkdf2(password, salt, stored.iterations || 100000);
  return timingSafeEqualBytes(hexToBytes(computed.hashHex), hexToBytes(stored.hashHex));
}

async function signToken(payload: TokenPayload, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const body = base64UrlEncode(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return `${body}.${base64UrlEncode(new Uint8Array(sig))}`;
}

async function verifyToken(token: string, secret: string): Promise<TokenPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sigStr] = parts;
  const sigBytes = base64UrlDecode(sigStr);
  const bodyBytes = base64UrlDecode(body);
  if (!sigBytes || !bodyBytes) return null;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expectedSig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  if (!timingSafeEqualBytes(sigBytes, expectedSig)) return null;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(bodyBytes)) as TokenPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() / 1000 > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildHeaders(request: Request, env: Env, extra: Record<string, string> = {}): Headers {
  const headers = new Headers({
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'Cloudflare-CDN-Cache-Control': 'no-store',
    Pragma: 'no-cache',
    Expires: '0',
    ...extra,
  });

  const allowedOrigin = env.ALLOWED_ORIGIN?.trim();
  const origin = request.headers.get('Origin');
  if (allowedOrigin && origin && origin === allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
    headers.set('Vary', 'Origin');
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    headers.set('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  return headers;
}

function jsonResponse(
  request: Request,
  env: Env,
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  const headers = buildHeaders(request, env, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(body), { status, headers });
}

async function readJsonBody<T>(request: Request, maxBytes = 256 * 1024): Promise<T | null> {
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function requireAdmin(request: Request, env: Env): Promise<TokenPayload | null> {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  const secret = await getAuthSecret(env);
  return verifyToken(token, secret);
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

function resetLoginThrottle(ip: string) {
  loginAttempts.delete(ip);
}

function hasEnvCredentials(env: Env): boolean {
  return Boolean(env.ADMIN_ID?.trim() && env.ADMIN_PASSWORD?.trim());
}

async function getStoredAdminCredential(env: Env): Promise<StoredAdminCredential | null> {
  const kv = resolveKv(env);
  if (!kv) return null;
  try {
    const raw = (await kv.get(ADMIN_CRED_KEY, { type: 'json' })) as StoredAdminCredential | null;
    if (raw && typeof raw.adminId === 'string' && typeof raw.hashHex === 'string') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

function stripPrivateCmsFields(cms: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...cms };
  // Never expose visitor submissions or any legacy passcode in public GET /api/cms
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
  };
  if (mimeMap[mime]) return mimeMap[mime];
  const ext = (fileName || '').split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  return ext && ext.length <= 5 ? ext : 'bin';
}

function parseByteRange(
  rangeHeader: string,
  totalSize: number
): { start: number; end: number } | 'unsatisfiable' | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;
  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return null;

  let start: number;
  let end: number;

  if (!startStr) {
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return 'unsatisfiable';
    start = Math.max(0, totalSize - suffix);
    end = totalSize - 1;
  } else {
    start = Number.parseInt(startStr, 10);
    end = endStr ? Number.parseInt(endStr, 10) : totalSize - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end)) return 'unsatisfiable';
    end = Math.min(end, totalSize - 1);
  }

  if (start < 0 || start >= totalSize || end < start) return 'unsatisfiable';
  return { start, end };
}

export async function onRequest(context: PagesContext): Promise<Response> {
  try {
    return await handleApiRequest(context);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse(
      context.request,
      context.env,
      { error: `Backend error: ${message}` },
      500
    );
  }
}

async function handleApiRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildHeaders(request, env) });
  }

  const routeParam = context.params.route;
  const segments = Array.isArray(routeParam)
    ? routeParam.filter(Boolean)
    : typeof routeParam === 'string'
    ? routeParam.split('/').filter(Boolean)
    : [];
  const path = `/${segments.join('/')}`;

  const kv = resolveKv(env);
  const bucket = resolveBucket(env);

  // 1. Health check
  if (method === 'GET' && path === '/health') {
    return jsonResponse(request, env, {
      ok: true,
      runtime: 'cloudflare-pages',
      kvBound: Boolean(kv),
      r2Bound: Boolean(bucket),
    });
  }

  // 2. Auth status (public, never leaks credentials)
  if (method === 'GET' && path === '/auth/status') {
    if (hasEnvCredentials(env)) {
      return jsonResponse(request, env, {
        configured: true,
        mode: 'env',
        kvBound: Boolean(kv),
        r2Bound: Boolean(bucket),
        runtime: 'cloudflare-pages',
      });
    }
    const stored = await getStoredAdminCredential(env);
    if (stored) {
      return jsonResponse(request, env, {
        configured: true,
        mode: 'claimed',
        kvBound: Boolean(kv),
        r2Bound: Boolean(bucket),
        runtime: 'cloudflare-pages',
      });
    }
    return jsonResponse(request, env, {
      configured: false,
      mode: 'setup-required',
      kvBound: Boolean(kv),
      r2Bound: Boolean(bucket),
      runtime: 'cloudflare-pages',
    });
  }

  // 3. One-time Admin Setup (only when no env secrets and no claimed credentials exist)
  if (method === 'POST' && path === '/auth/setup') {
    if (hasEnvCredentials(env)) {
      return jsonResponse(
        request,
        env,
        { error: 'Admin credentials are managed via Cloudflare environment secrets.' },
        403
      );
    }
    if (!kv) {
      return jsonResponse(
        request,
        env,
        {
          error:
            'No Cloudflare KV namespace is bound yet. In Cloudflare Pages -> Settings -> Bindings, add a KV namespace named CMS_KV and retry deployment.',
        },
        503
      );
    }
    const existing = await getStoredAdminCredential(env);
    if (existing) {
      return jsonResponse(request, env, { error: 'Admin account has already been set up.' }, 409);
    }

    const body = await readJsonBody<{ adminId?: unknown; password?: unknown }>(request, 16 * 1024);
    const adminId = typeof body?.adminId === 'string' ? body.adminId.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (adminId.length < 3 || adminId.length > 64) {
      return jsonResponse(request, env, { error: 'Admin ID must be 3 to 64 characters.' }, 400);
    }
    if (password.length < 8 || password.length > 128) {
      return jsonResponse(request, env, { error: 'Password must be at least 8 characters.' }, 400);
    }

    const hashed = await hashPasswordPbkdf2(password);
    const record: StoredAdminCredential = {
      adminId,
      saltHex: hashed.saltHex,
      hashHex: hashed.hashHex,
      iterations: hashed.iterations,
      createdAt: new Date().toISOString(),
    };
    await kv.put(ADMIN_CRED_KEY, JSON.stringify(record));

    const now = Math.floor(Date.now() / 1000);
    const exp = now + TOKEN_TTL_SECONDS;
    const token = await signToken({ sub: adminId, iat: now, exp }, await getAuthSecret(env));
    return jsonResponse(request, env, {
      ok: true,
      token,
      adminId,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  }

  // 4. Admin Login (Admin ID + Password)
  if (method === 'POST' && path === '/auth/login') {
    const clientIp =
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      'unknown';
    const throttle = checkLoginThrottle(clientIp);
    if (!throttle.allowed) {
      return jsonResponse(
        request,
        env,
        { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
        429,
        { 'Retry-After': String(throttle.retryAfterSec || 300) }
      );
    }

    const body = await readJsonBody<{ adminId?: unknown; password?: unknown }>(request, 16 * 1024);
    const adminId = typeof body?.adminId === 'string' ? body.adminId.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!adminId || !password || adminId.length > 64 || password.length > 128) {
      return jsonResponse(request, env, { error: 'Please enter both Admin ID and password.' }, 400);
    }

    let valid = false;
    let resolvedAdminId = adminId;

    if (hasEnvCredentials(env)) {
      const envId = env.ADMIN_ID!.trim();
      const envPass = env.ADMIN_PASSWORD!;
      const [idMatch, passMatch] = await Promise.all([
        timingSafeEqualStrings(adminId, envId),
        timingSafeEqualStrings(password, envPass),
      ]);
      valid = idMatch && passMatch;
      resolvedAdminId = envId;
    } else {
      const stored = await getStoredAdminCredential(env);
      if (!stored) {
        return jsonResponse(
          request,
          env,
          { error: 'Admin account has not been initialized yet.', setupRequired: true },
          403
        );
      }
      const [idMatch, passMatch] = await Promise.all([
        timingSafeEqualStrings(adminId, stored.adminId),
        verifyPasswordPbkdf2(password, stored),
      ]);
      valid = idMatch && passMatch;
      resolvedAdminId = stored.adminId;
    }

    if (!valid) {
      return jsonResponse(request, env, { error: 'Invalid Admin ID or password.' }, 401);
    }

    resetLoginThrottle(clientIp);
    const now = Math.floor(Date.now() / 1000);
    const exp = now + TOKEN_TTL_SECONDS;
    const token = await signToken({ sub: resolvedAdminId, iat: now, exp }, await getAuthSecret(env));
    return jsonResponse(request, env, {
      ok: true,
      token,
      adminId: resolvedAdminId,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  }

  // 5. Verify current session
  if (method === 'GET' && path === '/auth/me') {
    const user = await requireAdmin(request, env);
    if (!user) {
      return jsonResponse(request, env, { error: 'Unauthorized' }, 401);
    }
    return jsonResponse(request, env, {
      authenticated: true,
      adminId: user.sub,
      expiresAt: new Date(user.exp * 1000).toISOString(),
    });
  }

  // 6. Change Admin ID / Password (authenticated, KV-claimed mode only)
  if (method === 'POST' && path === '/auth/change-credentials') {
    const user = await requireAdmin(request, env);
    if (!user) {
      return jsonResponse(request, env, { error: 'Unauthorized' }, 401);
    }
    if (hasEnvCredentials(env)) {
      return jsonResponse(
        request,
        env,
        {
          error:
            'Credentials are locked to Cloudflare environment secrets (ADMIN_ID / ADMIN_PASSWORD). Update them in your Cloudflare Pages dashboard.',
        },
        409
      );
    }
    if (!kv) {
      return jsonResponse(request, env, { error: 'CMS_KV namespace is not bound.' }, 503);
    }
    const stored = await getStoredAdminCredential(env);
    if (!stored) {
      return jsonResponse(request, env, { error: 'No stored admin account found.' }, 404);
    }

    const body = await readJsonBody<{
      currentPassword?: unknown;
      newAdminId?: unknown;
      newPassword?: unknown;
    }>(request, 16 * 1024);

    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newAdminId =
      typeof body?.newAdminId === 'string' && body.newAdminId.trim()
        ? body.newAdminId.trim()
        : stored.adminId;
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!(await verifyPasswordPbkdf2(currentPassword, stored))) {
      return jsonResponse(request, env, { error: 'Current password is incorrect.' }, 401);
    }
    if (newAdminId.length < 3 || newAdminId.length > 64) {
      return jsonResponse(request, env, { error: 'Admin ID must be 3 to 64 characters.' }, 400);
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return jsonResponse(
        request,
        env,
        { error: 'New password must be at least 8 characters.' },
        400
      );
    }

    const hashed = await hashPasswordPbkdf2(newPassword);
    const updated: StoredAdminCredential = {
      adminId: newAdminId,
      saltHex: hashed.saltHex,
      hashHex: hashed.hashHex,
      iterations: hashed.iterations,
      createdAt: new Date().toISOString(),
    };
    await kv.put(ADMIN_CRED_KEY, JSON.stringify(updated));

    const now = Math.floor(Date.now() / 1000);
    const exp = now + TOKEN_TTL_SECONDS;
    const token = await signToken({ sub: newAdminId, iat: now, exp }, await getAuthSecret(env));
    return jsonResponse(request, env, {
      ok: true,
      token,
      adminId: newAdminId,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  }

  // 7. Public CMS Read (never includes private submissions)
  if (method === 'GET' && path === '/cms') {
    if (!kv) {
      return jsonResponse(request, env, { data: null, kvBound: false });
    }
    const stored = (await kv.get(CMS_DATA_KEY, { type: 'json' })) as Record<
      string,
      unknown
    > | null;
    if (!stored) {
      return jsonResponse(request, env, { data: null });
    }
    return jsonResponse(request, env, { data: stripPrivateCmsFields(stored) });
  }

  // 8. Authenticated CMS Save (supports both POST and PUT)
  if ((method === 'PUT' || method === 'POST') && path === '/cms') {
    const user = await requireAdmin(request, env);
    if (!user) {
      return jsonResponse(request, env, { error: 'Unauthorized' }, 401);
    }
    if (!kv) {
      return jsonResponse(
        request,
        env,
        {
          error:
            'No Cloudflare KV namespace is bound yet. Add a KV binding named CMS_KV in Cloudflare Pages -> Settings -> Bindings and redeploy.',
        },
        503
      );
    }
    const payload = await readJsonBody<Record<string, unknown>>(request, MAX_CMS_BYTES);
    if (
      !payload ||
      typeof payload !== 'object' ||
      !payload.settings ||
      !Array.isArray(payload.pages)
    ) {
      return jsonResponse(request, env, { error: 'Invalid CMS payload structure.' }, 400);
    }
    const sanitized = stripPrivateCmsFields(payload);
    sanitized.updatedAt = new Date().toISOString();
    await kv.put(CMS_DATA_KEY, JSON.stringify(sanitized));
    return jsonResponse(request, env, { ok: true, updatedAt: sanitized.updatedAt });
  }

  // 9. Public Visitor Form Submission -> persisted server-side in KV
  if (method === 'POST' && path === '/submissions') {
    const body = await readJsonBody<Record<string, unknown>>(request, 64 * 1024);
    if (!body || typeof body.formId !== 'string' || typeof body.formName !== 'string') {
      return jsonResponse(request, env, { error: 'Invalid submission payload.' }, 400);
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

    const submission = {
      id:
        typeof body.id === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(body.id)
          ? body.id
          : `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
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
    };

    if (kv) {
      const existing =
        ((await kv.get(SUBMISSIONS_KEY, { type: 'json' })) as unknown[] | null) || [];
      const next = [submission, ...existing].slice(0, 500);
      await kv.put(SUBMISSIONS_KEY, JSON.stringify(next));
    }

    return jsonResponse(request, env, { ok: true, submission }, 201);
  }

  // 10. Authenticated Admin Submissions Inbox
  if (method === 'GET' && path === '/submissions') {
    const user = await requireAdmin(request, env);
    if (!user) {
      return jsonResponse(request, env, { error: 'Unauthorized' }, 401);
    }
    if (!kv) {
      return jsonResponse(request, env, { submissions: [] });
    }
    const submissions =
      ((await kv.get(SUBMISSIONS_KEY, { type: 'json' })) as unknown[] | null) || [];
    return jsonResponse(request, env, { submissions });
  }

  if ((method === 'PATCH' || method === 'DELETE') && segments[0] === 'submissions' && segments[1]) {
    const user = await requireAdmin(request, env);
    if (!user) {
      return jsonResponse(request, env, { error: 'Unauthorized' }, 401);
    }
    if (!kv) {
      return jsonResponse(request, env, { ok: true });
    }
    const targetId = segments[1];
    const existing =
      ((await kv.get(SUBMISSIONS_KEY, { type: 'json' })) as Array<{
        id: string;
        status?: string;
      }> | null) || [];

    if (method === 'DELETE') {
      const next = existing.filter((s) => s.id !== targetId);
      await kv.put(SUBMISSIONS_KEY, JSON.stringify(next));
      return jsonResponse(request, env, { ok: true });
    }

    const body = await readJsonBody<{ status?: unknown }>(request, 4096);
    const allowedStatuses = new Set(['new', 'read', 'replied', 'archived']);
    if (!body || typeof body.status !== 'string' || !allowedStatuses.has(body.status)) {
      return jsonResponse(request, env, { error: 'Invalid status value.' }, 400);
    }
    const next = existing.map((s) => (s.id === targetId ? { ...s, status: body.status } : s));
    await kv.put(SUBMISSIONS_KEY, JSON.stringify(next));
    return jsonResponse(request, env, { ok: true });
  }

  // 11. Authenticated Media Upload -> Cloudflare R2
  if (method === 'POST' && path === '/media') {
    const user = await requireAdmin(request, env);
    if (!user) {
      return jsonResponse(request, env, { error: 'Unauthorized' }, 401);
    }
    if (!bucket) {
      return jsonResponse(
        request,
        env,
        { error: 'MEDIA_BUCKET (Cloudflare R2) is not bound yet.' },
        503
      );
    }

    const contentType = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    let fileBytes: ArrayBuffer;
    let mimeType = contentType;
    let fileName = request.headers.get('X-File-Name') || 'upload';

    if (contentType === 'multipart/form-data') {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || typeof file === 'string') {
        return jsonResponse(request, env, { error: 'Missing file in form data.' }, 400);
      }
      const blob = file as File;
      mimeType = (blob.type || 'application/octet-stream').toLowerCase();
      fileName = blob.name || 'upload';
      fileBytes = await blob.arrayBuffer();
    } else {
      fileBytes = await request.arrayBuffer();
    }

    if (fileBytes.byteLength === 0 || fileBytes.byteLength > MAX_MEDIA_BYTES) {
      return jsonResponse(
        request,
        env,
        { error: `File must be between 1 byte and ${Math.round(MAX_MEDIA_BYTES / (1024 * 1024))} MB.` },
        413
      );
    }
    if (!ALLOWED_MEDIA_MIMES.has(mimeType)) {
      return jsonResponse(request, env, { error: `Unsupported media type: ${mimeType}` }, 415);
    }

    const ext = sanitizeExtension(mimeType, fileName);
    const rand = bytesToHex(crypto.getRandomValues(new Uint8Array(6)));
    const key = `m_${Date.now().toString(36)}_${rand}.${ext}`;

    await bucket.put(key, fileBytes, {
      httpMetadata: {
        contentType: mimeType,
        cacheControl: 'public, max-age=31536000, immutable',
      },
      customMetadata: {
        originalName: fileName.slice(0, 120),
        uploadedBy: user.sub,
      },
    });

    return jsonResponse(
      request,
      env,
      {
        ok: true,
        key,
        url: `/api/media/${key}`,
        sizeBytes: fileBytes.byteLength,
        mimeType,
      },
      201
    );
  }

  // 12. Public Media Serve / Authenticated Media Delete (Cloudflare R2)
  if (segments[0] === 'media' && segments[1] && segments.length === 2) {
    const key = segments[1];
    if (!SAFE_KEY_REGEX.test(key) || key.includes('..')) {
      return jsonResponse(request, env, { error: 'Invalid media key.' }, 400);
    }

    if (method === 'DELETE') {
      const user = await requireAdmin(request, env);
      if (!user) {
        return jsonResponse(request, env, { error: 'Unauthorized' }, 401);
      }
      if (bucket) {
        await bucket.delete(key);
      }
      return jsonResponse(request, env, { ok: true });
    }

    if (method === 'GET' || method === 'HEAD') {
      if (!bucket) {
        return jsonResponse(request, env, { error: 'Media storage unavailable.' }, 404);
      }

      const rangeHeader = request.headers.get('Range');

      // Support HEAD and RFC 7233 HTTP 206 Byte-Range streaming (required by iOS Safari for video autoplay!)
      if (method === 'HEAD' || rangeHeader) {
        const meta = typeof bucket.head === 'function' ? await bucket.head(key) : null;
        if (!meta) {
          return jsonResponse(request, env, { error: 'Media file not found.' }, 404);
        }

        const contentType = meta.httpMetadata?.contentType || 'application/octet-stream';
        const baseHeaders = new Headers({
          'Content-Type': contentType,
          'Cache-Control': meta.httpMetadata?.cacheControl || 'public, max-age=31536000, immutable',
          'Accept-Ranges': 'bytes',
          'X-Content-Type-Options': 'nosniff',
        });
        if (meta.httpEtag) baseHeaders.set('ETag', meta.httpEtag);
        if (contentType === 'image/svg+xml' || contentType === 'application/octet-stream') {
          baseHeaders.set('Content-Security-Policy', "default-src 'none'; sandbox");
        }

        if (method === 'HEAD') {
          baseHeaders.set('Content-Length', String(meta.size));
          return new Response(null, { status: 200, headers: baseHeaders });
        }

        if (rangeHeader) {
          const parsed = parseByteRange(rangeHeader, meta.size);
          if (parsed === 'unsatisfiable') {
            baseHeaders.set('Content-Range', `bytes */${meta.size}`);
            return new Response(null, { status: 416, headers: baseHeaders });
          }
          if (parsed) {
            const length = parsed.end - parsed.start + 1;
            const rangedObj = await bucket.get(key, {
              range: { offset: parsed.start, length },
            });
            if (!rangedObj) {
              return jsonResponse(request, env, { error: 'Media file not found.' }, 404);
            }
            baseHeaders.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${meta.size}`);
            baseHeaders.set('Content-Length', String(length));
            return new Response(rangedObj.body, { status: 206, headers: baseHeaders });
          }
        }
      }

      const obj = await bucket.get(key);
      if (!obj) {
        return jsonResponse(request, env, { error: 'Media file not found.' }, 404);
      }
      const contentType = obj.httpMetadata?.contentType || 'application/octet-stream';
      const headers = new Headers({
        'Content-Type': contentType,
        'Cache-Control': obj.httpMetadata?.cacheControl || 'public, max-age=31536000, immutable',
        'Accept-Ranges': 'bytes',
        'Content-Length': String(obj.size),
        'X-Content-Type-Options': 'nosniff',
      });
      if (obj.httpEtag) headers.set('ETag', obj.httpEtag);
      if (contentType === 'image/svg+xml' || contentType === 'application/octet-stream') {
        headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
      }
      return new Response(obj.body, { status: 200, headers });
    }
  }

  return jsonResponse(request, env, { error: 'API route not found.' }, 404);
}
