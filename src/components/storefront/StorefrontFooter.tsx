import { ShieldCheck } from 'lucide-react';
import { useCms } from '../../context/CmsContext';

interface StorefrontFooterProps {
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

export function StorefrontFooter({ onNavigate, onOpenAdmin }: StorefrontFooterProps) {
  const { data } = useCms();
  const { settings, navigation, pages } = data;
  const { theme } = settings;

  const visibleNav = [...navigation]
    .filter((n) => n.visible)
    .sort((a, b) => a.order - b.order);

  const houseMenuPage = pages.find((p) => p.slug === '/house-menu' && p.published);
  const houseMenuInMainNav = visibleNav.some((n) => n.target === '/house-menu');

  return (
    <footer className="px-3 sm:px-4 lg:px-5 pt-4 pb-5">
      <div
        className="max-w-[1360px] mx-auto text-[#D7D7CE] px-6 sm:px-10 lg:px-14 py-14 lg:py-16"
        style={{
          backgroundColor: theme.darkBandColor,
          borderRadius: `${theme.cardRadiusPx}px`,
        }}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-12 border-b border-white/10">
          <div className="md:col-span-5">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-editorial text-2xl sm:text-3xl font-semibold text-white cursor-pointer text-left"
            >
              {settings.brandName}
            </button>
            <p className="text-xs tracking-wide text-[#9EA095] mt-2">{settings.tagline}</p>
            <p className="text-sm text-[#B2B4AA] leading-relaxed mt-5 max-w-sm">
              {settings.footerNote}
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <div className="text-xs font-medium tracking-[0.14em] text-[#B7D8C9] mb-4">
              Explore
            </div>
            <ul className="space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="text-[#B2B4AA] hover:text-white transition-colors cursor-pointer"
                >
                  Home
                </button>
              </li>
              {visibleNav.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.target)}
                    className="text-[#B2B4AA] hover:text-white transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
              {houseMenuPage && !houseMenuInMainNav && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('/house-menu')}
                    className="text-[#E6EEE5] font-medium hover:text-white transition-colors cursor-pointer"
                  >
                    {houseMenuPage.title}
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <div className="text-xs font-medium tracking-[0.14em] text-[#B7D8C9] mb-4">
              Visit Bharatpur
            </div>
            <p className="text-[#B2B4AA]">{settings.address}</p>
            <p className="font-mono text-xs tabular-nums text-[#B2B4AA]">
              {settings.phones.join(' · ')}
            </p>
            <p>
              <a
                href={`mailto:${settings.primaryEmail}`}
                className="text-[#B2B4AA] hover:text-white transition-colors"
              >
                {settings.primaryEmail}
              </a>
            </p>
            <p className="text-xs text-[#8E9187] pt-1">{settings.openingHours}</p>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#8E9187]">
          <p>
            © {new Date().getFullYear()} {settings.brandName} Nepal. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            {houseMenuPage && (
              <button
                type="button"
                onClick={() => onNavigate('/house-menu')}
                className="text-[#E6EEE5] hover:text-white transition-colors cursor-pointer"
              >
                House Menu
              </button>
            )}
            {settings.social.instagram && (
              <a
                href={settings.social.instagram}
                target="_blank"
                rel="noreferrer"
                className="hover:text-white transition-colors"
              >
                Instagram
              </a>
            )}
            {settings.social.facebook && (
              <a
                href={settings.social.facebook}
                target="_blank"
                rel="noreferrer"
                className="hover:text-white transition-colors"
              >
                Facebook
              </a>
            )}
            {settings.social.youtube && (
              <a
                href={settings.social.youtube}
                target="_blank"
                rel="noreferrer"
                className="hover:text-white transition-colors"
              >
                YouTube
              </a>
            )}
            <a
              href="/admin"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenAdmin();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/20 text-[#E6EEE5] hover:bg-white hover:text-[#131509] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Panel</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
