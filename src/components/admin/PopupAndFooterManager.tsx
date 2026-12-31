import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  FooterLinkItem,
  FooterSettings,
  PopupFrequency,
  PopupPosition,
  PopupPurpose,
  PopupStyle,
  SitePopupConfig,
} from '../../types/cms';
import { createId } from '../../utils/mediaUtils';
import { optimizeImageFile } from '../../utils/mediaOptimizer';
import {
  resetSitePopupDismissal,
  SitePopupOverlay,
} from '../storefront/SitePopupOverlay';

/* -------------------------------------------------------------------------- */
/*  WEBSITE POP-UP MANAGER (Modal / Slide-In / Banner)                        */
/* -------------------------------------------------------------------------- */

const POPUP_PRESETS: Record<
  PopupPurpose,
  { label: string; desc: string; defaults: Partial<SitePopupConfig> }
> = {
  signup: {
    label: 'Email Signup',
    desc: 'Capture newsletter or workshop signups directly into Forms & Inbox.',
    defaults: {
      purpose: 'signup',
      style: 'modal',
      position: 'center',
      eyebrow: 'Roastery Dispatch',
      headline: 'Fresh Nepali harvests & weekend workshops.',
      body: 'Join our email list for seasonal micro-lot drops, Friday public cuppings, and pastry releases.',
      ctaLabel: 'Join the List',
      dismissLabel: 'Maybe later',
      signupPlaceholder: 'Enter your email address',
      signupSuccessMessage: 'Thank you — you are subscribed!',
    },
  },
  promo: {
    label: 'Promo / Announcement',
    desc: 'Highlight seasonal menus, workshops, or special offers with a CTA button.',
    defaults: {
      purpose: 'promo',
      style: 'slide-in',
      position: 'bottom-right',
      eyebrow: 'Seasonal Feature',
      headline: 'Friday Public Nepali Coffee Cupping.',
      body: 'Taste 4 freshly roasted mid-hill micro-lots with our Bharatpur roasters every Friday at 4:00 PM.',
      ctaLabel: 'View Workshops',
      ctaTarget: '/events-workshops',
      dismissLabel: 'Dismiss',
    },
  },
  privacy: {
    label: 'Privacy / Cookie Notice',
    desc: 'Show a concise privacy or cookie consent bar at the bottom or top.',
    defaults: {
      purpose: 'privacy',
      style: 'banner',
      position: 'bottom',
      eyebrow: 'Privacy Notice',
      headline: 'We use essential browser storage to keep your preferences smooth.',
      body: 'No third-party ad trackers are loaded on this website.',
      ctaLabel: 'Accept',
      ctaTarget: '',
      dismissLabel: 'Dismiss',
    },
  },
};

