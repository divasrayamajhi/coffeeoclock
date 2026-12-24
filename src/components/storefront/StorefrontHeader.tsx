import { useEffect, useState } from 'react';
import { Menu, MessageCircle, X } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { buildWhatsAppHref } from '../../utils/mediaUtils';
import { useResolvedMediaUrl } from '../../utils/mediaStore';

interface StorefrontHeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function StorefrontHeader({ currentPath, onNavigate }: StorefrontHeaderProps) {
  const { data } = useCms();
  const { settings } = data;
  const { navbarLogo, whatsapp, theme } = settings;

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isHome = currentPath === '/' || currentPath === '';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const visibleNav = [...data.navigation]
    .filter((item) => item.visible)
    .sort((a, b) => a.order - b.order);

  const handleNavClick = (target: string, openInNewTab?: boolean) => {
    setMobileMenuOpen(false);
    if (target.startsWith('http://') || target.startsWith('https://')) {
      if (openInNewTab) {
        const a = document.createElement('a');
        a.href = target;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      } else {
        window.location.href = target;
      }
      return;
    }
    onNavigate(target);
  };

  const activeLogoSrc = useResolvedMediaUrl(navbarLogo.imageUrl);
  const showLogoImg = navbarLogo.mode !== 'text' && Boolean(activeLogoSrc);
  const showBrandText = navbarLogo.mode !== 'image' || !activeLogoSrc;
  const waHref = buildWhatsAppHref(whatsapp);

  return (
    <header className="sticky top-0 left-0 right-0 z-40 px-3 sm:px-4 lg:px-5 pt-3 sm:pt-4 pointer-events-none">
      <div
        className={`max-w-[1360px] mx-auto px-5 lg:px-7 h-16 flex items-center justify-between gap-6 transition-all duration-300 pointer-events-auto border backdrop-blur-md border-black/10 ${
          scrolled ? 'shadow-[0_8px_28px_-16px_rgba(19,21,9,0.22)]' : 'shadow-[0_4px_18px_-14px_rgba(19,21,9,0.12)]'
        }`}
        style={{
          borderRadius: `${Math.max(8, Math.min(20, theme.cardRadiusPx - 6))}px`,
          backgroundColor: `color-mix(in srgb, ${theme.backgroundColor} 92%, transparent)`,
          color: theme.textColor,
        }}
      >
        {/* Zone 1: Customizable Brand Logo / Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('/')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer text-left"
        >
          {showLogoImg && (
            <img
              src={activeLogoSrc}
              alt={navbarLogo.altText || settings.brandName}
              style={{ height: `${Math.min(48, Math.max(22, navbarLogo.heightPx))}px` }}
              className="w-auto object-contain"
            />
          )}
          {showBrandText && (
            <span className="font-editorial text-xl lg:text-[22px] font-semibold tracking-tight">
              {settings.brandName}
            </span>
          )}
        </button>

        {/* Zone 2: Customizable Single-line Navigation Menu */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 xl:gap-7 text-[13px] font-medium"
        >
          {visibleNav.map((item) => {
            const isActive =
              currentPath === item.target ||
              (item.target !== '/' && currentPath.startsWith(`${item.target}/`));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.target, item.openInNewTab)}
                className="py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-[1.5px]"
                style={{
                  borderColor: isActive ? theme.accentColor : 'transparent',
                  color: isActive ? theme.accentColor : theme.mutedTextColor,
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Customizable WhatsApp Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {whatsapp.enabled && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: theme.accentColor,
                color: '#FFFFFF',
              }}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{whatsapp.label || 'WhatsApp'}</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="lg:hidden p-1.5 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden max-w-[1360px] mx-auto mt-2 border border-black/10 shadow-lg px-6 py-4 flex flex-col gap-1 pointer-events-auto"
          style={{
            borderRadius: `${Math.max(8, Math.min(20, theme.cardRadiusPx - 6))}px`,
            backgroundColor: theme.backgroundColor,
            color: theme.textColor,
          }}
        >
          <button
            type="button"
            onClick={() => handleNavClick('/')}
            className="text-left py-2.5 text-sm border-b border-black/8 cursor-pointer"
            style={{
              color: isHome ? theme.accentColor : theme.textColor,
              fontWeight: isHome ? 600 : 400,
            }}
          >
            Home
          </button>
          {visibleNav.map((item) => {
            const isActive =
              currentPath === item.target ||
              (item.target !== '/' && currentPath.startsWith(`${item.target}/`));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.target, item.openInNewTab)}
                className="text-left py-2.5 text-sm border-b border-black/8 last:border-b-0 cursor-pointer"
                style={{
                  color: isActive ? theme.accentColor : theme.textColor,
                  fontWeight: isActive ? 600 : 400,
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
