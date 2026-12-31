import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { SitePopupConfig } from '../../types/cms';
import { createId, sanitizeNavigationHref } from '../../utils/mediaUtils';
import { MediaRenderer } from '../MediaRenderer';

const SESSION_KEY = 'coffee_oclock_popup_dismissed_session_v1';
const VISITOR_KEY = 'coffee_oclock_popup_dismissed_visitor_v1';

interface SitePopupOverlayProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  previewConfig?: SitePopupConfig;
  forceVisible?: boolean;
  maintenanceMode?: boolean;
  onPreviewClose?: () => void;
}

export function resetSitePopupDismissal(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(VISITOR_KEY);
  } catch {
    // ignore storage errors
  }
}

function matchesTargetPages(config: SitePopupConfig, currentPath: string): boolean {
  const normalizedPath = currentPath === '' ? '/' : currentPath;
  if (config.targetPages === 'home-only') {
    return normalizedPath === '/';
  }
  if (config.targetPages === 'custom') {
    const rawSlugs = (config.customSlugs || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .map((s) => (s.startsWith('/') ? s : `/${s}`));
    if (rawSlugs.length === 0) return true;
    return rawSlugs.includes(normalizedPath.toLowerCase());
  }
  return true;
}

function isDismissedByStorage(frequency: SitePopupConfig['frequency']): boolean {
  if (frequency === 'always') return false;
  try {
    if (frequency === 'once-per-session') {
      return window.sessionStorage.getItem(SESSION_KEY) === '1';
    }
    if (frequency === 'once-per-visitor') {
      return window.localStorage.getItem(VISITOR_KEY) === '1';
    }
  } catch {
    return false;
  }
  return false;
}

function persistDismissal(frequency: SitePopupConfig['frequency']): void {
  try {
    if (frequency === 'once-per-session') {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } else if (frequency === 'once-per-visitor') {
      window.localStorage.setItem(VISITOR_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
}

export function SitePopupOverlay({
  currentPath,
  onNavigate,
  previewConfig,
  forceVisible = false,
  maintenanceMode = false,
  onPreviewClose,
}: SitePopupOverlayProps) {
  const { data, addSubmission } = useCms();
  const { theme } = data.settings;
  const popup = previewConfig || data.settings.popup;

  const [visible, setVisible] = useState(forceVisible || maintenanceMode);
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (forceVisible || maintenanceMode) {
      setVisible(true);
      setSubmitted(false);
      setEmail('');
      return;
    }

    if (!popup?.enabled) {
      setVisible(false);
      return;
    }

    if (!matchesTargetPages(popup, currentPath)) {
      setVisible(false);
      return;
    }

    if (isDismissedByStorage(popup.frequency)) {
      setVisible(false);
      return;
    }

    const delayMs = Math.max(0, Math.min(60, Number(popup.delaySeconds) || 0)) * 1000;
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    forceVisible,
    maintenanceMode,
    popup?.enabled,
    popup?.delaySeconds,
    popup?.frequency,
    popup?.targetPages,
    popup?.customSlugs,
    currentPath,
  ]);

  useEffect(() => {
    if (!visible || maintenanceMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, forceVisible, maintenanceMode, popup?.frequency]);

  if (!popup || !visible) return null;

  const handleDismiss = () => {
    if (maintenanceMode) return;
    if (!forceVisible) {
      persistDismissal(popup.frequency);
    }
    setVisible(false);
    onPreviewClose?.();
  };

  const navigateToTarget = () => {
    const safeHref = sanitizeNavigationHref(popup.ctaTarget || '');
    if (!safeHref) {
      if (!maintenanceMode) handleDismiss();
      return;
    }

    if (!forceVisible && !maintenanceMode) {
      persistDismissal(popup.frequency);
      setVisible(false);
    }
    onPreviewClose?.();

    if (safeHref.startsWith('/')) {
      onNavigate(safeHref);
    } else if (popup.ctaOpenInNewTab) {
      const a = document.createElement('a');
      a.href = safeHref;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } else {
      window.location.assign(safeHref);
    }
  };

  const handleActionClick = () => {
    if (popup.purpose === 'privacy' && !maintenanceMode) {
      handleDismiss();
      return;
    }
    navigateToTarget();
  };

  const safeMaintenanceTarget = maintenanceMode
    ? sanitizeNavigationHref(popup.ctaTarget || '')
    : '';
  const hasMaintenanceTargetLink = Boolean(
    safeMaintenanceTarget && safeMaintenanceTarget !== '/'
  );

  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = email.trim();
    if (!cleanedEmail) return;

    if (!forceVisible) {
      addSubmission({
        id: createId('sub'),
        formId: 'site-popup-signup',
        formName: 'Website Pop-Up Signup',
        targetEmail: data.settings.primaryEmail || 'info@coffeeoclocknepal.com',
        submittedAt: new Date().toISOString(),
        status: 'new',
        deliveryMethod: 'smtp',
        deliveryNote: `Captured via Website Pop-Up on ${currentPath || '/'}`,
        payload: {
          email: cleanedEmail,
          source: `Pop-Up (${popup.style})`,
          page: currentPath || '/',
        },
      });
      persistDismissal(popup.frequency);
    }

    setSubmitted(true);
    setEmail('');
  };

  const cardRadius = `${Math.min(20, Math.max(8, theme.cardRadiusPx))}px`;
  const hasImage = Boolean(popup.imageUrl?.trim()) && popup.style !== 'banner';

  // 1) BANNER STYLE (top or bottom full-width compact bar)
  if (popup.style === 'banner') {
    const isTop = popup.position === 'top';
    return (
      <div
        role="region"
        aria-label={popup.headline || 'Site announcement'}
        className={`fixed inset-x-0 z-50 px-3 sm:px-5 ${
          isTop ? 'top-2 sm:top-3' : 'bottom-2 sm:bottom-3'
        }`}
      >
        <div
          className="max-w-[1280px] mx-auto border border-white/15 shadow-lg px-4 py-3 sm:px-5 sm:py-3.5 text-[#F6F6F3] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: theme.darkBandColor,
            borderRadius: `${Math.min(16, Math.max(8, theme.cardRadiusPx - 4))}px`,
          }}
        >
          <div className="min-w-0 flex-1 pr-6 sm:pr-2">
            {popup.eyebrow?.trim() && (
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#B7D8C9] mb-0.5">
                {popup.eyebrow}
              </p>
            )}
            <p className="text-xs sm:text-sm font-medium leading-snug">
              <span>{popup.headline}</span>
              {popup.body?.trim() && (
                <span className="text-white/75 font-normal"> — {popup.body}</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {popup.purpose === 'signup' ? (
              submitted ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#B7D8C9] font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{popup.signupSuccessMessage || 'Subscribed!'}</span>
                </span>
              ) : (
                <form onSubmit={handleSignupSubmit} className="flex items-center gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={popup.signupPlaceholder || 'Your email address'}
                    className="w-44 sm:w-56 px-3 py-1.5 text-xs text-[#171412] bg-white rounded-full focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-semibold text-white rounded-full hover:opacity-90 cursor-pointer whitespace-nowrap"
                    style={{ backgroundColor: theme.accentColor }}
                  >
                    {popup.ctaLabel || 'Subscribe'}
                  </button>
                </form>
              )
            ) : (
              <>
                {popup.ctaLabel?.trim() && (!maintenanceMode || hasMaintenanceTargetLink) && (
                  <button
                    type="button"
                    onClick={handleActionClick}
                    className="px-4 py-1.5 text-xs font-semibold text-white rounded-full hover:opacity-90 cursor-pointer whitespace-nowrap"
                    style={{ backgroundColor: theme.accentColor }}
                  >
                    {popup.ctaLabel}
                  </button>
                )}
                {!maintenanceMode && popup.dismissLabel?.trim() && (
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="px-3 py-1.5 text-xs font-medium text-white/75 hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    {popup.dismissLabel}
                  </button>
                )}
              </>
            )}

            {popup.purpose === 'signup' && hasMaintenanceTargetLink && (
              <button
                type="button"
                onClick={navigateToTarget}
                className="px-3.5 py-1.5 text-xs font-semibold text-white border border-white/30 rounded-full hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                Open Page
              </button>
            )}

            {!maintenanceMode && (
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Close notice"
                className="p-1.5 text-white/70 hover:text-white rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2) SLIDE-IN STYLE (floating corner card)
  if (popup.style === 'slide-in') {
    const isLeft = popup.position === 'bottom-left';
    return (
      <aside
        role="dialog"
        aria-label={popup.headline || 'Notice'}
        className={`fixed bottom-4 z-50 w-[calc(100vw-2rem)] max-w-sm ${
          isLeft ? 'left-4' : 'right-4'
        }`}
      >
        <div
          className="relative overflow-hidden border border-black/12 shadow-2xl"
          style={{
            backgroundColor: theme.surfaceColor,
            color: theme.textColor,
            borderRadius: cardRadius,
          }}
        >
          {!maintenanceMode && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close popup"
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/45 text-white hover:bg-black/65 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {hasImage && (
            <div className="aspect-[16/9] overflow-hidden bg-black/5">
              <MediaRenderer
                src={popup.imageUrl || ''}
                alt={popup.headline}
                mediaType="image"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-5 sm:p-6">
            {popup.eyebrow?.trim() && (
              <p
                className="text-[11px] font-medium uppercase tracking-[0.14em] mb-1.5"
                style={{ color: theme.accentColor }}
              >
                {popup.eyebrow}
              </p>
            )}
            <h3 className="font-editorial text-xl font-medium leading-snug pr-6">
              {popup.headline}
            </h3>
            {popup.body?.trim() && (
              <p className="mt-2 text-xs sm:text-sm leading-relaxed" style={{ color: theme.mutedTextColor }}>
                {popup.body}
              </p>
            )}

            <div className="mt-4">
              {popup.purpose === 'signup' ? (
                submitted ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-[#07503F] bg-[#E6EEE5] px-3 py-2.5 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{popup.signupSuccessMessage || 'Thank you for signing up.'}</span>
                  </div>
                ) : (
                  <form onSubmit={handleSignupSubmit} className="space-y-2.5">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={popup.signupPlaceholder || 'Enter your email address'}
                      className="w-full px-3.5 py-2.5 text-xs border border-black/15 rounded-full bg-white focus:outline-none focus:border-black/40"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 px-4 py-2.5 text-xs font-semibold text-white rounded-full hover:opacity-90 cursor-pointer"
                        style={{ backgroundColor: theme.accentColor }}
                      >
                        {popup.ctaLabel || 'Join Now'}
                      </button>
                      {!maintenanceMode && popup.dismissLabel?.trim() && (
                        <button
                          type="button"
                          onClick={handleDismiss}
                          className="px-3 py-2 text-xs font-medium hover:opacity-80 cursor-pointer"
                          style={{ color: theme.mutedTextColor }}
                        >
                          {popup.dismissLabel}
                        </button>
                      )}
                    </div>
                  </form>
                )
              ) : (
                <div className="flex items-center gap-2.5 flex-wrap">
                  {popup.ctaLabel?.trim() && (!maintenanceMode || hasMaintenanceTargetLink) && (
                    <button
                      type="button"
                      onClick={handleActionClick}
                      className="px-5 py-2.5 text-xs font-semibold text-white rounded-full hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: theme.accentColor }}
                    >
                      {popup.ctaLabel}
                    </button>
                  )}
                  {!maintenanceMode && popup.dismissLabel?.trim() && (
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="px-3 py-2 text-xs font-medium hover:opacity-80 cursor-pointer"
                      style={{ color: theme.mutedTextColor }}
                    >
                      {popup.dismissLabel}
                    </button>
                  )}
                </div>
              )}

              {popup.purpose === 'signup' && hasMaintenanceTargetLink && (
                <button
                  type="button"
                  onClick={navigateToTarget}
                  className="mt-3 w-full px-4 py-2 text-xs font-semibold border border-black/15 rounded-full hover:bg-black/5 cursor-pointer"
                  style={{ color: theme.textColor }}
                >
                  Continue to Active Page
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // 3) MODAL STYLE (centered overlay dialog)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={popup.headline || 'Website notice'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#131509]/60 backdrop-blur-[2px]"
      onClick={handleDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full overflow-hidden border border-black/12 shadow-2xl ${
          hasImage ? 'max-w-2xl grid grid-cols-1 md:grid-cols-12' : 'max-w-lg'
        }`}
        style={{
          backgroundColor: theme.surfaceColor,
          color: theme.textColor,
          borderRadius: cardRadius,
        }}
      >
        {!maintenanceMode && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close modal"
            className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-black/45 text-white hover:bg-black/65 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {hasImage && (
          <div className="md:col-span-5 aspect-[16/10] md:aspect-auto md:min-h-[320px] bg-black/5 overflow-hidden">
            <MediaRenderer
              src={popup.imageUrl || ''}
              alt={popup.headline}
              mediaType="image"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className={`${hasImage ? 'md:col-span-7' : ''} p-6 sm:p-8 flex flex-col justify-center`}>
          {popup.eyebrow?.trim() && (
            <p
              className="text-xs font-medium uppercase tracking-[0.14em] mb-2"
              style={{ color: theme.accentColor }}
            >
              {popup.eyebrow}
            </p>
          )}

          <h2 className="font-editorial text-2xl sm:text-3xl font-medium leading-[1.12] pr-6">
            {popup.headline}
          </h2>

          {popup.body?.trim() && (
            <p className="mt-3 text-sm leading-relaxed" style={{ color: theme.mutedTextColor }}>
              {popup.body}
            </p>
          )}

          <div className="mt-6">
            {popup.purpose === 'signup' ? (
              submitted ? (
                <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#07503F] bg-[#E6EEE5] px-4 py-3 rounded-lg">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{popup.signupSuccessMessage || 'Thank you for subscribing!'}</span>
                </div>
              ) : (
                <form onSubmit={handleSignupSubmit} className="space-y-3">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={popup.signupPlaceholder || 'Enter your email address'}
                    className="w-full px-4 py-2.5 text-sm border border-black/15 rounded-full bg-white focus:outline-none focus:border-black/40"
                  />
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="submit"
                      className="px-6 py-2.5 text-xs font-semibold text-white rounded-full hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: theme.accentColor }}
                    >
                      {popup.ctaLabel || 'Join Now'}
                    </button>
                    {!maintenanceMode && popup.dismissLabel?.trim() && (
                      <button
                        type="button"
                        onClick={handleDismiss}
                        className="px-3 py-2 text-xs font-medium hover:opacity-80 cursor-pointer"
                        style={{ color: theme.mutedTextColor }}
                      >
                        {popup.dismissLabel}
                      </button>
                    )}
                  </div>
                </form>
              )
            ) : (
              <div className="flex items-center gap-3 flex-wrap">
                {popup.ctaLabel?.trim() && (!maintenanceMode || hasMaintenanceTargetLink) && (
                  <button
                    type="button"
                    onClick={handleActionClick}
                    className="px-6 py-2.5 text-xs font-semibold text-white rounded-full hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: theme.accentColor }}
                  >
                    {popup.ctaLabel}
                  </button>
                )}
                {!maintenanceMode && popup.dismissLabel?.trim() && (
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="px-3 py-2 text-xs font-medium hover:opacity-80 cursor-pointer"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {popup.dismissLabel}
                  </button>
                )}
              </div>
            )}

            {popup.purpose === 'signup' && hasMaintenanceTargetLink && (
              <div className="mt-4 pt-4 border-t border-black/8">
                <button
                  type="button"
                  onClick={navigateToTarget}
                  className="px-5 py-2 text-xs font-semibold border border-black/15 rounded-full hover:bg-black/5 cursor-pointer"
                  style={{ color: theme.textColor }}
                >
                  Continue to Active Page
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
