/**
 * Centralized API client for Coffee O'Clock Nepal CMS.
 * Works identically against Cloudflare Pages Functions (/functions/api/[[route]].ts)
 * and the local Express preview server (/server.ts).
 *
 * Security: The signed Admin Bearer token is held strictly in JS memory
 * (never persisted in localStorage or sessionStorage).
 */
import { CmsData, FormSubmission } from '../types/cms';

export type AuthMode = 'env' | 'claimed' | 'setup-required';

export interface AuthStatusResponse {
  configured: boolean;
  mode: AuthMode;
  kvBound: boolean;
  r2Bound: boolean;
  runtime: 'cloudflare-pages' | 'self-hosted' | 'local-preview' | 'offline';
}

export interface AuthSessionResponse {
  ok: boolean;
  token: string;
  adminId: string;
  expiresAt: string;
}

let inMemoryAuthToken: string | null = null;
let inMemoryAdminId: string | null = null;

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getSignedInAdminId(): string | null {
  return inMemoryAdminId;
}

export function setAuthSession(token: string | null, adminId: string | null): void {
  inMemoryAuthToken = token;
  inMemoryAdminId = adminId;
}

export function clearAuthSession(): void {
  inMemoryAuthToken = null;
  inMemoryAdminId = null;
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (inMemoryAuthToken) {
    // Use X-Admin-Token so upstream proxies (Cloud Run / Cloudflare Access) do not intercept custom app tokens as platform OIDC JWTs
    headers['X-Admin-Token'] = inMemoryAuthToken;
  }
  return headers;
}

function encodeUtf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  try {
    const res = await fetch(`/api/auth/status?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    });
    if (!res.ok) throw new Error('status_failed');
    const json = await parseJsonSafe<AuthStatusResponse>(res);
    if (json && typeof json.mode === 'string') return json;
    throw new Error('bad_payload');
  } catch {
    return {
      configured: false,
      mode: 'setup-required',
      kvBound: false,
      r2Bound: false,
      runtime: 'offline',
    };
  }
}

export async function setupAdminAccount(
  adminId: string,
  password: string
): Promise<{ ok: boolean; adminId?: string; error?: string }> {
  try {
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminId, password }),
    });
    const json = await parseJsonSafe<AuthSessionResponse & { error?: string }>(res);
    if (!res.ok || !json?.token) {
      return { ok: false, error: json?.error || 'Could not complete admin setup.' };
    }
    setAuthSession(json.token, json.adminId);
    return { ok: true, adminId: json.adminId };
  } catch {
    return { ok: false, error: 'Unable to reach the authentication server.' };
  }
}

export async function loginAdminAccount(
  adminId: string,
  password: string
): Promise<{ ok: boolean; adminId?: string; setupRequired?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminId, password }),
    });
    const json = await parseJsonSafe<
      AuthSessionResponse & { error?: string; setupRequired?: boolean }
    >(res);
    if (!res.ok || !json?.token) {
      return {
        ok: false,
        setupRequired: Boolean(json?.setupRequired),
        error: json?.error || 'Invalid Admin ID or password.',
      };
    }
    setAuthSession(json.token, json.adminId);
    return { ok: true, adminId: json.adminId };
  } catch {
    return { ok: false, error: 'Unable to reach the authentication server.' };
  }
}

export async function changeAdminCredentialsApi(input: {
  currentPassword: string;
  newAdminId: string;
  newPassword: string;
}): Promise<{ ok: boolean; adminId?: string; error?: string }> {
  try {
    const res = await fetch('/api/auth/change-credentials', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    const json = await parseJsonSafe<AuthSessionResponse & { error?: string }>(res);
    if (!res.ok || !json?.token) {
      return { ok: false, error: json?.error || 'Could not update credentials.' };
    }
    setAuthSession(json.token, json.adminId);
    return { ok: true, adminId: json.adminId };
  } catch {
    return { ok: false, error: 'Unable to reach the authentication server.' };
  }
}

export async function fetchRemoteCms(): Promise<{
  ok: boolean;
  data: Partial<CmsData> | null;
}> {
  try {
    const res = await fetch(`/api/cms?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    });
    if (!res.ok) return { ok: false, data: null };
    const json = await parseJsonSafe<{ data: Partial<CmsData> | null }>(res);
    return { ok: true, data: json?.data || null };
  } catch {
    return { ok: false, data: null };
  }
}

