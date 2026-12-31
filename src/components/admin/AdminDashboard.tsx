import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CloudUpload,
  Coffee,
  ExternalLink,
  FileText,
  Film,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu as MenuIcon,
  MousePointer2,
  Palette,
  PanelBottom,
  Settings,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { HomeCmsManager } from './HomeCmsManager';
import { PagesManager } from './PagesManager';
import { EventsWorkshopsManager } from './EventsWorkshopsManager';
import { ThemeAndBrandingManager } from './ThemeAndBrandingManager';
import { CursorStudioManager, NavigationMenuManager } from './MenuAndCursorManager';
import { CatalogManager } from './CatalogManager';
import { ProductsManager } from './ProductsManager';
import { FooterManager, PopupManager } from './PopupAndFooterManager';
import { MediaLibraryManager } from './MediaAndSlideshowManager';
import { FormsManager } from './FormsManager';
import { SiteSettingsManager } from './SiteSettingsManager';

type AdminTab =
  | 'overview'
  | 'home'
  | 'pages'
  | 'events'
  | 'products'
  | 'catalog'
  | 'popup'
  | 'footer'
  | 'theme'
  | 'navigation'
  | 'cursor'
  | 'media'
  | 'forms'
  | 'settings';

interface AdminDashboardProps {
  onExitAdmin: (targetSlug?: string) => void;
}

