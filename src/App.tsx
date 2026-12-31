import { useEffect, useState } from 'react';
import { CmsProvider, useCms } from './context/CmsContext';
import { CustomCursor } from './components/CustomCursor';
import { StorefrontHeader } from './components/storefront/StorefrontHeader';
import { HomePage } from './components/storefront/HomePage';
import { SubPageView } from './components/storefront/SubPageView';
import { EventDetailView } from './components/storefront/EventDetailView';
import { StorefrontFooter } from './components/storefront/StorefrontFooter';
import { SitePopupOverlay } from './components/storefront/SitePopupOverlay';
import { AdminPage } from './components/admin/AdminPage';
import { useResolvedMediaUrl } from './utils/mediaStore';
import { sanitizeNavigationHref } from './utils/mediaUtils';
import { DEFAULT_CMS_DATA } from './data/defaultCmsData';

function normalizeCleanRoute(rawPath: string): string {
  const [pathPart, queryPart] = rawPath.split('?');
  const withSlash =
    !pathPart || pathPart === '/'
      ? '/'
      : pathPart.startsWith('/')
      ? pathPart
      : `/${pathPart}`;
  const trimmed = withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash;
  return queryPart ? `${trimmed}?${queryPart}` : trimmed;
}

function readRouteFromLocation(): string {
  // Transparently upgrade any legacy /#/path bookmarks into clean /path URLs
  const rawHash = window.location.hash.replace(/^#/, '');
  if (rawHash.startsWith('/')) {
    const cleanFromHash = normalizeCleanRoute(rawHash);
    try {
      window.history.replaceState(null, '', cleanFromHash);
    } catch {
      // ignore history errors in sandboxed iframes
    }
    return cleanFromHash;
  }

  const pathname = window.location.pathname || '/';
  const search = window.location.search || '';
  return normalizeCleanRoute(`${pathname}${search}`);
}

function resolveMaintenanceAllowedPath(rawTarget: string | undefined): string | null {
  const trimmed = (rawTarget || '').trim();
  if (!trimmed) return null;
  const safeHref = sanitizeNavigationHref(trimmed);
  if (!safeHref) return null;

  let pathCandidate = safeHref;
  if (!pathCandidate.startsWith('/')) {
    try {
      const parsed = new URL(pathCandidate);
      if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
        pathCandidate = parsed.pathname;
      } else {
        return null;
      }
    } catch {
      return null;
    }
  }

  const [pathOnly] = pathCandidate.split(/[?#]/);
  const normalized = normalizeCleanRoute(pathOnly).toLowerCase();
  if (normalized === '/' || normalized === '/admin') return null;
  return normalized;
}

function isPathAllowedInMaintenance(cleanPath: string, allowedPath: string | null): boolean {
  if (!allowedPath) return false;
  const normalized = cleanPath.toLowerCase();
  if (normalized === allowedPath) return true;
  if (
    (allowedPath === '/menu' && normalized === '/house-menu') ||
    (allowedPath === '/house-menu' && normalized === '/menu')
  ) {
    return true;
  }
  return false;
}

function CoffeeOClockApp() {
  const { data, refreshRemoteCms } = useCms();
  const { theme, navbarLogo, maintenance, popup, footer } = data.settings;
  const resolvedBgImage = useResolvedMediaUrl(theme.backgroundImageUrl);
  const resolvedLogoSrc = useResolvedMediaUrl(navbarLogo.imageUrl);
  const [currentPath, setCurrentPath] = useState<string>(() => readRouteFromLocation());

  useEffect(() => {
    if (currentPath !== '/admin') {
      void refreshRemoteCms(false);
    }
  }, [currentPath, refreshRemoteCms]);

  useEffect(() => {
    const syncRoute = () => {
      setCurrentPath(readRouteFromLocation());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigateTo = (targetPath: string) => {
    const normalized = normalizeCleanRoute(targetPath);
    setCurrentPath(normalized);

    const currentFull = normalizeCleanRoute(
      `${window.location.pathname || '/'}${window.location.search || ''}`
    );
    if (currentFull !== normalized || window.location.hash) {
      try {
        window.history.pushState(null, '', normalized);
      } catch {
        // ignore history errors
      }
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Dedicated standalone Admin Panel page (/admin) — always accessible even in Maintenance Mode
  if (currentPath === '/admin') {
    return (
      <AdminPage
        onExitAdmin={(targetSlug) => {
          navigateTo(targetSlug || '/');
        }}
      />
    );
  }

  // Route matching: Home -> Individual Event Page (/events-workshops/:slug) -> CMS Subpage -> 404
  const [cleanPath, queryString = ''] = currentPath.split('?');
  const scrollToRegister = new URLSearchParams(queryString).get('register') === '1';

  const eventPrefix = '/events-workshops/';
  const matchedEvent = cleanPath.startsWith(eventPrefix)
    ? data.events.find(
        (ev) => ev.slug === cleanPath.slice(eventPrefix.length) && ev.published
      ) || null
    : null;

  const fallbackProductsPage =
    cleanPath === '/products'
      ? DEFAULT_CMS_DATA.pages.find((p) => p.slug === '/products') || null
      : null;

  const menuAliasPage =
    cleanPath === '/menu'
      ? data.pages.find((p) => p.slug === '/house-menu' && p.published) ||
        DEFAULT_CMS_DATA.pages.find((p) => p.slug === '/house-menu') ||
        null
      : null;

  const matchedPage =
    cleanPath === '/' || matchedEvent
      ? null
      : data.pages.find((p) => p.slug === cleanPath && p.published) ||
        menuAliasPage ||
        fallbackProductsPage;

  const patternClass =
    theme.backgroundPattern === 'dots'
      ? 'cms-bg-dots'
      : theme.backgroundPattern === 'grid'
      ? 'cms-bg-grid'
      : theme.backgroundPattern === 'paper-grain'
      ? 'cms-bg-paper'
      : '';

  const maintenanceEnabled = Boolean(maintenance?.enabled);
  const allowedMaintenancePath = maintenanceEnabled
    ? resolveMaintenanceAllowedPath(popup?.ctaTarget)
    : null;
  const isOnAllowedMaintenancePage =
    maintenanceEnabled &&
    isPathAllowedInMaintenance(cleanPath, allowedMaintenancePath) &&
    Boolean(matchedEvent || matchedPage);

  const guardedNavigate = (targetPath: string) => {
    if (!maintenanceEnabled) {
      navigateTo(targetPath);
      return;
    }
    const normalized = normalizeCleanRoute(targetPath);
    const [targetClean] = normalized.split('?');
    if (
      targetClean === '/admin' ||
      targetClean === '/' ||
      isPathAllowedInMaintenance(targetClean, allowedMaintenancePath)
    ) {
      navigateTo(normalized);
      return;
    }
    // Any locked route redirects back to the Maintenance Mode pop-up gate
    navigateTo('/');
  };

  const showLogoImg = navbarLogo.mode !== 'text' && Boolean(resolvedLogoSrc);
  const showBrandText = navbarLogo.mode !== 'image' || !resolvedLogoSrc;
  const year = new Date().getFullYear();
  const copyrightLine = (
    footer?.copyrightText || `© ${year} ${data.settings.brandName}. All rights reserved.`
  ).replace(/\{year\}/g, String(year));

  return (
    <div
      className={`min-h-screen flex flex-col relative ${patternClass}`}
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
      }}
    >
      {/* Optional Site Background Image & Tint Overlay */}
      {resolvedBgImage && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0 bg-cover bg-center"
          style={{ backgroundImage: `url("${resolvedBgImage}")` }}
        >
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: theme.backgroundColor,
              opacity: theme.backgroundOverlayOpacity,
            }}
          />
        </div>
      )}

      <div className="relative z-10 min-h-screen flex flex-col">
        <CustomCursor cursor={data.settings.cursor} active={true} />

        {maintenanceEnabled ? (
          isOnAllowedMaintenancePage ? (
            <>
              {/* Minimal Maintenance Header: only brand mark + return to Pop-Up Notice (no locked links) */}
              <header className="sticky top-0 left-0 right-0 z-40 px-3 sm:px-4 lg:px-5 pt-3 sm:pt-4 pointer-events-none">
                <div
                  className="max-w-[1360px] mx-auto px-5 lg:px-7 h-16 flex items-center justify-between gap-6 border border-black/10 backdrop-blur-md pointer-events-auto shadow-[0_4px_18px_-14px_rgba(19,21,9,0.12)]"
                  style={{
                    borderRadius: `${Math.max(8, Math.min(20, theme.cardRadiusPx - 6))}px`,
                    backgroundColor: `color-mix(in srgb, ${theme.backgroundColor} 92%, transparent)`,
                    color: theme.textColor,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => navigateTo('/')}
                    className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer text-left"
                  >
                    {showLogoImg && (
                      <img
                        src={resolvedLogoSrc}
                        alt={navbarLogo.altText || data.settings.brandName}
                        style={{ height: `${Math.min(48, Math.max(22, navbarLogo.heightPx))}px` }}
                        className="w-auto object-contain"
                      />
                    )}
                    {showBrandText && (
                      <span className="font-editorial text-xl lg:text-[22px] font-semibold tracking-tight">
                        {data.settings.brandName}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('/')}
                    className="px-4 py-2 text-xs font-semibold rounded-full border border-black/15 hover:bg-black/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    style={{ color: theme.textColor }}
                  >
                    View Notice
                  </button>
                </div>
              </header>

              <main className="flex-1">
                {matchedEvent ? (
                  <EventDetailView
                    event={matchedEvent}
                    onNavigate={guardedNavigate}
                    scrollToRegister={scrollToRegister}
                  />
                ) : matchedPage ? (
                  <SubPageView page={matchedPage} onNavigate={guardedNavigate} />
                ) : null}
              </main>

              <footer className="border-t border-black/10 py-6 px-6">
                <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs" style={{ color: theme.mutedTextColor }}>
                  <span>{copyrightLine}</span>
                  {footer?.showAdminLink !== false && (
                    <button
                      type="button"
                      onClick={() => navigateTo('/admin')}
                      className="hover:underline cursor-pointer"
                    >
                      Admin
                    </button>
                  )}
                </div>
              </footer>
            </>
          ) : (
            /* Maintenance Mode Gate: Only the Website Pop-Up (and its Button Link Target) are active */
            <div className="min-h-screen flex flex-col justify-between px-6 py-8 sm:px-10 sm:py-10">
              <header className="max-w-3xl mx-auto w-full flex items-center justify-center">
                <div className="flex items-center gap-2.5">
                  {showLogoImg && (
                    <img
                      src={resolvedLogoSrc}
                      alt={navbarLogo.altText || data.settings.brandName}
                      style={{ height: `${Math.min(48, Math.max(24, navbarLogo.heightPx))}px` }}
                      className="w-auto object-contain"
                    />
                  )}
                  {showBrandText && (
                    <span className="font-editorial text-2xl font-semibold tracking-tight">
                      {data.settings.brandName}
                    </span>
                  )}
                </div>
              </header>

              <main className="flex-1 flex flex-col items-center justify-center text-center max-w-xl mx-auto py-12">
                {maintenance?.eyebrow?.trim() && (
                  <p
                    className="text-xs font-medium tracking-[0.14em] mb-3"
                    style={{ color: theme.accentColor }}
                  >
                    {maintenance.eyebrow}
                  </p>
                )}
                <h1 className="font-editorial text-3xl sm:text-4xl font-medium leading-[1.15] text-balance">
                  {maintenance?.headline?.trim() || 'We are currently updating our website.'}
                </h1>
                {maintenance?.message?.trim() && (
                  <p
                    className="mt-4 text-sm sm:text-base leading-relaxed max-w-md"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {maintenance.message}
                  </p>
                )}
              </main>

              <footer className="max-w-3xl mx-auto w-full flex flex-wrap items-center justify-between gap-3 text-xs pt-6 border-t border-black/10" style={{ color: theme.mutedTextColor }}>
                <span>{copyrightLine}</span>
                {footer?.showAdminLink !== false && (
                  <button
                    type="button"
                    onClick={() => navigateTo('/admin')}
                    className="hover:underline cursor-pointer"
                  >
                    Admin
                  </button>
                )}
              </footer>

              <SitePopupOverlay
                currentPath={cleanPath}
                onNavigate={guardedNavigate}
                maintenanceMode={true}
              />
            </div>
          )
        ) : (
          <>
            <StorefrontHeader currentPath={cleanPath} onNavigate={navigateTo} />

            <main className="flex-1">
              {cleanPath === '/' ? (
                <HomePage onNavigate={navigateTo} />
              ) : matchedEvent ? (
                <EventDetailView
                  event={matchedEvent}
                  onNavigate={navigateTo}
                  scrollToRegister={scrollToRegister}
                />
              ) : matchedPage ? (
                <SubPageView page={matchedPage} onNavigate={navigateTo} />
              ) : (
                <section className="py-32 px-6 text-center max-w-xl mx-auto">
                  <p
                    className="text-xs font-medium tracking-[0.16em] mb-3"
                    style={{ color: theme.accentColor }}
                  >
                    404
                  </p>
                  <h1 className="font-editorial text-4xl font-medium">Page not found</h1>
                  <p className="text-sm mt-3" style={{ color: theme.mutedTextColor }}>
                    The page <span className="font-mono">{currentPath}</span> does not exist or is
                    currently unpublished.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo('/')}
                    className="mt-8 px-6 py-3 text-xs font-semibold rounded-full text-white hover:opacity-90 transition-opacity cursor-pointer"
                    style={{ backgroundColor: theme.accentColor }}
                  >
                    Return Home
                  </button>
                </section>
              )}
            </main>

            <StorefrontFooter onNavigate={navigateTo} onOpenAdmin={() => navigateTo('/admin')} />
            <SitePopupOverlay currentPath={cleanPath} onNavigate={navigateTo} />
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <CmsProvider>
      <CoffeeOClockApp />
    </CmsProvider>
  );
}
