import { Lock } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { FooterLinkItem } from '../../types/cms';
import { sanitizeNavigationHref } from '../../utils/mediaUtils';

interface StorefrontFooterProps {
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

export function StorefrontFooter({ onNavigate, onOpenAdmin }: StorefrontFooterProps) {
  const { data } = useCms();
  const { settings, navigation } = data;
  const { theme, footer } = settings;

  const exploreItems: FooterLinkItem[] = footer.useMainNavInExplore
    ? [...navigation]
        .filter((item) => item.visible)
        .sort((a, b) => a.order - b.order)
        .map((item) => ({
          id: item.id,
          label: item.label,
          target: item.target,
          openInNewTab: item.openInNewTab,
        }))
    : footer.exploreLinks || [];

  const secondaryItems: FooterLinkItem[] = footer.secondaryLinks || [];
  const bottomItems: FooterLinkItem[] = footer.bottomLinks || [];

  const handleLinkClick = (item: FooterLinkItem) => {
    const safeHref = sanitizeNavigationHref(item.target);
    if (!safeHref) return;
    if (safeHref.startsWith('/')) {
      onNavigate(safeHref);
    } else if (item.openInNewTab) {
      const a = document.createElement('a');
      a.href = safeHref;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } else {
      window.location.assign(safeHref);
    }
  };

  const renderFooterLink = (item: FooterLinkItem, className: string) => {
    const safeHref = sanitizeNavigationHref(item.target);
    if (!safeHref) return null;
    if (!safeHref.startsWith('/')) {
      return (
        <a
          key={item.id}
          href={safeHref}
          target={item.openInNewTab ? '_blank' : undefined}
          rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
          className={className}
        >
          {item.label}
        </a>
      );
    }
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleLinkClick(item)}
        className={className}
      >
        {item.label}
      </button>
    );
  };

  const socialItems = [
    { label: 'Instagram', url: settings.social.instagram },
    { label: 'Facebook', url: settings.social.facebook },
    { label: 'YouTube', url: settings.social.youtube },
    { label: 'TikTok', url: settings.social.tiktok },
  ].filter((s) => Boolean(sanitizeNavigationHref(s.url)));

  const year = String(new Date().getFullYear());
  const copyrightLine = (
    footer.copyrightText || `© {year} ${settings.brandName}. All rights reserved.`
  ).replace(/\{year\}/g, year);

  const hasSecondary = secondaryItems.length > 0;
  const brandDescription = footer.brandDescription?.trim() || settings.footerNote;

  return (
    <footer className="px-3 sm:px-4 lg:px-5 pt-4 pb-6">
      <div
        className="max-w-[1360px] mx-auto text-[#F2F2ED] px-6 sm:px-10 lg:px-14 pt-14 lg:pt-20 pb-10"
        style={{
          backgroundColor: theme.darkBandColor,
          borderRadius: `${theme.cardRadiusPx}px`,
        }}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12 pb-12 border-b border-white/12">
          {/* Brand Column */}
          <div className={hasSecondary ? 'md:col-span-4' : 'md:col-span-5'}>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight text-white hover:opacity-85 transition-opacity cursor-pointer text-left"
            >
              {settings.brandName}
            </button>
            {brandDescription && (
              <p className="mt-4 text-sm leading-relaxed text-white/70 max-w-md">
                {brandDescription}
              </p>
            )}
            {footer.showSocialLinks && socialItems.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/70">
                {socialItems.map((s) => (
                  <a
                    key={s.label}
                    href={sanitizeNavigationHref(s.url) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Explore Links Column */}
          {exploreItems.length > 0 && (
            <div className={hasSecondary ? 'md:col-span-2' : 'md:col-span-3'}>
              <h3 className="text-xs font-medium tracking-[0.14em] uppercase text-white/50 mb-4">
                {footer.exploreHeading || 'Explore'}
              </h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                {exploreItems.map((item) => (
                  <li key={item.id}>
                    {renderFooterLink(
                      item,
                      'hover:text-white transition-colors cursor-pointer text-left'
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Secondary Editable Links Column */}
          {hasSecondary && (
            <div className="md:col-span-3">
              <h3 className="text-xs font-medium tracking-[0.14em] uppercase text-white/50 mb-4">
                {footer.secondaryHeading || 'Quick Links'}
              </h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                {secondaryItems.map((item) => (
                  <li key={item.id}>
                    {renderFooterLink(
                      item,
                      'hover:text-white transition-colors cursor-pointer text-left'
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Contact Column */}
          {footer.showContactInfo && (
            <div className={hasSecondary ? 'md:col-span-3' : 'md:col-span-4'}>
              <h3 className="text-xs font-medium tracking-[0.14em] uppercase text-white/50 mb-4">
                {footer.contactHeading || 'Visit Bharatpur'}
              </h3>
              <div className="space-y-2.5 text-sm text-white/75 leading-relaxed">
                {settings.address && <p>{settings.address}</p>}
                {settings.openingHours && <p>{settings.openingHours}</p>}
                {settings.phones.length > 0 && (
                  <div className="pt-1 space-y-1">
                    {settings.phones.map((phone) => (
                      <div key={phone}>
                        <a
                          href={`tel:${phone.replace(/\s+/g, '')}`}
                          className="font-mono text-xs text-white/85 hover:text-white transition-colors"
                        >
                          {phone}
                        </a>
                      </div>
                    ))}
                  </div>
                )}
                {settings.primaryEmail && (
                  <div className="pt-1">
                    <a
                      href={`mailto:${settings.primaryEmail}`}
                      className="text-xs text-white/85 hover:text-white transition-colors"
                    >
                      {settings.primaryEmail}
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Copyright & Utility Links Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/55">
          <p>{copyrightLine}</p>

          <div className="flex flex-wrap items-center gap-5">
            {bottomItems.map((item) =>
              renderFooterLink(
                item,
                'text-white/75 hover:text-white transition-colors cursor-pointer'
              )
            )}
            {footer.showAdminLink && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-white/60 hover:text-white transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>Admin Panel</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