export function AdminDashboard({ onExitAdmin }: AdminDashboardProps) {
  const {
    data,
    adminId,
    authStatus,
    syncStatus,
    hasPendingSave,
    localOnlyMediaCount,
    saveNow,
    syncLocalMediaToCloud,
    logoutAdmin,
    storageWarning,
    clearStorageWarning,
  } = useCms();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [migratingMedia, setMigratingMedia] = useState(false);
  const [migrationNote, setMigrationNote] = useState<string | null>(null);

  const unreadSubmissions = data.submissions.filter((s) => s.status === 'new').length;
  const kvMissing =
    authStatus?.runtime === 'cloudflare-pages' && authStatus.kvBound === false;

  const handleExitAdmin = async (targetSlug?: string) => {
    if (hasPendingSave || syncStatus === 'saving' || syncStatus === 'error') {
      await saveNow();
    }
    onExitAdmin(targetSlug);
  };

  const handleMigrateLocalMedia = async () => {
    setMigratingMedia(true);
    setMigrationNote(null);
    const res = await syncLocalMediaToCloud();
    setMigratingMedia(false);
    if (res.migrated > 0 && res.failed === 0) {
      setMigrationNote(`Synced ${res.migrated} media file(s) to cloud storage.`);
    } else if (res.migrated > 0 && res.failed > 0) {
      setMigrationNote(
        `Synced ${res.migrated} file(s); ${res.failed} failed (${res.lastError || 'max 25 MB per file'}).`
      );
    } else {
      setMigrationNote(
        res.lastError ||
          'Could not upload local files to cloud. Re-upload the file (max 25 MB) after deploying.'
      );
    }
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; meta?: string }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    {
      id: 'home',
      label: 'Homepage & Hero',
      icon: <Home className="w-3.5 h-3.5" />,
      meta: data.homeHero.mode,
    },
    {
      id: 'pages',
      label: 'Pages & Layouts',
      icon: <FileText className="w-3.5 h-3.5" />,
      meta: String(data.pages.length),
    },
    {
      id: 'catalog',
      label: 'House Menu & Categories',
      icon: <Coffee className="w-3.5 h-3.5" />,
      meta: String(data.catalog.length),
    },
    {
      id: 'products',
      label: 'Products (WhatsApp)',
      icon: <ShoppingBag className="w-3.5 h-3.5" />,
      meta: String((data.products || []).length),
    },
    {
      id: 'events',
      label: 'Events & Workshops',
      icon: <Calendar className="w-3.5 h-3.5" />,
      meta: String(data.events.length),
    },
    {
      id: 'popup',
      label: 'Website Pop-Up',
      icon: <Megaphone className="w-3.5 h-3.5" />,
      meta: data.settings.maintenance?.enabled
        ? 'Maint.'
        : data.settings.popup?.enabled
        ? 'On'
        : 'Off',
    },
    {
      id: 'footer',
      label: 'Editable Footer',
      icon: <PanelBottom className="w-3.5 h-3.5" />,
    },
    {
      id: 'theme',
      label: 'Theme, Logo & WhatsApp',
      icon: <Palette className="w-3.5 h-3.5" />,
    },
    {
      id: 'navigation',
      label: 'Navigation Menu',
      icon: <MenuIcon className="w-3.5 h-3.5" />,
      meta: String(data.navigation.filter((n) => n.visible).length),
    },
    {
      id: 'cursor',
      label: 'Custom Cursor',
      icon: <MousePointer2 className="w-3.5 h-3.5" />,
      meta: data.settings.cursor.enabled ? 'On' : 'Off',
    },
    {
      id: 'media',
      label: 'Photos & Videos',
      icon: <Film className="w-3.5 h-3.5" />,
      meta: String(data.media.length),
    },
    {
      id: 'forms',
      label: 'Forms & Inbox',
      icon: <Mail className="w-3.5 h-3.5" />,
      meta: unreadSubmissions > 0 ? `${unreadSubmissions} new` : String(data.forms.length),
    },
    { id: 'settings', label: 'Site Settings', icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#171412] flex flex-col lg:block">
      {/* Fixed Sidebar (desktop) / Compact Top Bar (mobile) */}
      <aside className="w-full lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:h-screen lg:z-40 bg-[#12100E] text-[#ECE7DF] shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 lg:overflow-hidden">
        <div className="px-5 h-13 flex items-center justify-between border-b border-white/10 shrink-0">
          <span className="font-editorial text-lg font-semibold text-white truncate">
            {data.settings.brandName}
          </span>
          <span className="text-[11px] text-[#A89F95] font-mono">CMS</span>
        </div>

        <nav
          aria-label="CMS Navigation"
          className="p-2 flex lg:flex-col gap-0.5 overflow-x-auto lg:overflow-x-visible lg:overflow-y-hidden flex-1"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white/12 text-white'
                    : 'text-[#B5AAA0] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.meta && (
                  <span className="font-mono text-[10px] capitalize tabular-nums opacity-75">
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-0.5 p-2 border-t border-white/10 shrink-0">
          {adminId && (
            <div className="px-3 py-1 text-[11px] text-[#A89F95] truncate">
              Signed in as <span className="text-white font-mono">{adminId}</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleExitAdmin()}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#B7D8C9] hover:bg-white/5 rounded-md cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Live Website</span>
          </button>
          <button
            type="button"
            onClick={() => {
              logoutAdmin();
              onExitAdmin('/');
            }}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#A89F95] hover:text-white hover:bg-white/5 rounded-md cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Workspace */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 min-h-screen">
        <header className="h-16 bg-white border-b border-[#E6E2DA] px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-xs text-[#6B635B] min-w-0">
            <span className="hidden sm:inline">Admin CMS</span>
            <span className="hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="font-semibold text-[#171412] truncate">{activeNav.label}</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full ${
                kvMissing || syncStatus === 'error'
                  ? 'text-[#B91C1C] bg-[#FEF2F2]'
                  : hasPendingSave || syncStatus === 'saving'
                  ? 'text-[#78350F] bg-[#FEF3C7]'
                  : 'text-[#07503F] bg-[#E6EEE5]'
              }`}
            >
              {kvMissing || syncStatus === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="whitespace-nowrap">
                {kvMissing
                  ? 'KV Not Bound'
                  : hasPendingSave || syncStatus === 'saving'
                  ? 'Saving...'
                  : syncStatus === 'error'
                  ? 'Sync Failed'
                  : authStatus?.runtime === 'cloudflare-pages'
                  ? 'Cloud Synced'
                  : 'Server Synced'}
                {!kvMissing &&
                  !hasPendingSave &&
                  syncStatus !== 'saving' &&
                  syncStatus !== 'error' && (
                    <span className="hidden md:inline">
                      {' '}
                      ·{' '}
                      {new Date(data.updatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
              </span>
            </span>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md whitespace-nowrap"
            >
              <span>Preview Tab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => void handleExitAdmin()}
              className="px-3 sm:px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md whitespace-nowrap cursor-pointer"
            >
              View Live Site
            </button>
          </div>
        </header>

        {data.settings.maintenance?.enabled && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-3 bg-[#FFFBEB] border border-[#D97706]/45 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#78350F]">
            <div className="flex items-start sm:items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-[#B45309]" />
              <span>
                <strong>Maintenance Mode is active.</strong> Only the Website Pop-Up
                {data.settings.popup?.ctaTarget?.trim() &&
                data.settings.popup.ctaTarget.trim() !== '/' ? (
                  <>
                    {' '}
                    and{' '}
                    <code className="font-mono font-semibold text-[#171412]">
                      {data.settings.popup.ctaTarget.trim()}
                    </code>
                  </>
                ) : (
                  ''
                )}{' '}
                are accessible to visitors.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('popup')}
              className="px-3 py-1.5 text-[11px] font-semibold bg-[#B45309] text-white rounded hover:opacity-90 whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              Manage Maintenance Mode
            </button>
          </div>
        )}

        {kvMissing && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-3 bg-[#FEF2F2] border border-[#DC2626]/30 rounded-md flex items-center gap-2.5 text-xs text-[#991B1B]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Cloudflare KV (<strong>CMS_KV</strong>) is not bound to this deployment. Edits saved
              here will only appear in this browser until <code>CMS_KV</code> is bound in Cloudflare
              Pages Settings → Bindings.
            </span>
          </div>
        )}

        {localOnlyMediaCount > 0 && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-3 bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#78350F]">
            <div className="flex items-start sm:items-center gap-2">
              <CloudUpload className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>{localOnlyMediaCount}</strong> uploaded media file
                {localOnlyMediaCount > 1 ? 's are' : ' is'} stored only in this browser and will not
                show on mobile devices.
                {migrationNote ? ` ${migrationNote}` : ''}
              </span>
            </div>
            <button
              type="button"
              disabled={migratingMedia}
              onClick={() => void handleMigrateLocalMedia()}
              className="px-3 py-1.5 text-[11px] font-semibold bg-[#78350F] text-white rounded hover:opacity-90 disabled:opacity-60 whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              {migratingMedia ? 'Syncing to Cloud...' : 'Sync Media to Cloud'}
            </button>
          </div>
        )}

        {storageWarning && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-3 bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-md flex items-center justify-between gap-3 text-xs text-[#78350F]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{storageWarning}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {syncStatus === 'error' && (
                <button
                  type="button"
                  onClick={() => void saveNow()}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-[#78350F] text-white rounded hover:opacity-90 cursor-pointer"
                >
                  Retry Save
                </button>
              )}
              <button
                type="button"
                onClick={clearStorageWarning}
                aria-label="Dismiss"
                className="p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-6 lg:p-8 max-w-[1140px] w-full">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-editorial text-3xl font-medium text-[#171412]">
                  {data.settings.brandName} CMS Studio
                </h1>
                <p className="text-xs text-[#6B635B] mt-1">
                  Control your homepage video/image/carousel hero, multi-page layouts, individual Event &amp; Workshop pages (with PDFs, galleries &amp; forms), live theme/colors/fonts, navbar logo, and WhatsApp button.
                </p>
              </div>

              <div className="bg-white border border-[#E6E2DA] rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFECE6]">
                <div className="p-5">
                  <div className="text-xs text-[#6B635B]">Homepage Hero Mode</div>
                  <div className="font-mono text-xl font-medium text-[#171412] capitalize mt-1">
                    {data.homeHero.mode}
                  </div>
                  <div className="text-[11px] text-[#6B635B] mt-1">
                    {data.homePillars.filter((p) => p.visible).length} parallax chapters
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#6B635B]">Events &amp; Workshops</div>
                  <div className="font-mono text-xl font-medium text-[#171412] tabular-nums mt-1">
                    {data.events.length} pages
                  </div>
                  <div className="text-[11px] text-[#6B635B] mt-1">
                    With PDF, Gallery &amp; Form support
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#6B635B]">Active Theme &amp; Font</div>
                  <div className="font-mono text-sm font-medium text-[#07503F] truncate mt-2">
                    {data.settings.theme.displayFont}
                  </div>
                  <div className="text-[11px] text-[#6B635B] mt-1 truncate">
                    Body: {data.settings.theme.bodyFont}
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#6B635B]">Form Inquiries</div>
                  <div className="font-mono text-xl font-medium text-[#07503F] tabular-nums mt-1">
                    {unreadSubmissions} new
                  </div>
                  <div className="text-[11px] text-[#6B635B] mt-1 tabular-nums">
                    {data.forms.filter((f) => f.active).length} active email-routed forms
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
                <div className="px-5 py-3.5 text-xs font-semibold text-[#171412] bg-[#FAFAF8]">
                  CMS Modules
                </div>
                {[
                  {
                    tab: 'catalog' as AdminTab,
                    title: 'House Menu Categories, Items & Pricing',
                    desc: 'Add/rename/reorder editable House Menu categories (Espresso Drinks, Brew, Pastry, Cookies) and edit pricing.',
                  },
                  {
                    tab: 'products' as AdminTab,
                    title: 'Products Page (No Price · WhatsApp Enquire)',
                    desc: 'Manage editable product UI cards with photos, descriptions, and custom WhatsApp enquiry messages on /products.',
                  },
                  {
                    tab: 'popup' as AdminTab,
                    title: 'Website Pop-Up Overlay (Modal / Slide-In / Banner)',
                    desc: 'Configure email signups, seasonal promos, or privacy notices with live preview and display rules.',
                  },
                  {
                    tab: 'footer' as AdminTab,
                    title: 'Editable Website Footer',
                    desc: 'Customize footer description, link columns, bottom utility links, contact visibility, and copyright notice.',
                  },
                  {
                    tab: 'events' as AdminTab,
                    title: 'Events & Workshops (Individual Cards & Pages)',
                    desc: 'Build individual event cards and full event pages with online registration forms, file attachments, PDFs, and photo galleries.',
                  },
                  {
                    tab: 'theme' as AdminTab,
                    title: 'Theme, Colors, Site Background, Fonts, Navbar Logo & WhatsApp',
                    desc: 'Customize brand colors, background image/pattern, Google Fonts, upload a navbar logo, and configure the navbar WhatsApp button.',
                  },
                  {
                    tab: 'pages' as AdminTab,
                    title: 'Multi-Page Builder & Layouts',
                    desc: 'Edit /house-menu, /products, /cafe, /roastery, /events-workshops, or create new pages with unique layouts.',
                  },
                  {
                    tab: 'forms' as AdminTab,
                    title: 'Email-Routed Forms & Submissions Inbox',
                    desc: 'Route each form to any destination email address and track submissions (including Website Pop-Up signups).',
                  },
                ].map((row) => (
                  <div
                    key={row.tab}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFAF8]"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#171412]">{row.title}</div>
                      <p className="text-xs text-[#5C554E] mt-0.5">{row.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab(row.tab)}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md shrink-0 cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'home' && <HomeCmsManager />}
          {activeTab === 'pages' && (
            <PagesManager onPreviewPage={(slug) => void handleExitAdmin(slug)} />
          )}
          {activeTab === 'events' && (
            <EventsWorkshopsManager
              onPreviewEvent={(eventSlug) =>
                void handleExitAdmin(`/events-workshops/${eventSlug}`)
              }
            />
          )}
          {activeTab === 'products' && (
            <ProductsManager onPreviewProducts={() => void handleExitAdmin('/products')} />
          )}
          {activeTab === 'popup' && <PopupManager />}
          {activeTab === 'footer' && <FooterManager />}
          {activeTab === 'theme' && <ThemeAndBrandingManager />}
          {activeTab === 'navigation' && <NavigationMenuManager />}
          {activeTab === 'cursor' && <CursorStudioManager />}
          {activeTab === 'catalog' && <CatalogManager />}
          {activeTab === 'media' && <MediaLibraryManager />}
          {activeTab === 'forms' && <FormsManager />}
          {activeTab === 'settings' && <SiteSettingsManager />}
        </main>
      </div>
    </div>
  );
}
