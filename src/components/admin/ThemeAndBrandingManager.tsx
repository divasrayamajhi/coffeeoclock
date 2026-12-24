import React, { useState } from 'react';
import { MessageCircle, Palette, RotateCcw, Sparkles, Type, Upload, Image as ImageIcon } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  BODY_FONT_OPTIONS,
  DISPLAY_FONT_OPTIONS,
  MONO_FONT_OPTIONS,
  THEME_PRESETS,
} from '../../data/defaultCmsData';
import { SiteBackgroundPattern, ThemePresetId, ThemeSettings } from '../../types/cms';
import { buildWhatsAppHref } from '../../utils/mediaUtils';
import { optimizeImageFile } from '../../utils/mediaOptimizer';
import { useResolvedMediaUrl } from '../../utils/mediaStore';

export function ThemeAndBrandingManager() {
  const { data, updateSettings } = useCms();
  const { settings } = data;
  const { theme, navbarLogo, whatsapp } = settings;
  const [statusNote, setStatusNote] = useState('');
  const resolvedPrimaryLogo = useResolvedMediaUrl(navbarLogo.imageUrl);
  const resolvedLightLogo = useResolvedMediaUrl(navbarLogo.lightImageUrl || navbarLogo.imageUrl);

  const patchTheme = (patch: Partial<ThemeSettings>, markCustom = true) => {
    updateSettings({
      theme: {
        ...theme,
        ...patch,
        ...(markCustom && !patch.preset ? { preset: 'custom' as ThemePresetId } : {}),
      },
    });
  };

  const applyPreset = (presetId: Exclude<ThemePresetId, 'custom'>) => {
    const preset = THEME_PRESETS[presetId];
    updateSettings({
      theme: {
        preset: presetId,
        ...preset.values,
      },
      cursor: {
        ...settings.cursor,
        accentColor: preset.values.accentColor,
      },
    });
    setStatusNote(`Applied "${preset.name}" theme preset.`);
  };

  const handleLogoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    variant: 'primary' | 'light'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusNote('Optimizing logo...');
    try {
      const res = await optimizeImageFile(file, 'logo');
      if (variant === 'primary') {
        updateSettings({
          navbarLogo: {
            ...navbarLogo,
            imageUrl: res.url,
            mode: navbarLogo.mode === 'text' ? 'image' : navbarLogo.mode,
          },
        });
        setStatusNote(`Primary logo: ${res.summary}`);
      } else {
        updateSettings({
          navbarLogo: {
            ...navbarLogo,
            lightImageUrl: res.url,
          },
        });
        setStatusNote(`Light logo: ${res.summary}`);
      }
    } catch {
      setStatusNote('Could not optimize uploaded logo image.');
    }
    e.target.value = '';
  };

  const handleBgImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusNote('Compressing background image...');
    try {
      const res = await optimizeImageFile(file, 'background');
      patchTheme({ backgroundImageUrl: res.url });
      setStatusNote(`Background image: ${res.summary}`);
    } catch {
      setStatusNote('Could not optimize background image.');
    }
    e.target.value = '';
  };

  const waHref = buildWhatsAppHref(whatsapp);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">
            Theme, Colors, Fonts, Logo &amp; WhatsApp
          </h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Customize your storefront palette, site background, typography, navbar logo, and WhatsApp action button in real time.
          </p>
        </div>
        {statusNote && (
          <span className="text-xs font-medium text-[#07503F] bg-[#E6EEE5] px-3 py-1.5 rounded-md">
            {statusNote}
          </span>
        )}
      </div>

      {/* 1. NAVBAR LOGO STUDIO */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#07503F]" />
            <h3 className="text-sm font-semibold text-[#171412]">Navbar Brand Logo</h3>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg text-xs">
            {(
              [
                { id: 'text', label: 'Wordmark Only' },
                { id: 'image', label: 'Logo Image' },
                { id: 'image-and-text', label: 'Logo + Text' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ navbarLogo: { ...navbarLogo, mode: opt.id } })}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  navbarLogo.mode === opt.id
                    ? 'bg-white text-[#171412] shadow-xs'
                    : 'text-[#5C554E] hover:text-[#171412]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Primary Logo Image (PNG, SVG, or WebP)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={navbarLogo.imageUrl}
                  onChange={(e) =>
                    updateSettings({
                      navbarLogo: { ...navbarLogo, imageUrl: e.target.value },
                    })
                  }
                  placeholder="https://... or upload transparent PNG/SVG"
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo</span>
                  <input
                    type="file"
                    accept="image/png,image/svg+xml,image/webp,image/*"
                    onChange={(e) => handleLogoUpload(e, 'primary')}
                    className="hidden"
                  />
                </label>
                {navbarLogo.imageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({
                        navbarLogo: { ...navbarLogo, imageUrl: '', mode: 'text' },
                      })
                    }
                    className="px-3 py-2 text-xs text-[#B91C1C] border border-[#E6E2DA] rounded-md cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Optional Light Logo Variant (shown over dark homepage hero video)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={navbarLogo.lightImageUrl || ''}
                  onChange={(e) =>
                    updateSettings({
                      navbarLogo: { ...navbarLogo, lightImageUrl: e.target.value },
                    })
                  }
                  placeholder="Optional white/light logo URL..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Light Logo</span>
                  <input
                    type="file"
                    accept="image/png,image/svg+xml,image/webp,image/*"
                    onChange={(e) => handleLogoUpload(e, 'light')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-[#2A2521]">Logo Height</span>
                  <span className="font-mono tabular-nums text-[#6B635B]">
                    {navbarLogo.heightPx}px
                  </span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={56}
                  value={navbarLogo.heightPx}
                  onChange={(e) =>
                    updateSettings({
                      navbarLogo: { ...navbarLogo, heightPx: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#07503F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Logo Alt Text</label>
                <input
                  type="text"
                  value={navbarLogo.altText}
                  onChange={(e) =>
                    updateSettings({
                      navbarLogo: { ...navbarLogo, altText: e.target.value },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
            </div>
          </div>

          {/* Live Navbar Logo Preview */}
          <div className="lg:col-span-5 space-y-3">
            <div className="text-[11px] font-medium text-[#6B635B]">Live Navbar Preview</div>
            <div
              className="rounded-xl p-4 border border-[#E2E2DA] flex items-center justify-between"
              style={{ backgroundColor: theme.backgroundColor, color: theme.textColor }}
            >
              <div className="flex items-center gap-2.5">
                {navbarLogo.mode !== 'text' && resolvedPrimaryLogo && (
                  <img
                    src={resolvedPrimaryLogo}
                    alt={navbarLogo.altText}
                    style={{ height: `${navbarLogo.heightPx}px` }}
                    className="w-auto object-contain"
                  />
                )}
                {(navbarLogo.mode !== 'image' || !resolvedPrimaryLogo) && (
                  <span className="font-editorial text-lg font-semibold">
                    {settings.brandName}
                  </span>
                )}
              </div>
              <span className="text-[11px] opacity-60">Light Header</span>
            </div>

            <div
              className="rounded-xl p-4 border border-white/15 flex items-center justify-between text-white"
              style={{ backgroundColor: theme.darkBandColor }}
            >
              <div className="flex items-center gap-2.5">
                {navbarLogo.mode !== 'text' && resolvedLightLogo && (
                  <img
                    src={resolvedLightLogo}
                    alt={navbarLogo.altText}
                    style={{ height: `${navbarLogo.heightPx}px` }}
                    className="w-auto object-contain"
                  />
                )}
                {(navbarLogo.mode !== 'image' || !resolvedLightLogo) && (
                  <span className="font-editorial text-lg font-semibold">
                    {settings.brandName}
                  </span>
                )}
              </div>
              <span className="text-[11px] opacity-60">Over Hero Video</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. WHATSAPP NAVBAR BUTTON SETTINGS */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-[#07503F]" />
            <h3 className="text-sm font-semibold text-[#171412]">
              Navbar WhatsApp Button (Replaces Admin Link)
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171412] cursor-pointer">
            <input
              type="checkbox"
              checked={whatsapp.enabled}
              onChange={(e) =>
                updateSettings({ whatsapp: { ...whatsapp, enabled: e.target.checked } })
              }
              className="accent-[#07503F]"
            />
            <span>Show WhatsApp button in top navbar</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Button Label Text
            </label>
            <input
              type="text"
              value={whatsapp.label}
              onChange={(e) =>
                updateSettings({ whatsapp: { ...whatsapp, label: e.target.value } })
              }
              placeholder="WhatsApp Us"
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              WhatsApp Phone Number (with country code)
            </label>
            <input
              type="text"
              value={whatsapp.phoneNumber}
              onChange={(e) =>
                updateSettings({ whatsapp: { ...whatsapp, phoneNumber: e.target.value } })
              }
              placeholder="+977 9807266684"
              className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Pre-filled WhatsApp Message Content
            </label>
            <textarea
              rows={2}
              value={whatsapp.prefilledMessage}
              onChange={(e) =>
                updateSettings({
                  whatsapp: { ...whatsapp, prefilledMessage: e.target.value },
                })
              }
              placeholder="Hello Coffee O'Clock Nepal! I would like to inquire about..."
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Optional Custom Link Override (e.g. WhatsApp Group or Business Catalog URL)
            </label>
            <input
              type="url"
              value={whatsapp.customUrl}
              onChange={(e) =>
                updateSettings({ whatsapp: { ...whatsapp, customUrl: e.target.value } })
              }
              placeholder="Leave blank to automatically generate wa.me link from phone + message above"
              className="w-full px-3 py-2 text-xs font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B635B]">
          <span className="truncate max-w-xl font-mono">Active link: {waHref}</span>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Test {whatsapp.label || 'WhatsApp'}</span>
          </a>
        </div>
      </div>

      {/* 3. THEME PRESETS & COLOR SYSTEM */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#07503F]" />
            <h3 className="text-sm font-semibold text-[#171412]">
              Theme Presets, Colors &amp; Site Background
            </h3>
          </div>
          <button
            type="button"
            onClick={() => applyPreset('agrovas-botanical')}
            className="inline-flex items-center gap-1.5 text-xs text-[#5C554E] hover:text-[#171412] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Theme</span>
          </button>
        </div>

        {/* One-Click Theme Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(Object.keys(THEME_PRESETS) as Exclude<ThemePresetId, 'custom'>[]).map((presetKey) => {
            const p = THEME_PRESETS[presetKey];
            const active = theme.preset === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                onClick={() => applyPreset(presetKey)}
                className={`p-4 rounded-lg border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#07503F] ring-1 ring-[#07503F] bg-[#F6F6F3]'
                    : 'border-[#E6E2DA] hover:border-[#BDB4A7] bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2.5">
                  {[
                    p.values.backgroundColor,
                    p.values.surfaceTintColor,
                    p.values.accentColor,
                    p.values.darkBandColor,
                  ].map((hex, i) => (
                    <span
                      key={i}
                      className="w-5 h-5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className="text-xs font-semibold text-[#171412]">{p.name}</div>
                <p className="text-[11px] text-[#6B635B] mt-0.5 line-clamp-2">{p.description}</p>
              </button>
            );
          })}
        </div>

        {/* Granular Color Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[#EFECE6]">
          {(
            [
              { key: 'backgroundColor', label: 'Site Background' },
              { key: 'surfaceColor', label: 'Primary Card Surface' },
              { key: 'surfaceTintColor', label: 'Secondary / Sage Surface' },
              { key: 'accentColor', label: 'Brand Accent Color' },
              { key: 'textColor', label: 'Primary Text Ink' },
              { key: 'mutedTextColor', label: 'Secondary / Muted Text' },
              { key: 'darkBandColor', label: 'Dark Band & Footer' },
            ] as const
          ).map((item) => (
            <div key={item.key}>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">{item.label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={theme[item.key]}
                  onChange={(e) => patchTheme({ [item.key]: e.target.value })}
                  className="w-9 h-8 border border-[#DCD6CC] rounded cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={theme[item.key]}
                  onChange={(e) => patchTheme({ [item.key]: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#DCD6CC] rounded bg-[#FAFAF8]"
                />
              </div>
            </div>
          ))}

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-[#2A2521]">Card Corner Radius</span>
              <span className="font-mono tabular-nums text-[#6B635B]">{theme.cardRadiusPx}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              step={2}
              value={theme.cardRadiusPx}
              onChange={(e) => patchTheme({ cardRadiusPx: Number(e.target.value) })}
              className="w-full accent-[#07503F] mt-2"
            />
          </div>
        </div>

        {/* Site Background Texture & Background Image */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-4 border-t border-[#EFECE6]">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Background Texture Pattern
            </label>
            <select
              value={theme.backgroundPattern}
              onChange={(e) =>
                patchTheme({ backgroundPattern: e.target.value as SiteBackgroundPattern })
              }
              className="w-full px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              <option value="none">Clean Solid Color</option>
              <option value="dots">Subtle Dot Matrix</option>
              <option value="grid">Architectural Grid Lines</option>
              <option value="paper-grain">Fine Editorial Paper Stipple</option>
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Optional Site Background Image (URL or Upload)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={theme.backgroundImageUrl}
                onChange={(e) => patchTheme({ backgroundImageUrl: e.target.value })}
                placeholder="Optional subtle texture/photo URL..."
                className="flex-1 px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-[#DCD6CC] rounded-md cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBgImageUpload}
                  className="hidden"
                />
              </label>
              {theme.backgroundImageUrl && (
                <button
                  type="button"
                  onClick={() => patchTheme({ backgroundImageUrl: '' })}
                  className="px-2.5 py-2 text-xs text-[#B91C1C] border border-[#E6E2DA] rounded-md cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-3">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-[#2A2521]">Tint Wash</span>
              <span className="font-mono tabular-nums text-[#6B635B]">
                {Math.round(theme.backgroundOverlayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.96}
              step={0.02}
              disabled={!theme.backgroundImageUrl}
              value={theme.backgroundOverlayOpacity}
              onChange={(e) =>
                patchTheme({ backgroundOverlayOpacity: Number(e.target.value) })
              }
              className="w-full accent-[#07503F] mt-2 disabled:opacity-40"
            />
          </div>
        </div>
      </div>

      {/* 4. TYPOGRAPHY & FONTS */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[#EFECE6]">
          <Type className="w-4 h-4 text-[#07503F]" />
          <h3 className="text-sm font-semibold text-[#171412]">Typography &amp; Google Fonts</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Display / Heading Font
            </label>
            <select
              value={theme.displayFont}
              onChange={(e) => patchTheme({ displayFont: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              {DISPLAY_FONT_OPTIONS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Body Copy Font
            </label>
            <select
              value={theme.bodyFont}
              onChange={(e) => patchTheme({ bodyFont: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              {BODY_FONT_OPTIONS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Numbers / Pricing Mono Font
            </label>
            <select
              value={theme.monoFont}
              onChange={(e) => patchTheme({ monoFont: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              {MONO_FONT_OPTIONS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Theme & Typography Card Preview */}
        <div
          className="p-6 border border-[#E2E2DA] transition-all"
          style={{
            backgroundColor: theme.backgroundColor,
            borderRadius: `${theme.cardRadiusPx}px`,
            color: theme.textColor,
          }}
        >
          <div
            className="p-6 border border-black/8"
            style={{
              backgroundColor: theme.surfaceColor,
              borderRadius: `${Math.max(4, theme.cardRadiusPx - 8)}px`,
            }}
          >
            <div
              className="flex items-center gap-2 text-xs font-medium mb-2"
              style={{ color: theme.accentColor }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Live Theme Preview</span>
            </div>
            <h4
              className="text-2xl sm:text-3xl font-medium leading-tight"
              style={{ fontFamily: `"${theme.displayFont}", sans-serif` }}
            >
              Craft coffee, small-batch roasting, and living culinary craft.
            </h4>
            <p
              className="mt-2.5 text-sm leading-relaxed max-w-2xl"
              style={{
                fontFamily: `"${theme.bodyFont}", sans-serif`,
                color: theme.mutedTextColor,
              }}
            >
              Preview how your display headings, body paragraphs, card corners, and accent buttons harmonize across the Coffee O&apos;Clock Nepal website.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <span
                className="px-4 py-2 text-xs font-semibold rounded-full text-white"
                style={{ backgroundColor: theme.accentColor }}
              >
                Primary Accent Button
              </span>
              <span
                className="text-xs font-medium tabular-nums"
                style={{ fontFamily: `"${theme.monoFont}", monospace` }}
              >
                NPR 1,800 · 01 / 05
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
