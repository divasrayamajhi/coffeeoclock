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

function CoffeeOClockApp() {
  const { data, refreshRemoteCms } = useCms();
  const { theme } = data.settings;
  const resolvedBgImage = useResolvedMediaUrl(theme.backgroundImageUrl);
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

  // Dedicated standalone Admin Panel page (/admin)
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
