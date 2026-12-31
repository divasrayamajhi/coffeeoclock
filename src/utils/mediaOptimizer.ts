import { isIdbUrl, MAX_MEDIA_UPLOAD_BYTES, saveBlobToMediaStore } from './mediaStore';
import { CompressionQualityPreset, MediaCompressionSettings } from '../types/cms';

export type ImageOptimizationPreset = 'hero' | 'card' | 'logo' | 'cursor' | 'background';

export interface MediaOptimizationResult {
  url: string;
  originalBytes: number;
  optimizedBytes: number;
  savedPercent: number;
  format: string;
  width?: number;
  height?: number;
  posterUrl?: string;
  persisted: boolean;
  sizeLabel: string;
  summary: string;
}

export interface AttachmentCompressionResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  compressed: boolean;
  summary: string;
}

const DEFAULT_COMPRESSION_SETTINGS: MediaCompressionSettings = {
  enabled: true,
  preset: 'balanced',
  compressFormAttachments: true,
  lazyLoadImages: true,
};

let activeCompressionSettings: MediaCompressionSettings = { ...DEFAULT_COMPRESSION_SETTINGS };

export function setActiveCompressionSettings(settings?: Partial<MediaCompressionSettings>): void {
  activeCompressionSettings = {
    ...DEFAULT_COMPRESSION_SETTINGS,
    ...(settings || {}),
  };
}

export function getActiveCompressionSettings(): MediaCompressionSettings {
  return activeCompressionSettings;
}

const QUALITY_PROFILES: Record<
  CompressionQualityPreset,
  { dimFactor: number; budgetFactor: number; photoQualities: number[]; logoQualities: number[] }
> = {
  maximum: {
    dimFactor: 0.78,
    budgetFactor: 0.58,
    photoQualities: [0.76, 0.66, 0.56, 0.48],
    logoQualities: [0.84, 0.74, 0.64],
  },
  balanced: {
    dimFactor: 1,
    budgetFactor: 1,
    photoQualities: [0.86, 0.78, 0.7, 0.62],
    logoQualities: [0.92, 0.84, 0.76],
  },
  'high-quality': {
    dimFactor: 1.15,
    budgetFactor: 1.65,
    photoQualities: [0.93, 0.88, 0.82],
    logoQualities: [0.96, 0.9, 0.84],
  },
};

const PRESET_CONFIG: Record<
  ImageOptimizationPreset,
  { maxDim: number; targetBytes: number; preserveTransparency: boolean }
> = {
  hero: { maxDim: 1920, targetBytes: 420 * 1024, preserveTransparency: false },
  card: { maxDim: 1400, targetBytes: 240 * 1024, preserveTransparency: false },
  background: { maxDim: 1600, targetBytes: 300 * 1024, preserveTransparency: false },
  logo: { maxDim: 640, targetBytes: 180 * 1024, preserveTransparency: true },
  cursor: { maxDim: 128, targetBytes: 60 * 1024, preserveTransparency: true },
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function calcSavedPercent(original: number, optimized: number): number {
  if (original <= 0 || optimized >= original) return 0;
  return Math.max(0, Math.min(99, Math.round(((original - optimized) / original) * 100)));
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    } catch {
      resolve(null);
    }
  });
}

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, cleanup: () => URL.revokeObjectURL(objectUrl) });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file'));
    };
    img.src = objectUrl;
  });
}

/**
 * Built-in adaptive image optimizer:
 * - Resizes oversized photos to preset-appropriate dimensions
 * - Converts to WebP (with JPEG/PNG fallback) stepping quality until hitting byte budget
 * - Preserves transparency for logos & custom cursors (and keeps SVGs crisp)
 * - Stores binary blob in IndexedDB (`idb://...`) so localStorage stays lightweight
 */
