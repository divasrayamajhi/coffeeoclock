import { FormDefinition, VideoSourceType, WhatsAppConfig } from '../types/cms';

export function detectVideoSource(url: string): VideoSourceType {
  const lower = url.trim().toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return 'youtube';
  }
  if (lower.includes('vimeo.com')) {
    return 'vimeo';
  }
  return 'direct';
}

export function getVideoEmbedUrl(
  url: string,
  autoplay = false,
  muted = false,
  background = false
): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  // YouTube
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) {
    const id = ytMatch[1];
    const shouldAuto = autoplay || background;
    const origin =
      typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
        ? window.location.origin
        : '';
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      enablejsapi: '1',
      ...(origin ? { origin } : {}),
      ...(shouldAuto ? { autoplay: '1', loop: '1', playlist: id } : {}),
      ...(muted || background || shouldAuto ? { mute: '1' } : {}),
      ...(background ? { controls: '0', iv_load_policy: '3', disablekb: '1' } : {}),
    });
    return `https://www.youtube.com/embed/${id}?${params.toString()}`;
  }

  // Vimeo
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    const id = vimeoMatch[1];
    const shouldAuto = autoplay || background;
    const params = new URLSearchParams({
      playsinline: '1',
      api: '1',
      ...(shouldAuto ? { autoplay: '1', loop: '1' } : {}),
      ...(muted || background || shouldAuto ? { muted: '1' } : {}),
      ...(background ? { background: '1', byline: '0', title: '0' } : {}),
    });
    return `https://player.vimeo.com/video/${id}?${params.toString()}`;
  }

  return null;
}

export function formatNpr(amount: number): string {
  return `NPR ${new Intl.NumberFormat('en-NP').format(Math.round(amount))}`;
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function buildWhatsAppHref(config: WhatsAppConfig): string {
  if (config.customUrl && config.customUrl.trim()) {
    const trimmed = config.customUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
  }
  const digits = (config.phoneNumber || '').replace(/[^\d]/g, '');
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  if (config.prefilledMessage && config.prefilledMessage.trim()) {
    return `${base}?text=${encodeURIComponent(config.prefilledMessage.trim())}`;
  }
  return base;
}

export function buildProductWhatsAppHref(
  productName: string,
  customMessage: string | undefined,
  fallbackConfig: WhatsAppConfig,
  phoneOverride?: string
): string {
  const rawPhone = (phoneOverride || '').trim() || fallbackConfig.phoneNumber || '';
  const digits = rawPhone.replace(/[^\d]/g, '');
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  const message =
    (customMessage || '').trim() ||
    `Hello! I would like to enquire about "${productName}".`;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function sanitizeNavigationHref(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return trimmed;
    }
  } catch {
    // Allow clean relative internal slugs like "house-menu" or "events-workshops/friday"
    if (/^[a-zA-Z0-9][a-zA-Z0-9/_?=&.-]*$/.test(trimmed) && !trimmed.includes(':')) {
      return `/${trimmed}`;
    }
    return null;
  }
  return null;
}

/**
 * Compresses an uploaded image File to a reasonable JPEG Data URL
 * while preserving PNG/SVG transparency when requested.
 */
export function readImageFileAsDataUrl(
  file: File,
  maxDimension = 1400,
  preserveTransparency = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const raw = String(reader.result);
      if (
        preserveTransparency &&
        (file.type === 'image/svg+xml' ||
          (file.type === 'image/png' && file.size <= 450 * 1024) ||
          (file.type === 'image/webp' && file.size <= 450 * 1024))
      ) {
        resolve(raw);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(raw);
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mime =
          preserveTransparency && (file.type === 'image/png' || file.type === 'image/webp')
            ? 'image/png'
            : 'image/jpeg';
        resolve(canvas.toDataURL(mime, 0.84));
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Reads a small video file (< 2.5MB) as a Data URL for localStorage persistence,
 * or creates a session Blob URL for larger local videos.
 */
export function readVideoFile(file: File): Promise<{ url: string; persisted: boolean }> {
  return new Promise((resolve, reject) => {
    if (file.size <= 2.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read video file'));
      reader.onload = () => resolve({ url: String(reader.result), persisted: true });
      reader.readAsDataURL(file);
    } else {
      const blobUrl = URL.createObjectURL(file);
      resolve({ url: blobUrl, persisted: false });
    }
  });
}

/**
 * Reads an uploaded PDF file (< 2MB persisted as base64 Data URL; larger uses Blob URL for current session).
 */
export function readPdfFile(
  file: File
): Promise<{ url: string; persisted: boolean; sizeLabel: string }> {
  const kb = Math.round(file.size / 1024);
  const sizeLabel = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, kb)} KB`;

  return new Promise((resolve, reject) => {
    if (file.size <= 2 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read PDF file'));
      reader.onload = () =>
        resolve({ url: String(reader.result), persisted: true, sizeLabel });
      reader.readAsDataURL(file);
    } else {
      const blobUrl = URL.createObjectURL(file);
      resolve({ url: blobUrl, persisted: false, sizeLabel });
    }
  });
}

/**
 * Generates a real, standards-compliant PDF 1.4 Data URL so default events
 * come with immediately viewable & downloadable PDF syllabi/schedules.
 */
export function createSamplePdfDataUrl(
  title: string,
  subtitle: string,
  lines: string[]
): string {
  const escapePdfText = (s: string) =>
    s
      .replace(/[^\x20-\x7E]/g, '-')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const streamOps: string[] = [
    'BT',
    '/F2 18 Tf',
    '54 745 Td',
    `(${escapePdfText(title)}) Tj`,
    '0 -24 Td',
    '/F1 11 Tf',
    `(${escapePdfText(subtitle)}) Tj`,
    '0 -26 Td',
    '/F1 10 Tf',
    '(Coffee O\'Clock Nepal - Kshetrapur-2, Bharatpur, Chitwan | +977 9807266684) Tj',
    '0 -28 Td',
  ];

  for (const line of lines) {
    streamOps.push(`(${escapePdfText(line)}) Tj`);
    streamOps.push('0 -18 Td');
  }
  streamOps.push('ET');

  const contentStream = streamOps.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return `data:application/pdf;base64,${btoa(pdf)}`;
}

export function buildMailtoHref(
  form: Pick<FormDefinition, 'name' | 'targetEmail' | 'ccEmail' | 'subjectPrefix'>,
  payload: Record<string, string>
): string {
  const senderName =
    payload.fullName ||
    payload.guestName ||
    payload.contactPerson ||
    payload.studentName ||
    payload.businessName ||
    'Website Visitor';
  const subject = `${form.subjectPrefix || `[${form.name}]`} Inquiry from ${senderName}`;
  const lines = [
    `Form: ${form.name}`,
    `Submitted via Coffee O'Clock Nepal Website`,
    `----------------------------------------`,
    ...Object.entries(payload).map(([k, v]) => `${k}: ${v || '—'}`),
  ];
  const params = new URLSearchParams();
  if (form.ccEmail?.trim()) {
    params.set('cc', form.ccEmail.trim());
  }
  params.set('subject', subject);
  params.set('body', lines.join('\n'));
  return `mailto:${encodeURIComponent(form.targetEmail.trim())}?${params.toString()}`;
}

export function isValidSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('idb://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('data:application/pdf') ||
    trimmed.startsWith('blob:')
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
