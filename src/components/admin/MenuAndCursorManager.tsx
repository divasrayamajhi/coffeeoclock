import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, Upload } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { CursorPresetId, NavMenuItem } from '../../types/cms';
import { createId } from '../../utils/mediaUtils';
import { optimizeImageFile } from '../../utils/mediaOptimizer';
import { useResolvedMediaUrl } from '../../utils/mediaStore';
import { CursorGlyph } from '../CustomCursor';

export function NavigationMenuManager() {
  const { data, setNavigation } = useCms();
  const sorted = [...data.navigation].sort((a, b) => a.order - b.order);

  const handleAdd = () => {
    const newItem: NavMenuItem = {
      id: createId('nav'),
      label: 'New Link',
      target: data.pages[0]?.slug || '/cafe',
      visible: true,
      order: sorted.length + 1,
    };
    setNavigation([...sorted, newItem]);
  };

  const handleUpdate = (id: string, patch: Partial<NavMenuItem>) => {
    setNavigation(sorted.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= sorted.length) return;
    const copy = [...sorted];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setNavigation(copy);
  };

  const handleDelete = (id: string) => {
    setNavigation(sorted.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">Navigation Menu</h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Customize top bar and footer navigation links, reorder items, toggle visibility, or link to any custom CMS page or external URL.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Menu Item</span>
        </button>
      </div>

      <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
        {sorted.map((item, idx) => (
          <div
            key={item.id}
            className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center hover:bg-[#FAFAF8]"
          >
            <div className="md:col-span-3">
              <label className="block text-[11px] text-[#6B635B] mb-0.5">Menu Label</label>
              <input
                type="text"
                value={item.label}
                onChange={(e) => handleUpdate(item.id, { label: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm bg-white border border-[#DCD6CC] rounded"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] text-[#6B635B] mb-0.5">Quick Pick CMS Page</label>
              <select
                value={data.pages.some((p) => p.slug === item.target) ? item.target : ''}
                onChange={(e) => {
                  if (e.target.value) handleUpdate(item.id, { target: e.target.value });
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
              >
                <option value="">Custom path / URL...</option>
                <option value="/">Home (/)</option>
                {data.pages.map((p) => (
                  <option key={p.id} value={p.slug}>
                    {p.title} ({p.slug})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] text-[#6B635B] mb-0.5">Target Path or URL</label>
              <input
                type="text"
                value={item.target}
                onChange={(e) => handleUpdate(item.id, { target: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#DCD6CC] rounded"
              />
            </div>

            <div className="md:col-span-2 flex items-center justify-end gap-1 pt-4">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(idx, -1)}
                aria-label="Move up"
                className="p-1.5 text-[#5C554E] disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={idx === sorted.length - 1}
                onClick={() => handleMove(idx, 1)}
                aria-label="Move down"
                className="p-1.5 text-[#5C554E] disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleUpdate(item.id, { visible: !item.visible })}
                aria-label="Toggle visibility"
                className="p-1.5 text-[#5C554E] hover:text-[#171412] cursor-pointer"
              >
                {item.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                aria-label="Delete menu item"
                className="p-1.5 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const PRESET_OPTIONS: { id: CursorPresetId; label: string }[] = [
  { id: 'minimal-ring', label: 'Editorial Ring' },
  { id: 'coffee-bean', label: 'Coffee Bean' },
  { id: 'espresso-cup', label: 'Espresso Cup' },
  { id: 'editorial-cross', label: 'Crosshair' },
  { id: 'warm-dot', label: 'Warm Dot' },
];

export function CursorStudioManager() {
  const { data, updateSettings } = useCms();
  const cursor = data.settings.cursor;
  const resolvedCustomImage = useResolvedMediaUrl(cursor.customImageUrl);
  const [uploadNote, setUploadNote] = useState('');

  const padRef = useRef<HTMLDivElement | null>(null);
  const [padPos, setPadPos] = useState<{ x: number; y: number; inside: boolean; hovered: boolean }>({
    x: 120,
    y: 70,
    inside: false,
    hovered: false,
  });

  const patchCursor = (patch: Partial<typeof cursor>) => {
    updateSettings({ cursor: { ...cursor, ...patch } });
  };

  const handleUploadPointer = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNote('Optimizing custom pointer...');
    try {
      const res = await optimizeImageFile(file, 'cursor');
      patchCursor({ mode: 'custom-image', customImageUrl: res.url, enabled: true });
      setUploadNote(res.summary);
    } catch {
      setUploadNote('Could not optimize uploaded pointer image.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">Custom Cursor Pointer</h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Personalize the desktop website pointer with a curated coffee icon or upload your own transparent PNG / SVG cursor graphic.
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 px-4 py-2 bg-white border border-[#DCD6CC] rounded-md text-xs font-semibold text-[#171412] cursor-pointer">
          <input
            type="checkbox"
            checked={cursor.enabled}
            onChange={(e) => patchCursor({ enabled: e.target.checked })}
            className="accent-[#7A4924]"
          />
          <span>Enable Custom Cursor on Live Site</span>
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5">
          {/* Pointer Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-fit">
            <button
              type="button"
              onClick={() => patchCursor({ mode: 'preset' })}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                cursor.mode === 'preset' ? 'bg-white text-[#171412] shadow-xs' : 'text-[#5C554E]'
              }`}
            >
              Built-In Icons
            </button>
            <button
              type="button"
              onClick={() => patchCursor({ mode: 'custom-image' })}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                cursor.mode === 'custom-image' ? 'bg-white text-[#171412] shadow-xs' : 'text-[#5C554E]'
              }`}
            >
              Custom PNG / SVG Image
            </button>
          </div>

          {cursor.mode === 'preset' ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {PRESET_OPTIONS.map((opt) => {
                const selected = cursor.preset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchCursor({ preset: opt.id, mode: 'preset', enabled: true })}
                    className={`p-4 border rounded-md flex flex-col items-center justify-center gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#7A4924] bg-[#F6F4EF]'
                        : 'border-[#E6E2DA] hover:border-[#BDB4A7] bg-white'
                    }`}
                  >
                    <div className="h-9 flex items-center justify-center">
                      <CursorGlyph
                        cursor={{ ...cursor, mode: 'preset', preset: opt.id, size: 28 }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-[#171412] text-center">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-[#2A2521]">
                Upload Transparent PNG, SVG, or WebP Cursor Pointer
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload PNG / Icon</span>
                  <input
                    type="file"
                    accept="image/png,image/svg+xml,image/webp,image/*"
                    onChange={handleUploadPointer}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={cursor.customImageUrl}
                  onChange={(e) =>
                    patchCursor({ customImageUrl: e.target.value, mode: 'custom-image' })
                  }
                  placeholder="Or paste PNG / SVG image URL..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
              {uploadNote && (
                <p className="text-xs font-medium text-[#07503F] bg-[#E6EEE5] px-3 py-1.5 rounded">
                  {uploadNote}
                </p>
              )}
              {resolvedCustomImage && (
                <div className="flex items-center gap-3 p-3 bg-[#FAFAF8] border border-[#EFECE6] rounded-md">
                  <img
                    src={resolvedCustomImage}
                    alt="Uploaded pointer preview"
                    className="w-10 h-10 object-contain border border-[#E6E2DA] bg-white p-1"
                  />
                  <span className="text-xs text-[#5C554E] flex-1">
                    Custom pointer loaded. Move your mouse over the test pad to try it live.
                  </span>
                  <button
                    type="button"
                    onClick={() => patchCursor({ customImageUrl: '' })}
                    className="text-xs text-[#B91C1C] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Pointer Fine-Tuning */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#EFECE6]">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-[#2A2521]">Pointer Size</span>
                <span className="font-mono tabular-nums text-[#6B635B]">{cursor.size}px</span>
              </div>
              <input
                type="range"
                min={20}
                max={64}
                value={cursor.size}
                onChange={(e) => patchCursor({ size: Number(e.target.value) })}
                className="w-full accent-[#7A4924]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Hotspot Anchor</label>
              <select
                value={cursor.hotspot}
                onChange={(e) =>
                  patchCursor({ hotspot: e.target.value as 'center' | 'top-left' })
                }
                className="w-full px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              >
                <option value="center">Centered (best for rings, beans, emblems)</option>
                <option value="top-left">Top-Left Tip (best for arrow PNGs)</option>
              </select>
            </div>

            {cursor.mode === 'preset' && (
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Icon Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={cursor.accentColor}
                    onChange={(e) => patchCursor({ accentColor: e.target.value })}
                    className="w-9 h-8 border border-[#DCD6CC] rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={cursor.accentColor}
                    onChange={(e) => patchCursor({ accentColor: e.target.value })}
                    className="w-28 px-2.5 py-1.5 text-xs font-mono border border-[#DCD6CC] rounded bg-[#FAFAF8]"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center pt-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171412] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cursor.scaleOnHover}
                  onChange={(e) => patchCursor({ scaleOnHover: e.target.checked })}
                  className="accent-[#7A4924]"
                />
                <span>Subtle scale response over buttons &amp; links</span>
              </label>
            </div>
          </div>
        </div>

        {/* Live Interactive Cursor Test Pad */}
        <div className="lg:col-span-5 flex flex-col">
          <div
            ref={padRef}
            onMouseMove={(e) => {
              const rect = padRef.current?.getBoundingClientRect();
              if (!rect) return;
              const target = e.target as HTMLElement | null;
              setPadPos({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
                inside: true,
                hovered: Boolean(target?.closest('button, a')),
              });
            }}
            onMouseLeave={() => setPadPos((p) => ({ ...p, inside: false }))}
            style={{ cursor: cursor.enabled ? 'none' : 'default' }}
            className="relative flex-1 min-h-[280px] bg-[#12100E] text-[#F6F4EF] border border-[#2B2622] rounded-lg p-6 overflow-hidden flex flex-col justify-between select-none"
          >
            <div>
              <div className="text-[11px] tracking-[0.16em] text-[#C9A882]">Live Test Pad</div>
              <p className="font-editorial text-2xl mt-2">
                Move your pointer across this canvas.
              </p>
              <p className="text-xs text-[#ABA196] mt-1">
                {cursor.enabled
                  ? 'Previewing your custom storefront cursor live.'
                  : 'Custom cursor is currently disabled (standard system pointer).'}
              </p>
            </div>

            <div className="flex items-center gap-4 pt-6">
              <button
                type="button"
                style={{ cursor: cursor.enabled ? 'none' : 'pointer' }}
                className="px-4 py-2 text-xs border border-white/40 hover:bg-white hover:text-[#12100E] transition-colors"
              >
                Hover Button
              </button>
              <span className="text-xs text-[#C9A882] underline underline-offset-4">
                Sample Link
              </span>
            </div>

            {cursor.enabled && padPos.inside && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 z-20"
                style={{
                  transform: `translate3d(${padPos.x}px, ${padPos.y}px, 0) translate(${
                    cursor.hotspot === 'center' ? '-50%, -50%' : '0%, 0%'
                  })`,
                }}
              >
                <CursorGlyph cursor={cursor} hovered={padPos.hovered} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