export async function optimizeImageFile(
  file: File,
  preset: ImageOptimizationPreset = 'card'
): Promise<MediaOptimizationResult> {
  const originalBytes = file.size;
  if (originalBytes > MAX_MEDIA_UPLOAD_BYTES) {
    throw new Error(`Image is ${formatBytes(originalBytes)}. Maximum upload size is 25 MB.`);
  }
  const baseConfig = PRESET_CONFIG[preset];
  const profile = QUALITY_PROFILES[activeCompressionSettings.preset] || QUALITY_PROFILES.balanced;

  // If compression is disabled in Site Settings, upload original raster image directly
  if (!activeCompressionSettings.enabled && file.type !== 'image/svg+xml' && !file.name.toLowerCase().endsWith('.svg')) {
    const saved = await saveBlobToMediaStore(file, {
      fileName: file.name,
      originalBytes,
    });
    const formatLabel = (file.type.split('/')[1] || 'IMG').toUpperCase();
    const cloudSuffix =
      saved.storage === 'cloud'
        ? ' · Synced to cloud'
        : ` · Local only (${saved.uploadError || 'could not upload to cloud'})`;
    return {
      url: saved.url,
      originalBytes,
      optimizedBytes: saved.sizeBytes,
      savedPercent: 0,
      format: formatLabel,
      persisted: saved.storage === 'cloud' || isIdbUrl(saved.url),
      sizeLabel: formatBytes(saved.sizeBytes),
      summary: `Uploaded original ${formatBytes(saved.sizeBytes)} (${formatLabel})${cloudSuffix}`,
    };
  }

  const config = {
    maxDim: Math.round(baseConfig.maxDim * profile.dimFactor),
    targetBytes: Math.round(baseConfig.targetBytes * profile.budgetFactor),
    preserveTransparency: baseConfig.preserveTransparency,
  };

  // Keep SVG vector crisp; trim redundant whitespace if possible
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    const text = await file.text();
    const cleaned = text.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
    const svgBlob = new Blob([cleaned], { type: 'image/svg+xml' });
    const saved = await saveBlobToMediaStore(svgBlob, {
      fileName: file.name,
      originalBytes,
    });
    const savedPct = calcSavedPercent(originalBytes, saved.sizeBytes);
    return {
      url: saved.url,
      originalBytes,
      optimizedBytes: saved.sizeBytes,
      savedPercent: savedPct,
      format: 'SVG',
      persisted: isIdbUrl(saved.url),
      sizeLabel: formatBytes(saved.sizeBytes),
      summary:
        savedPct > 0
          ? `Optimized SVG: ${formatBytes(originalBytes)} → ${formatBytes(saved.sizeBytes)} (${savedPct}% smaller)`
          : `Saved SVG (${formatBytes(saved.sizeBytes)})`,
    };
  }

  const { img, cleanup } = await loadImageFromFile(file);
  try {
    const naturalW = img.naturalWidth || img.width || 1;
    const naturalH = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, config.maxDim / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D unavailable');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const hasAlphaCandidate =
      config.preserveTransparency &&
      (file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif');

    // Try WebP first (supports both lossy photo compression AND alpha transparency!)
    const qualities =
      preset === 'logo' || preset === 'cursor' ? profile.logoQualities : profile.photoQualities;
    let bestBlob: Blob | null = null;
    let formatLabel = 'WebP';

    for (const q of qualities) {
      const candidate = await canvasToBlob(canvas, 'image/webp', q);
      if (candidate && candidate.type === 'image/webp') {
        bestBlob = candidate;
        formatLabel = 'WebP';
        if (candidate.size <= config.targetBytes) break;
      } else {
        break;
      }
    }

    // Fallback if browser doesn't encode WebP
    if (!bestBlob) {
      if (hasAlphaCandidate) {
        bestBlob = await canvasToBlob(canvas, 'image/png', 0.92);
        formatLabel = 'PNG';
      } else {
        for (const q of qualities) {
          const candidate = await canvasToBlob(canvas, 'image/jpeg', q);
          if (candidate) {
            bestBlob = candidate;
            formatLabel = 'JPEG';
            if (candidate.size <= config.targetBytes) break;
          }
        }
      }
    }

    // If re-encoding was somehow larger than an already-small original that needed no resize, keep original
    const finalBlob: Blob =
      !bestBlob || (scale === 1 && bestBlob.size >= originalBytes) ? file : bestBlob;
    if (finalBlob === file) {
      formatLabel = (file.type.split('/')[1] || 'IMG').toUpperCase();
    }

    const saved = await saveBlobToMediaStore(finalBlob, {
      fileName: file.name,
      originalBytes,
    });
    const savedPct = calcSavedPercent(originalBytes, saved.sizeBytes);
    const cloudSuffix =
      saved.storage === 'cloud'
        ? ' · Synced to cloud'
        : ` · Local only (${saved.uploadError || 'could not upload to cloud'})`;

    return {
      url: saved.url,
      originalBytes,
      optimizedBytes: saved.sizeBytes,
      savedPercent: savedPct,
      format: formatLabel,
      width,
      height,
      persisted: saved.storage === 'cloud' || isIdbUrl(saved.url),
      sizeLabel: formatBytes(saved.sizeBytes),
      summary:
        savedPct > 0
          ? `Compressed ${formatBytes(originalBytes)} → ${formatBytes(saved.sizeBytes)} (${savedPct}% smaller · ${formatLabel} ${width}×${height})${cloudSuffix}`
          : `Optimized ${formatBytes(saved.sizeBytes)} (${formatLabel} ${width}×${height})${cloudSuffix}`,
    };
  } finally {
    cleanup();
  }
}

