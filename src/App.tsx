import { useEffect, useState } from 'react';
import { CmsProvider, useCms } from './context/CmsContext';
import { CustomCursor } from './components/CustomCursor';
import { StorefrontHeader } from './components/storefront/StorefrontHeader';
import { HomePage } from './components/storefront/HomePage';
import { SubPageView } from './components/storefront/SubPageView';
import { EventDetailView } from './components/storefront/EventDetailView';
import { StorefrontFooter } from './components/storefront/StorefrontFooter';
import { AdminLoginModal } from './components/admin/AdminLoginModal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { useResolvedMediaUrl } from './utils/mediaStore';

function readRouteFromHash(): string {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash || hash === '/') return '/';
  return hash.startsWith('/') ? hash : `/${hash}`;
}

function CoffeeOClockApp() {
  const { data, isAdminAuthed } = useCms();
  const { theme } = data.settings;
  const resolvedBgImage = useResolvedMediaUrl(theme.backgroundImageUrl);
  const [mode, setMode] = useState<'storefront' | 'admin'>('storefront');
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [currentPath, setCurrentPath] = useState<string>(() => readRouteFromHash());

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPath(readRouteFromHash());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (targetPath: string) => {
    const normalized =
      !targetPath || targetPath === '/'
        ? '/'
        : targetPath.startsWith('/')
        ? targetPath
        : `/${targetPath}`;
    setCurrentPath(normalized);
    window.location.hash = normalized === '/' ? '' : normalized;
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenAdmin = () => {
    if (isAdminAuthed) {
      setMode('admin');
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      setShowLoginModal(true);
    }
  };

  if (mode === 'admin' && isAdminAuthed) {
    return (
      <AdminDashboard
        onExitAdmin={(targetSlug) => {
          setMode('storefront');
          if (targetSlug) {
            navigateTo(targetSlug);
          } else {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
        }}
      />
    );
  }

  // Route matching: Home -> Individual Event Page (/events-workshops/:slug) -> CMS Subpage -> 404
  const eventPrefix = '/events-workshops/';
  const matchedEvent = currentPath.startsWith(eventPrefix)
    ? data.events.find(
        (ev) => ev.slug === currentPath.slice(eventPrefix.length) && ev.published
      ) || null
    : null;

  const matchedPage =
    currentPath === '/' || matchedEvent
      ? null
      : data.pages.find((p) => p.slug === currentPath && p.published) || null;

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
        <CustomCursor
          cursor={data.settings.cursor}
          active={mode === 'storefront' && !showLoginModal}
        />

        <StorefrontHeader currentPath={currentPath} onNavigate={navigateTo} />

        <main className="flex-1">
          {currentPath === '/' ? (
            <HomePage onNavigate={navigateTo} />
          ) : matchedEvent ? (
            <EventDetailView event={matchedEvent} onNavigate={navigateTo} />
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

        <StorefrontFooter onNavigate={navigateTo} onOpenAdmin={handleOpenAdmin} />
      </div>

      {showLoginModal && (
        <AdminLoginModal
          onClose={() => setShowLoginModal(false)}
          onSuccess={() => {
            setShowLoginModal(false);
            setMode('admin');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
        />
      )}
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
