import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Lock, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useResolvedMediaUrl } from '../utils/mediaStore';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ViewOnlyPdfViewerProps {
  fileUrl: string;
  title: string;
  accentColor?: string;
  isDark?: boolean;
}

function isSafePdfUrl(url: string): boolean {
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('/') ||
    url.startsWith('blob:') ||
    url.startsWith('data:application/pdf')
  );
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) return null;
    const base64 = dataUrl.slice(commaIdx + 1);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Canvas-based View-Only PDF Reader powered by PDF.js:
 * - Works identically across iOS Safari, Android Chrome, and Desktop browsers
 * - Never exposes a download button, print action, direct file link, or native PDF toolbar
 * - Blocks right-click save, drag, text selection, and Ctrl/Cmd+S/P shortcuts while focused
 */
export function ViewOnlyPdfViewer({
  fileUrl,
  title,
  accentColor = '#07503F',
  isDark = false,
}: ViewOnlyPdfViewerProps) {
  const resolvedUrl = useResolvedMediaUrl(fileUrl);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(760);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Measure container width responsively so PDF fits cleanly on both mobile and desktop
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(260, Math.floor(el.clientWidth - 24));
      setContainerWidth(next);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load PDF document when URL changes
  useEffect(() => {
    let cancelled = false;

    const cleanupDoc = () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
    };

    if (!resolvedUrl) {
      cleanupDoc();
      setLoading(false);
      setNumPages(0);
      setError('No PDF file attached yet.');
      return;
    }

    if (!isSafePdfUrl(resolvedUrl)) {
      cleanupDoc();
      setLoading(false);
      setNumPages(0);
      setError('Unsupported PDF URL format.');
      return;
    }

    setLoading(true);
    setError(null);
    setPageNumber(1);
    setZoom(1);

    const loadTask = resolvedUrl.startsWith('data:application/pdf')
      ? (() => {
          const bytes = dataUrlToUint8Array(resolvedUrl);
          return bytes
            ? pdfjsLib.getDocument({ data: bytes })
            : pdfjsLib.getDocument({ url: resolvedUrl });
        })()
      : pdfjsLib.getDocument({ url: resolvedUrl, withCredentials: false });

    loadTask.promise
      .then((pdf) => {
        if (cancelled) {
          void pdf.cleanup();
          return;
        }
        cleanupDoc();
        pdfDocRef.current = pdf;
        setNumPages(pdf.numPages);
        setPageNumber(1);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          setNumPages(0);
          setError(
            'Unable to render this PDF inline. Upload the PDF directly in Admin so it streams cleanly on all devices.'
          );
        }
      });

    return () => {
      cancelled = true;
      void loadTask.destroy();
      cleanupDoc();
    };
  }, [resolvedUrl]);

  // Render active page onto HiDPI canvas whenever pageNumber, zoom, or containerWidth changes
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdf || !canvas || numPages === 0) return;

    let cancelled = false;

    const renderPage = async () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }

      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(2.2, containerWidth / baseViewport.width);
        const cssScale = Math.max(0.45, fitScale * zoom);
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);

        const cssViewport = page.getViewport({ scale: cssScale });
        const renderViewport = page.getViewport({ scale: cssScale * outputScale });

        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const task = page.render({
          canvasContext: ctx,
          viewport: renderViewport,
          canvas,
        });
        renderTaskRef.current = task;
        await task.promise;
      } catch (err) {
        if (
          !cancelled &&
          !(err instanceof Error && err.name === 'RenderingCancelledException')
        ) {
          setError('Could not display this PDF page.');
        }
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pageNumber, numPages, zoom, containerWidth]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'p')) {
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowRight' && pageNumber < numPages) {
      setPageNumber((p) => Math.min(numPages, p + 1));
    } else if (e.key === 'ArrowLeft' && pageNumber > 1) {
      setPageNumber((p) => Math.max(1, p - 1));
    }
  };

  const borderCls = isDark ? 'border-white/12' : 'border-black/12';
  const toolbarBg = isDark ? 'bg-white/6 text-[#F6F6F3]' : 'bg-[#F4F3EF] text-[#131509]';
  const stageBg = isDark ? 'bg-[#0C0E07]' : 'bg-[#E9E8E2]';

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className={`rounded-[14px] border ${borderCls} overflow-hidden select-none focus:outline-none`}
      aria-label={`View-only PDF viewer for ${title}`}
    >
      {/* Toolbar: Page navigation & zoom only — NO download or print buttons */}
      <div
        className={`px-3.5 sm:px-5 py-2.5 border-b ${borderCls} ${toolbarBg} flex flex-wrap items-center justify-between gap-3 text-xs`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
          <span className="font-medium truncate max-w-[180px] sm:max-w-[300px]">{title}</span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
              isDark ? 'bg-white/10 text-white/80' : 'bg-black/6 text-black/70'
            }`}
          >
            <Lock className="w-2.5 h-2.5" />
            <span>View Only</span>
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 ml-auto">
          {numPages > 0 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className={`p-1.5 rounded border ${borderCls} disabled:opacity-35 cursor-pointer`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] tabular-nums px-1.5 whitespace-nowrap">
                {pageNumber} / {numPages}
              </span>
              <button
                type="button"
                disabled={pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                aria-label="Next page"
                className={`p-1.5 rounded border ${borderCls} disabled:opacity-35 cursor-pointer`}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={zoom <= 0.7}
              onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.15) * 100) / 100))}
              aria-label="Zoom out"
              className={`p-1.5 rounded border ${borderCls} disabled:opacity-35 cursor-pointer`}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] tabular-nums w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              disabled={zoom >= 2}
              onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.15) * 100) / 100))}
              aria-label="Zoom in"
              className={`p-1.5 rounded border ${borderCls} disabled:opacity-35 cursor-pointer`}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Stage */}
      <div
        ref={containerRef}
        className={`${stageBg} p-3 sm:p-5 overflow-auto max-h-[78vh] min-h-[360px] flex items-start justify-center`}
      >
        {loading ? (
          <div className="py-20 text-xs opacity-70">Loading document preview...</div>
        ) : error ? (
          <div className="py-16 px-4 text-center max-w-md text-xs opacity-75">{error}</div>
        ) : (
          <canvas
            ref={canvasRef}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="shadow-md rounded-[4px] bg-white block max-w-none"
          />
        )}
      </div>
    </div>
  );
}