/**
 * Extracts a crisp WebP poster frame from a local video File and stores it in IndexedDB.
 */
async function extractVideoPoster(file: File): Promise<string | undefined> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Poster timeout')), 6000);
      video.onloadeddata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Video load failed'));
      };
    });

    const targetTime = Number.isFinite(video.duration) && video.duration > 1 ? Math.min(0.6, video.duration * 0.15) : 0;
    if (targetTime > 0) {
      await new Promise<void>((resolve) => {
        const timeout = window.setTimeout(resolve, 2500);
        video.onseeked = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        try {
          video.currentTime = targetTime;
        } catch {
          window.clearTimeout(timeout);
          resolve();
        }
      });
    }

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const scale = Math.min(1, 1280 / Math.max(vw, vh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob =
      (await canvasToBlob(canvas, 'image/webp', 0.8)) ||
      (await canvasToBlob(canvas, 'image/jpeg', 0.82));
    if (!blob) return undefined;

    const saved = await saveBlobToMediaStore(blob, {
      fileName: `${file.name}-poster.webp`,
      originalBytes: blob.size,
    });
    return saved.url;
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Optional in-browser 720p WebM video compressor for heavy raw camera/phone clips.
 * Downscales to max 1280px wide and encodes via MediaRecorder (~1.8 Mbps).
 */
async function transcodeVideoTo720p(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; label: string } | null> {
  if (typeof MediaRecorder === 'undefined') return null;

  // Prefer MP4 (H.264) for universal iOS Safari + Android + Desktop autoplay compatibility.
  // Never convert an already mobile-friendly MP4/MOV into WebM, which breaks iOS Safari playback!
  const isAlreadyMp4OrMov =
    file.type === 'video/mp4' ||
    file.type === 'video/quicktime' ||
    file.type === 'video/x-m4v' ||
    /\.(mp4|mov|m4v)$/i.test(file.name);

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
  ];

  const supportedMp4 = mp4Candidates.find((m) => MediaRecorder.isTypeSupported(m));
  const supportedWebm = isAlreadyMp4OrMov
    ? undefined
    : webmCandidates.find((m) => MediaRecorder.isTypeSupported(m));

  const supportedMime = supportedMp4 || supportedWebm;
  if (!supportedMime) return null;

  const outputMime = supportedMp4 ? 'video/mp4' : 'video/webm';
  const outputLabel = supportedMp4 ? 'MP4 720p' : 'WebM 720p';

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = objectUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not decode video for compression'));
    });

    const duration = video.duration;
    // Cap real-time browser transcode to 45s clips so the UI stays responsive
    if (!Number.isFinite(duration) || duration <= 0 || duration > 45) {
      return null;
    }

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const scale = Math.min(1, 1280 / Math.max(vw, vh));
    const width = Math.max(2, Math.round((vw * scale) / 2) * 2);
    const height = Math.max(2, Math.round((vh * scale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') return null;

    const stream = canvas.captureStream(24);
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: supportedMime,
      videoBitsPerSecond: 1_800_000,
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: outputMime }));
    });

    let rafId = 0;
    const drawFrame = () => {
      if (video.paused || video.ended) return;
      ctx.drawImage(video, 0, 0, width, height);
      if (onProgress && duration > 0) {
        onProgress(Math.min(99, Math.round((video.currentTime / duration) * 100)));
      }
      rafId = window.requestAnimationFrame(drawFrame);
    };

    recorder.start(250);
    await video.play();
    drawFrame();

    await new Promise<void>((resolve) => {
      video.onended = () => resolve();
      video.onerror = () => resolve();
    });

    if (rafId) window.cancelAnimationFrame(rafId);
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    stream.getTracks().forEach((t) => t.stop());

    const result = await donePromise;
    onProgress?.(100);
    return result.size > 0 ? { blob: result, label: outputLabel } : null;
  } catch {
    return null;
  } finally {
    video.pause();
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Optimizes an uploaded video File:
 * - Automatically extracts & compresses a WebP poster frame
 * - Optionally transcodes heavy clips (<=45s) while preserving iOS Safari MP4 compatibility
 * - Uploads to Cloudflare R2 (/api/media) so videos work across both mobile and desktop
 */
export async function optimizeVideoFile(
  file: File,
  options: { compress?: boolean; onProgress?: (pct: number) => void } = {}
): Promise<MediaOptimizationResult> {
  const originalBytes = file.size;
  if (originalBytes > MAX_MEDIA_UPLOAD_BYTES && !options.compress) {
    throw new Error(`Video is ${formatBytes(originalBytes)}. Maximum upload size is 25 MB.`);
  }
  const posterUrl = await extractVideoPoster(file);

  let finalBlob: Blob = file;
  let formatLabel = (file.type.split('/')[1] || 'MP4').toUpperCase();

  if (options.compress && file.size > 1.5 * 1024 * 1024) {
    const compressed = await transcodeVideoTo720p(file, options.onProgress);
    if (compressed && compressed.blob.size < originalBytes) {
      finalBlob = compressed.blob;
      formatLabel = compressed.label;
    }
  }

  if (finalBlob.size > MAX_MEDIA_UPLOAD_BYTES) {
    throw new Error(`Video is ${formatBytes(finalBlob.size)}. Maximum upload size is 25 MB.`);
  }

  const saved = await saveBlobToMediaStore(finalBlob, {
    fileName: file.name,
    originalBytes,
  });
  const savedPct = calcSavedPercent(originalBytes, saved.sizeBytes);
  const storageSuffix =
    saved.storage === 'cloud'
      ? ' · Synced to cloud'
      : ` · Local browser only (${saved.uploadError || 'cloud upload failed'})`;

  return {
    url: saved.url,
    posterUrl,
    originalBytes,
    optimizedBytes: saved.sizeBytes,
    savedPercent: savedPct,
    format: formatLabel,
    persisted: saved.storage === 'cloud' || isIdbUrl(saved.url),
    sizeLabel: formatBytes(saved.sizeBytes),
    summary:
      savedPct > 0
        ? `Compressed video ${formatBytes(originalBytes)} → ${formatBytes(saved.sizeBytes)} (${savedPct}% smaller · ${formatLabel}) + poster${storageSuffix}`
        : `Saved ${formatLabel} (${formatBytes(saved.sizeBytes)})${posterUrl ? ' + auto poster' : ''}${storageSuffix}`,
  };
}

/**
 * Uploads PDF files (up to 25 MB) directly to cloud storage (/api/media) so visitors on all devices can view them.
 */
export async function optimizePdfFile(file: File): Promise<MediaOptimizationResult> {
  const originalBytes = file.size;
  if (originalBytes > MAX_MEDIA_UPLOAD_BYTES) {
    throw new Error(`PDF is ${formatBytes(originalBytes)}. Maximum upload size is 25 MB.`);
  }
  const pdfBlob =
    file.type === 'application/pdf'
      ? file
      : new Blob([await file.arrayBuffer()], { type: 'application/pdf' });

  const saved = await saveBlobToMediaStore(pdfBlob, {
    fileName: file.name,
    originalBytes,
  });

  const storageSuffix =
    saved.storage === 'cloud'
      ? ' · Synced to cloud'
      : ` · Local browser only (${saved.uploadError || 'cloud upload failed'})`;

  return {
    url: saved.url,
    originalBytes,
    optimizedBytes: saved.sizeBytes,
    savedPercent: 0,
    format: 'PDF',
    persisted: saved.storage === 'cloud' || isIdbUrl(saved.url),
    sizeLabel: formatBytes(saved.sizeBytes),
    summary: `Uploaded PDF (${formatBytes(saved.sizeBytes)})${storageSuffix}`,
  };
}

/**
 * Compresses large uploaded image attachments (e.g., phone photos of payment slips or IDs)
 * before uploading to `/api/submissions/attachment` or attaching to SMTP emails.
 * Leaves PDFs and Word documents untouched.
 */
export async function compressAttachmentFile(
  file: File,
  options: { maxDim?: number; targetBytes?: number } = {}
): Promise<AttachmentCompressionResult> {
  const originalBytes = file.size;
  const isCompressibleImage =
    /^image\/(jpeg|jpg|png|webp)$/i.test(file.type) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);

  if (
    !isCompressibleImage ||
    !activeCompressionSettings.enabled ||
    !activeCompressionSettings.compressFormAttachments ||
    originalBytes < 140 * 1024
  ) {
    return {
      file,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      compressed: false,
      summary: `${formatBytes(originalBytes)}`,
    };
  }

  const profile = QUALITY_PROFILES[activeCompressionSettings.preset] || QUALITY_PROFILES.balanced;
  const maxDim = Math.round((options.maxDim || 1600) * profile.dimFactor);
  const targetBytes = Math.round((options.targetBytes || 350 * 1024) * profile.budgetFactor);

  try {
    const { img, cleanup } = await loadImageFromFile(file);
    try {
      const naturalW = img.naturalWidth || img.width || 1;
      const naturalH = img.naturalHeight || img.height || 1;
      const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
      const width = Math.max(1, Math.round(naturalW * scale));
      const height = Math.max(1, Math.round(naturalH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return {
          file,
          originalBytes,
          compressedBytes: originalBytes,
          savedPercent: 0,
          compressed: false,
          summary: `${formatBytes(originalBytes)}`,
        };
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Encode as universal JPEG for email client & PDF viewer attachment compatibility
      let bestBlob: Blob | null = null;
      for (const q of profile.photoQualities) {
        const candidate = await canvasToBlob(canvas, 'image/jpeg', q);
        if (candidate) {
          bestBlob = candidate;
          if (candidate.size <= targetBytes) break;
        }
      }

      if (!bestBlob || bestBlob.size >= originalBytes * 0.95) {
        return {
          file,
          originalBytes,
          compressedBytes: originalBytes,
          savedPercent: 0,
          compressed: false,
          summary: `${formatBytes(originalBytes)}`,
        };
      }

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'attachment';
      const compressedFile = new File([bestBlob], `${baseName}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });
      const savedPercent = calcSavedPercent(originalBytes, compressedFile.size);
      return {
        file: compressedFile,
        originalBytes,
        compressedBytes: compressedFile.size,
        savedPercent,
        compressed: true,
        summary: `Compressed ${formatBytes(originalBytes)} → ${formatBytes(compressedFile.size)} (${savedPercent}% smaller)`,
      };
    } finally {
      cleanup();
    }
  } catch {
    return {
      file,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      compressed: false,
      summary: `${formatBytes(originalBytes)}`,
    };
  }
}