export function PopupManager() {
  const { data, updateSettings } = useCms();
  const [draft, setDraft] = useState<SitePopupConfig>(() => ({ ...data.settings.popup }));
  const [savedNotice, setSavedNotice] = useState('');
  const [uploadNote, setUploadNote] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const handleApplyPreset = (purpose: PopupPurpose) => {
    setDraft((prev) => ({
      ...prev,
      ...POPUP_PRESETS[purpose].defaults,
    }));
  };

  const handleStyleChange = (style: PopupStyle) => {
    const defaultPos: PopupPosition =
      style === 'modal' ? 'center' : style === 'slide-in' ? 'bottom-right' : 'bottom';
    setDraft((prev) => ({ ...prev, style, position: defaultPos }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNote('Compressing pop-up image...');
    try {
      const res = await optimizeImageFile(file, 'card');
      setDraft((prev) => ({ ...prev, imageUrl: res.url }));
      setUploadNote(res.summary);
    } catch (err) {
      setUploadNote(err instanceof Error ? err.message : 'Could not optimize image.');
    }
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ popup: draft });
    setSavedNotice('Website pop-up settings saved and published.');
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleResetDismissal = () => {
    resetSitePopupDismissal();
    setSavedNotice('Dismissal cleared — pop-up will reappear on your next storefront visit.');
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">
            Website Pop-Up Overlay (Modal · Slide-In · Banner)
          </h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Configure an overlay UI element for email signups, seasonal promos, or privacy notices. Never shown inside Admin CMS.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDismissal}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#5C554E] bg-white border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Seen State</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#07503F] hover:opacity-90 rounded-md cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Pop-Up Live</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-6"
      >
        {/* Master Enable Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#EFECE6]">
          <div>
            <div className="text-sm font-semibold text-[#171412]">Enable Website Pop-Up</div>
            <p className="text-xs text-[#6B635B]">
              Turn on to display this overlay to storefront visitors based on your rules below.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              className="w-4 h-4 accent-[#07503F]"
            />
            <span className={draft.enabled ? 'text-[#07503F]' : 'text-[#6B635B]'}>
              {draft.enabled ? 'Active on Storefront' : 'Disabled (Off)'}
            </span>
          </label>
        </div>

        {/* Quick Purpose Presets */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#171412]">Pop-Up Purpose &amp; Quick Presets</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(Object.keys(POPUP_PRESETS) as PopupPurpose[]).map((purpose) => {
              const active = draft.purpose === purpose;
              return (
                <button
                  key={purpose}
                  type="button"
                  onClick={() => handleApplyPreset(purpose)}
                  className={`p-3.5 text-left rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#07503F] bg-[#E6EEE5]/50'
                      : 'border-[#E6E2DA] bg-[#FAFAF8] hover:border-[#171412]/30'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#171412]">
                    {POPUP_PRESETS[purpose].label}
                  </div>
                  <p className="text-[11px] text-[#6B635B] mt-1 leading-relaxed">
                    {POPUP_PRESETS[purpose].desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Style, Position, Timing, Frequency */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Display Style</label>
            <select
              value={draft.style}
              onChange={(e) => handleStyleChange(e.target.value as PopupStyle)}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              <option value="modal">Modal (Centered Dialog)</option>
              <option value="slide-in">Slide-In (Corner Card)</option>
              <option value="banner">Banner (Top / Bottom Bar)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Placement</label>
            <select
              value={draft.position}
              onChange={(e) =>
                setDraft({ ...draft, position: e.target.value as PopupPosition })
              }
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              {draft.style === 'modal' && <option value="center">Center Overlay</option>}
              {draft.style === 'slide-in' && (
                <>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                </>
              )}
              {draft.style === 'banner' && (
                <>
                  <option value="bottom">Bottom Bar</option>
                  <option value="top">Top Bar</option>
                </>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Delay (Seconds)
            </label>
            <input
              type="number"
              min={0}
              max={60}
              value={draft.delaySeconds}
              onChange={(e) =>
                setDraft({ ...draft, delaySeconds: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Show Frequency</label>
            <select
              value={draft.frequency}
              onChange={(e) =>
                setDraft({ ...draft, frequency: e.target.value as PopupFrequency })
              }
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              <option value="once-per-session">Once per Session</option>
              <option value="once-per-visitor">Once per Visitor</option>
              <option value="always">Every Page Load</option>
            </select>
          </div>
        </div>

        {/* Target Pages */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Target Pages</label>
            <select
              value={draft.targetPages}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  targetPages: e.target.value as SitePopupConfig['targetPages'],
                })
              }
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              <option value="all">All Storefront Pages</option>
              <option value="home-only">Homepage Only (/)</option>
              <option value="custom">Specific Slugs Only</option>
            </select>
          </div>

          {draft.targetPages === 'custom' && (
            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Comma-Separated Slugs
              </label>
              <input
                type="text"
                value={draft.customSlugs || ''}
                onChange={(e) => setDraft({ ...draft, customSlugs: e.target.value })}
                placeholder="/, /house-menu, /products"
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>
          )}
        </div>

        {/* Editable Copy & Media */}
        <div className="pt-5 border-t border-[#EFECE6] grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Eyebrow Label <span className="text-[#8A8177] font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={draft.eyebrow}
              onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value })}
              placeholder="e.g. Seasonal Offer"
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Headline</label>
            <input
              type="text"
              required
              value={draft.headline}
              onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Message Body</label>
            <textarea
              rows={2}
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          {draft.style !== 'banner' && (
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Optional Image (Modal / Slide-In)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={draft.imageUrl || ''}
                  onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                  placeholder="Leave blank for text-only card, or upload an image"
                  className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DCD6CC] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                {draft.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, imageUrl: '' })}
                    className="px-3 py-2 text-xs text-[#6B635B] hover:text-[#B91C1C] border border-[#DCD6CC] rounded-md cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {uploadNote && (
                <p className="text-xs font-medium text-[#07503F] mt-1">{uploadNote}</p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Primary Button Label
            </label>
            <input
              type="text"
              value={draft.ctaLabel}
              onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Secondary Dismiss Label
            </label>
            <input
              type="text"
              value={draft.dismissLabel}
              onChange={(e) => setDraft({ ...draft, dismissLabel: e.target.value })}
              placeholder="e.g. Maybe later"
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          {draft.purpose === 'promo' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Button Link Target (Page Slug or https:// URL)
                </label>
                <input
                  type="text"
                  value={draft.ctaTarget}
                  onChange={(e) => setDraft({ ...draft, ctaTarget: e.target.value })}
                  placeholder="/events-workshops or https://wa.me/..."
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#2A2521] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.ctaOpenInNewTab)}
                    onChange={(e) =>
                      setDraft({ ...draft, ctaOpenInNewTab: e.target.checked })
                    }
                    className="accent-[#07503F]"
                  />
                  <span>Open external links in new tab</span>
                </label>
              </div>
            </>
          )}

          {draft.purpose === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Email Input Placeholder
                </label>
                <input
                  type="text"
                  value={draft.signupPlaceholder || ''}
                  onChange={(e) => setDraft({ ...draft, signupPlaceholder: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Success Confirmation Text
                </label>
                <input
                  type="text"
                  value={draft.signupSuccessMessage || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, signupSuccessMessage: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFECE6]">
          <div className="text-xs text-[#07503F] font-medium flex items-center gap-1.5">
            {savedNotice && (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{savedNotice}</span>
              </>
            )}
          </div>
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
          >
            Save Pop-Up Settings
          </button>
        </div>
      </form>

      {/* Interactive Live Preview Overlay */}
      {showPreview && (
        <SitePopupOverlay
          currentPath="/"
          onNavigate={() => setShowPreview(false)}
          previewConfig={{ ...draft, enabled: true }}
          forceVisible={true}
          onPreviewClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  EDITABLE FOOTER MANAGER                                                   */
/* -------------------------------------------------------------------------- */

function LinkListEditor({
  title,
  description,
  links,
  onChange,
  pageSlugs,
}: {
  title: string;
  description: string;
  links: FooterLinkItem[];
  onChange: (next: FooterLinkItem[]) => void;
  pageSlugs: { slug: string; title: string }[];
}) {
  const handleAdd = () => {
    onChange([
      ...links,
      { id: createId('fl'), label: 'New Link', target: '/', openInNewTab: false },
    ]);
  };

  const handleUpdate = (id: string, patch: Partial<FooterLinkItem>) => {
    onChange(links.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= links.length) return;
    const copy = [...links];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    onChange(copy);
  };

  const handleRemove = (id: string) => {
    onChange(links.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-[#171412]">{title}</h4>
          <p className="text-[11px] text-[#6B635B]">{description}</p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>Add Link</span>
        </button>
      </div>

      {links.length === 0 ? (
        <p className="text-xs text-[#8A8177] italic">No links in this group.</p>
      ) : (
        <div className="space-y-2">
          {links.map((link, idx) => (
            <div
              key={link.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 bg-[#FAFAF8] border border-[#E6E2DA] rounded-md"
            >
              <input
                type="text"
                value={link.label}
                onChange={(e) => handleUpdate(link.id, { label: e.target.value })}
                placeholder="Link label"
                className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
              />
              <input
                type="text"
                list="footer-page-slugs"
                value={link.target}
                onChange={(e) => handleUpdate(link.id, { target: e.target.value })}
                placeholder="/house-menu or https://..."
                className="sm:col-span-5 px-2.5 py-1.5 text-xs font-mono bg-white border border-[#DCD6CC] rounded"
              />
              <div className="sm:col-span-3 flex items-center justify-end gap-1">
                <label className="inline-flex items-center gap-1 text-[10px] text-[#6B635B] mr-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(link.openInNewTab)}
                    onChange={(e) =>
                      handleUpdate(link.id, { openInNewTab: e.target.checked })
                    }
                    className="accent-[#07503F]"
                  />
                  <span>New tab</span>
                </label>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  aria-label="Move link up"
                  className="p-1 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === links.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  aria-label="Move link down"
                  className="p-1 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(link.id)}
                  aria-label="Remove link"
                  className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <datalist id="footer-page-slugs">
        <option value="/" label="Home" />
        {pageSlugs.map((p) => (
          <option key={p.slug} value={p.slug} label={p.title} />
        ))}
      </datalist>
    </div>
  );
}

export function FooterManager() {
  const { data, updateSettings } = useCms();
  const [draft, setDraft] = useState<FooterSettings>(() => ({
    ...data.settings.footer,
    exploreLinks: [...(data.settings.footer.exploreLinks || [])],
    secondaryLinks: [...(data.settings.footer.secondaryLinks || [])],
    bottomLinks: [...(data.settings.footer.bottomLinks || [])],
  }));
  const [savedNotice, setSavedNotice] = useState('');

  const pageSlugs = data.pages.map((p) => ({ slug: p.slug, title: p.title }));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      footer: draft,
      footerNote: draft.brandDescription,
    });
    setSavedNotice('Footer settings saved and live across all pages.');
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#171412]">Editable Website Footer</h2>
        <p className="text-xs text-[#6B635B] mt-0.5">
          Customize your footer brand summary, navigation columns, custom links, contact block, social links, and copyright text.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-6"
      >
        {/* Brand Description & Copyright */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Footer Brand Description
            </label>
            <textarea
              rows={2}
              value={draft.brandDescription}
              onChange={(e) => setDraft({ ...draft, brandDescription: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Copyright Line{' '}
              <span className="text-[#8A8177] font-normal">(use {'{year}'} for current year)</span>
            </label>
            <input
              type="text"
              value={draft.copyrightText}
              onChange={(e) => setDraft({ ...draft, copyrightText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Contact Column Heading
            </label>
            <input
              type="text"
              value={draft.contactHeading}
              onChange={(e) => setDraft({ ...draft, contactHeading: e.target.value })}
              placeholder="Visit Bharatpur"
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>
        </div>

        {/* Visibility Toggles */}
        <div className="flex flex-wrap gap-6 py-4 border-y border-[#EFECE6] text-xs font-medium text-[#171412]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showContactInfo}
              onChange={(e) => setDraft({ ...draft, showContactInfo: e.target.checked })}
              className="accent-[#07503F]"
            />
            <span>Show Address, Hours, Phones &amp; Email</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showSocialLinks}
              onChange={(e) => setDraft({ ...draft, showSocialLinks: e.target.checked })}
              className="accent-[#07503F]"
            />
            <span>Show Social Links (Instagram / Facebook / YouTube / TikTok)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showAdminLink}
              onChange={(e) => setDraft({ ...draft, showAdminLink: e.target.checked })}
              className="accent-[#07503F]"
            />
            <span>Show Admin Panel Link in Footer</span>
          </label>
        </div>

        {/* Column 1: Explore Links */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Primary Column Heading
              </label>
              <input
                type="text"
                value={draft.exploreHeading}
                onChange={(e) => setDraft({ ...draft, exploreHeading: e.target.value })}
                placeholder="Explore"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171412] pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.useMainNavInExplore}
                onChange={(e) =>
                  setDraft({ ...draft, useMainNavInExplore: e.target.checked })
                }
                className="accent-[#07503F]"
              />
              <span>Auto-sync with Top Navigation Menu</span>
            </label>
          </div>

          {!draft.useMainNavInExplore && (
            <LinkListEditor
              title="Custom Primary Column Links"
              description="Define custom links instead of mirroring the top header navigation."
              links={draft.exploreLinks}
              onChange={(exploreLinks) => setDraft({ ...draft, exploreLinks })}
              pageSlugs={pageSlugs}
            />
          )}
        </div>

        {/* Column 2: Secondary Links */}
        <div className="pt-5 border-t border-[#EFECE6] space-y-4">
          <div className="max-w-md">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Secondary Column Heading
            </label>
            <input
              type="text"
              value={draft.secondaryHeading}
              onChange={(e) => setDraft({ ...draft, secondaryHeading: e.target.value })}
              placeholder="Menus & Academy"
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <LinkListEditor
            title="Secondary Column Links"
            description="Leave empty to hide this middle column, or add links to Menus, Products, Academies, or external resources."
            links={draft.secondaryLinks}
            onChange={(secondaryLinks) => setDraft({ ...draft, secondaryLinks })}
            pageSlugs={pageSlugs}
          />
        </div>

        {/* Bottom Bar Links */}
        <div className="pt-5 border-t border-[#EFECE6]">
          <LinkListEditor
            title="Bottom Utility Bar Links"
            description="Compact links displayed alongside the copyright notice at the very bottom."
            links={draft.bottomLinks}
            onChange={(bottomLinks) => setDraft({ ...draft, bottomLinks })}
            pageSlugs={pageSlugs}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFECE6]">
          <div className="text-xs text-[#07503F] font-medium flex items-center gap-1.5">
            {savedNotice && (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{savedNotice}</span>
              </>
            )}
          </div>
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
          >
            Save Footer Settings
          </button>
        </div>
      </form>
    </div>
  );
}
