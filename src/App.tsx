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

function readRouteFromLocation(): string {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  if (pathname === '/admin') return '/admin';

  const hash = window.location.hash.replace(/^#/, '');
  if (hash) {
    const cleanHash = hash.startsWith('/') ? hash : `/${hash}`;
    return cleanHash.replace(/\/+$/, '') || '/';
  }

  return pathname;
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
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const navigateTo = (targetPath: string) => {
    const raw =
      !targetPath || targetPath === '/'
        ? '/'
        : targetPath.startsWith('/')
        ? targetPath
        : `/${targetPath}`;
    const normalized = raw.length > 1 ? raw.replace(/\/+$/, '') : raw;

    setCurrentPath(normalized);

    if (normalized === '/admin') {
      window.history.pushState(null, '', '/admin');
    } else {
      const nextUrl = normalized === '/' ? '/' : `/#${normalized}`;
      if (window.location.pathname !== '/') {
        window.history.pushState(null, '', nextUrl);
      } else {
        window.location.hash = normalized === '/' ? '' : normalized;
      }
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Dedicated standalone Admin Panel page (/admin or #/admin)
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

  const matchedPage =
    cleanPath === '/' || matchedEvent
      ? null
      : data.pages.find((p) => p.slug === cleanPath && p.published) || fallbackProductsPage;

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