export async function saveRemoteCms(
  cms: CmsData
): Promise<{ ok: boolean; status?: number; error?: string; updatedAt?: string }> {
  if (!inMemoryAuthToken) {
    return { ok: false, status: 401, error: 'Not authenticated' };
  }
  try {
    // Strip private submissions before sending to public CMS KV blob
    const publicPayload: CmsData = { ...cms, submissions: [] };
    const serialized = JSON.stringify(publicPayload);
    let res = await fetch('/api/cms', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: serialized,
      ...(serialized.length < 60000 ? { keepalive: true } : {}),
    });

    // If an upstream WAF (e.g. Cloudflare OWASP rules) blocks raw JSON containing data: URIs with a non-JSON 403,
    // retry once using a base64-encoded UTF-8 envelope validated identically on the backend.
    if (res.status === 403) {
      const encodedBody = encodeUtf8ToBase64(serialized);
      res = await fetch('/api/cms', {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Payload-Encoding': 'base64',
        }),
        body: encodedBody,
      });
    }

    const json = await parseJsonSafe<{ ok?: boolean; updatedAt?: string; error?: string }>(res);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.error || `Failed to save CMS changes (HTTP ${res.status}).`,
      };
    }
    return { ok: true, status: res.status, updatedAt: json?.updatedAt };
  } catch {
    return { ok: false, error: 'Network error while saving to backend.' };
  }
}

export interface SmtpStatusResponse {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  fromName: string;
  imapHost: string;
  imapPort: number;
  pop3Port: number;
}

export async function fetchSmtpStatusApi(): Promise<SmtpStatusResponse | null> {
  if (!inMemoryAuthToken) return null;
  try {
    const res = await fetch(`/api/admin/smtp/status?_t=${Date.now()}`, {
      headers: authHeaders({ 'Cache-Control': 'no-cache', Pragma: 'no-cache' }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await parseJsonSafe<SmtpStatusResponse>(res);
  } catch {
    return null;
  }
}

export async function sendSmtpTestEmailApi(
  toEmail?: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  if (!inMemoryAuthToken) {
    return { ok: false, error: 'Admin sign-in required.' };
  }
  try {
    const res = await fetch('/api/admin/smtp/test', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ toEmail }),
    });
    const json = await parseJsonSafe<{ ok?: boolean; message?: string; error?: string }>(res);
    if (!res.ok || !json?.ok) {
      return { ok: false, error: json?.error || `SMTP test failed (HTTP ${res.status}).` };
    }
    return { ok: true, message: json.message || 'Test email sent.' };
  } catch {
    return { ok: false, error: 'Could not reach SMTP test endpoint.' };
  }
}

export async function submitPublicFormApi(
  submission: FormSubmission & { ccEmail?: string; subjectPrefix?: string }
): Promise<{ ok: boolean; smtpSent?: boolean; submission?: FormSubmission; error?: string }> {
  try {
    const res = await fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission),
    });
    const json = await parseJsonSafe<{
      ok: boolean;
      smtpSent?: boolean;
      submission?: FormSubmission;
      error?: string;
    }>(res);
    if (!res.ok) return { ok: false, error: json?.error };
    return {
      ok: Boolean(json?.ok),
      smtpSent: Boolean(json?.smtpSent),
      submission: json?.submission,
    };
  } catch {
    return { ok: false, error: 'Could not reach form submission server.' };
  }
}

export async function fetchAdminSubmissionsApi(): Promise<{
  ok: boolean;
  submissions: FormSubmission[];
}> {
  if (!inMemoryAuthToken) return { ok: false, submissions: [] };
  try {
    const res = await fetch(`/api/submissions?_t=${Date.now()}`, {
      headers: authHeaders({ 'Cache-Control': 'no-cache', Pragma: 'no-cache' }),
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, submissions: [] };
    const json = await parseJsonSafe<{ submissions?: FormSubmission[] }>(res);
    return { ok: true, submissions: Array.isArray(json?.submissions) ? json!.submissions : [] };
  } catch {
    return { ok: false, submissions: [] };
  }
}

export async function updateAdminSubmissionStatusApi(
  id: string,
  status: FormSubmission['status']
): Promise<boolean> {
  if (!inMemoryAuthToken) return false;
  try {
    const res = await fetch(`/api/submissions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteAdminSubmissionApi(id: string): Promise<boolean> {
  if (!inMemoryAuthToken) return false;
  try {
    const res = await fetch(`/api/submissions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function inferMimeFromFileName(fileName: string): string {
  const lower = fileName.trim().toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot < 0) return '';
  const ext = lower.slice(dot + 1);
  const map: Record<string, string> = {
    mp4: 'video/mp4',
    m4v: 'video/x-m4v',
    mov: 'video/quicktime',
    webm: 'video/webm',
    ogv: 'video/ogg',
    ogg: 'video/ogg',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    ico: 'image/x-icon',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  return map[ext] || '';
}

export async function uploadSubmissionAttachmentApi(file: File): Promise<{
  ok: boolean;
  url?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  error?: string;
}> {
  const maxBytes = 10 * 1024 * 1024;
  if (!file || file.size === 0) {
    return { ok: false, error: 'Selected attachment file is empty.' };
  }
  if (file.size > maxBytes) {
    return { ok: false, error: 'Attachment exceeds the 10 MB limit.' };
  }
  try {
    const rawType = (file.type || '').split(';')[0].trim().toLowerCase();
    const mimeType =
      rawType && rawType !== 'application/octet-stream'
        ? rawType
        : inferMimeFromFileName(file.name) || 'application/octet-stream';
    const res = await fetch('/api/submissions/attachment', {
      method: 'POST',
      headers: {
        'Content-Type': mimeType,
        'X-File-Name': encodeURIComponent(file.name.slice(0, 120)),
      },
      body: file,
    });
    const json = await parseJsonSafe<{
      ok?: boolean;
      url?: string;
      fileName?: string;
      mimeType?: string;
      sizeBytes?: number;
      error?: string;
    }>(res);
    if (!res.ok || !json?.url) {
      return { ok: false, error: json?.error || `Attachment upload failed (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      url: json.url,
      fileName: json.fileName || file.name,
      mimeType: json.mimeType || mimeType,
      sizeBytes: json.sizeBytes ?? file.size,
    };
  } catch {
    return { ok: false, error: 'Could not reach the attachment upload server.' };
  }
}

export async function downloadSubmissionAttachmentApi(
  url: string,
  fileName: string
): Promise<{ ok: boolean; error?: string }> {
  if (!inMemoryAuthToken) {
    return { ok: false, error: 'Admin sign-in required to download attachments.' };
  }
  if (!/^\/api\/submissions\/attachment\/att_[a-zA-Z0-9._-]{6,90}$/.test(url)) {
    return { ok: false, error: 'Invalid attachment link.' };
  }
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: authHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) {
      const json = await parseJsonSafe<{ error?: string }>(res);
      return { ok: false, error: json?.error || `Could not download file (HTTP ${res.status}).` };
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = fileName || 'attachment';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while downloading attachment.' };
  }
}

export async function uploadMediaToBackend(
  blob: Blob,
  fileName: string
): Promise<{ ok: boolean; url?: string; key?: string; sizeBytes?: number; error?: string }> {
  if (!inMemoryAuthToken) {
    return { ok: false, error: 'Admin sign-in required to upload to server storage.' };
  }
  try {
    const rawType = (blob.type || '').split(';')[0].trim().toLowerCase();
    const mimeType =
      rawType && rawType !== 'application/octet-stream'
        ? rawType
        : inferMimeFromFileName(fileName) || 'application/octet-stream';
    const res = await fetch('/api/media', {
      method: 'POST',
      headers: authHeaders({
        'Content-Type': mimeType,
        'X-File-Name': encodeURIComponent(fileName.slice(0, 120)),
      }),
      body: blob,
    });
    const json = await parseJsonSafe<{
      ok?: boolean;
      url?: string;
      key?: string;
      sizeBytes?: number;
      error?: string;
    }>(res);
    if (!res.ok || !json?.url) {
      return { ok: false, error: json?.error || `Upload failed (HTTP ${res.status}).` };
    }
    return { ok: true, url: json.url, key: json.key, sizeBytes: json.sizeBytes };
  } catch {
    return { ok: false, error: 'Could not reach media upload endpoint.' };
  }
}
