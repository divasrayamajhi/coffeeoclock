import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Italic,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { CatalogCategory, CatalogItem } from '../../types/cms';
import { createId, formatNpr } from '../../utils/mediaUtils';
import { optimizeImageFile } from '../../utils/mediaOptimizer';
import { MediaRenderer } from '../MediaRenderer';

const CATEGORY_LABELS: Record<CatalogCategory, string> = {
  'cafe-menu': 'House Menu (Café)',
  beans: 'Roastery Beans',
  training: 'Barista Training',
  baking: 'Baking Academy',
  events: 'Events & Workshops',
  equipment: 'Brew Gear',
};

export function CatalogManager() {
  const { data, updateSettings, setMenuCategories, upsertCatalogItem, deleteCatalogItem } = useCms();
  const [filterCat, setFilterCat] = useState<'all' | CatalogCategory>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState('');
  const [uploadNote, setUploadNote] = useState('');

  // Editable House Menu categories state
  const [newMenuCategory, setNewMenuCategory] = useState('');
  const [renamingCat, setRenamingCat] = useState<string | null>(null);
  const [renamingVal, setRenamingVal] = useState('');

  const menuCategories = data.menuCategories || [];
  const priceStyle = data.settings.menuPriceStyle || {
    fontSizePx: 16,
    bold: true,
    italic: false,
    color: '',
  };

  const updatePriceStyle = (patch: Partial<typeof priceStyle>) => {
    updateSettings({
      menuPriceStyle: {
        ...priceStyle,
        ...patch,
      },
    });
  };

  const handleAddMenuCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newMenuCategory.trim();
    if (!cleaned) return;
    if (!menuCategories.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      setMenuCategories([...menuCategories, cleaned]);
    }
    setNewMenuCategory('');
  };

  const handleMoveMenuCategory = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= menuCategories.length) return;
    const copy = [...menuCategories];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setMenuCategories(copy);
  };

  const handleCommitRenameCategory = (oldName: string) => {
    const nextName = renamingVal.trim();
    if (!nextName || nextName === oldName) {
      setRenamingCat(null);
      return;
    }
    setMenuCategories(menuCategories.map((c) => (c === oldName ? nextName : c)));
    // Keep existing House Menu items synced to the renamed category
    for (const item of data.catalog) {
      if (
        item.category === 'cafe-menu' &&
        item.subcategory.trim().toLowerCase() === oldName.toLowerCase()
      ) {
        upsertCatalogItem({ ...item, subcategory: nextName });
      }
    }
    setRenamingCat(null);
  };

  const handleDeleteMenuCategory = (catName: string) => {
    setMenuCategories(menuCategories.filter((c) => c !== catName));
  };

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.catalog]
      .sort((a, b) => a.order - b.order)
      .filter((item) => (filterCat === 'all' ? true : item.category === filterCat))
      .filter((item) =>
        !q
          ? true
          : item.name.toLowerCase().includes(q) ||
            item.subcategory.toLowerCase().includes(q) ||
            item.notes.toLowerCase().includes(q)
      );
  }, [data.catalog, filterCat, search]);

  const handleNew = () => {
    const defaultCategory = filterCat === 'all' ? 'cafe-menu' : filterCat;
    setEditing({
      id: createId('cat'),
      name: '',
      category: defaultCategory,
      subcategory: defaultCategory === 'cafe-menu' ? menuCategories[0] || '' : '',
      priceNpr: 320,
      unitLabel: 'Per Serving',
      description: '',
      notes: '',
      availabilityLabel: '',
      imageUrl: '',
      available: true,
      order: data.catalog.length + 1,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const trimmedSub = editing.subcategory.trim();
    // Auto-add newly typed House Menu category if it isn't in menuCategories yet
    if (
      editing.category === 'cafe-menu' &&
      trimmedSub &&
      !menuCategories.some((c) => c.toLowerCase() === trimmedSub.toLowerCase())
    ) {
      setMenuCategories([...menuCategories, trimmedSub]);
    }
    upsertCatalogItem({
      ...editing,
      name: editing.name.trim(),
      unitLabel: editing.unitLabel.trim(),
      subcategory: trimmedSub,
      description: editing.description.trim(),
      notes: editing.notes.trim(),
      availabilityLabel: editing.availabilityLabel.trim(),
      priceNpr: Math.max(0, Number(editing.priceNpr) || 0),
    });
    setEditing(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadNote('Compressing photo...');
    try {
      const res = await optimizeImageFile(file, 'card');
      setEditing({ ...editing, imageUrl: res.url });
      setUploadNote(res.summary);
    } catch {
      setUploadNote('Could not optimize photo.');
    }
    e.target.value = '';
  };

  const commitInlinePrice = (item: CatalogItem) => {
    const parsed = Number(inlinePriceVal);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      upsertCatalogItem({ ...item, priceNpr: parsed });
    }
    setInlinePriceId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">House Menu, Categories &amp; Pricing</h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Organize your House Menu by editable categories (Espresso Drinks, Brew, Pastry, Cookies, etc.) and manage pricing across all pages.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Item</span>
        </button>
      </div>

      {/* Editable House Menu Categories Manager */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#07503F]" />
            <div>
              <h3 className="text-sm font-semibold text-[#171412]">
                Editable House Menu Categories ({menuCategories.length})
              </h3>
              <p className="text-[11px] text-[#6B635B]">
                House Menu items are itemized and grouped in this exact order on the storefront (e.g. Espresso Drinks, Brew, Pastry, Cookies).
              </p>
            </div>
          </div>

          <form onSubmit={handleAddMenuCategory} className="flex items-center gap-2">
            <input
              type="text"
              value={newMenuCategory}
              onChange={(e) => setNewMenuCategory(e.target.value)}
              placeholder="New category (e.g. Cold Drinks)"
              className="w-48 sm:w-56 px-3 py-1.5 text-xs bg-[#FAFAF8] border border-[#DCD6CC] rounded-md focus:bg-white focus:outline-none focus:border-[#07503F]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#07503F] hover:opacity-90 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {menuCategories.length === 0 ? (
          <p className="text-xs text-[#6B635B]">
            No House Menu categories added yet. Add categories like Espresso Drinks, Brew, Pastry, or Cookies above.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {menuCategories.map((cat, idx) => {
              const count = data.catalog.filter(
                (i) =>
                  i.category === 'cafe-menu' &&
                  i.subcategory.trim().toLowerCase() === cat.toLowerCase()
              ).length;
              const isRenaming = renamingCat === cat;

              return (
                <div
                  key={cat}
                  className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FAFAF8] border border-[#E6E2DA] rounded-md"
                >
                  {isRenaming ? (
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <input
                        type="text"
                        autoFocus
                        value={renamingVal}
                        onChange={(e) => setRenamingVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommitRenameCategory(cat);
                          }
                          if (e.key === 'Escape') setRenamingCat(null);
                        }}
                        className="flex-1 min-w-0 px-2 py-1 text-xs bg-white border border-[#07503F] rounded"
                      />
                      <button
                        type="button"
                        onClick={() => handleCommitRenameCategory(cat)}
                        aria-label="Save category name"
                        className="p-1 text-[#07503F] hover:bg-[#E6EEE5] rounded cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingCat(null)}
                        aria-label="Cancel rename"
                        className="p-1 text-[#6B635B] hover:text-[#171412] rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-[#171412] truncate block">
                          {cat}
                        </span>
                        <span className="font-mono text-[10px] text-[#6B635B] tabular-nums">
                          {count} {count === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveMenuCategory(idx, -1)}
                          aria-label="Move category up"
                          className="p-1 text-[#6B635B] hover:text-[#171412] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === menuCategories.length - 1}
                          onClick={() => handleMoveMenuCategory(idx, 1)}
                          aria-label="Move category down"
                          className="p-1 text-[#6B635B] hover:text-[#171412] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingCat(cat);
                            setRenamingVal(cat);
                          }}
                          aria-label="Rename category"
                          className="p-1 text-[#6B635B] hover:text-[#07503F] cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMenuCategory(cat)}
                          aria-label="Delete category"
                          className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* House Menu Price Font Size & Styling Panel */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-[#07503F]" />
            <div>
              <h3 className="text-sm font-semibold text-[#171412]">
                House Menu Price Typography &amp; Styling
              </h3>
              <p className="text-[11px] text-[#6B635B]">
                Customize font size, bold, italic, and custom color for prices displayed on the House Menu.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              updatePriceStyle({
                fontSizePx: 16,
                bold: true,
                italic: false,
                color: '',
              })
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#5C554E] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Style</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="flex items-center justify-between text-xs font-medium text-[#2A2521] mb-1.5">
              <span>Price Font Size</span>
              <span className="font-mono text-[#07503F] tabular-nums">
                {priceStyle.fontSizePx}px
              </span>
            </label>
            <input
              type="range"
              min={12}
              max={28}
              step={1}
              value={priceStyle.fontSizePx}
              onChange={(e) => updatePriceStyle({ fontSizePx: Number(e.target.value) })}
              className="w-full accent-[#07503F] cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1.5">
              Weight &amp; Style
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updatePriceStyle({ bold: !priceStyle.bold })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                  priceStyle.bold
                    ? 'bg-[#171412] text-white border-[#171412]'
                    : 'bg-[#FAFAF8] text-[#5C554E] border-[#DCD6CC] hover:border-[#171412]'
                }`}
              >
                <Bold className="w-3.5 h-3.5" />
                <span>Bold</span>
              </button>
              <button
                type="button"
                onClick={() => updatePriceStyle({ italic: !priceStyle.italic })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium italic rounded-md border transition-colors cursor-pointer ${
                  priceStyle.italic
                    ? 'bg-[#171412] text-white border-[#171412]'
                    : 'bg-[#FAFAF8] text-[#5C554E] border-[#DCD6CC] hover:border-[#171412]'
                }`}
              >
                <Italic className="w-3.5 h-3.5" />
                <span>Italic</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1.5">
              Price Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick price text color"
                value={priceStyle.color || data.settings.theme.textColor || '#131509'}
                onChange={(e) => updatePriceStyle({ color: e.target.value })}
                className="w-9 h-8 p-0.5 border border-[#DCD6CC] rounded bg-white cursor-pointer"
              />
              <input
                type="text"
                value={priceStyle.color}
                onChange={(e) => updatePriceStyle({ color: e.target.value })}
                placeholder="Theme default"
                className="w-28 px-2.5 py-1.5 text-xs font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
              {priceStyle.color && (
                <button
                  type="button"
                  onClick={() => updatePriceStyle({ color: '' })}
                  className="text-[11px] text-[#6B635B] hover:text-[#171412] underline cursor-pointer"
                >
                  Auto
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-[#6B635B] mb-1.5">Live Menu Preview</div>
            <div className="px-3.5 py-2.5 rounded-md border border-[#E6E2DA] bg-[#FAFAF8] flex items-baseline justify-between gap-3">
              <span className="text-xs font-medium text-[#171412] truncate">V60 Hand-Brew</span>
              <span
                className="font-mono tabular-nums whitespace-nowrap"
                style={{
                  fontSize: `${priceStyle.fontSizePx}px`,
                  fontWeight: priceStyle.bold ? 700 : 400,
                  fontStyle: priceStyle.italic ? 'italic' : 'normal',
                  color: priceStyle.color || data.settings.theme.textColor,
                }}
              >
                NPR 320
              </span>
            </div>
          </div>
        </div>
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-4 border-b border-[#EFECE6]">
            <h3 className="text-sm font-semibold text-[#171412]">
              {data.catalog.some((c) => c.id === editing.id) ? 'Edit Item' : 'New Catalog Item'}
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171412] cursor-pointer">
              <input
                type="checkbox"
                checked={editing.available}
                onChange={(e) => setEditing({ ...editing, available: e.target.checked })}
                className="accent-[#7A4924]"
              />
              <span>Published</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Title <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="e.g. Iced Spanish Latte"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Page Section</label>
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value as CatalogCategory })
                }
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              >
                {(Object.keys(CATEGORY_LABELS) as CatalogCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Menu Category{' '}
                <span className="text-[#8A8177] font-normal">
                  (groups items on House Menu — e.g. Espresso Drinks, Brew, Pastry, Cookies)
                </span>
              </label>
              <input
                type="text"
                list="house-menu-category-options"
                value={editing.subcategory}
                onChange={(e) => setEditing({ ...editing, subcategory: e.target.value })}
                placeholder="Select or type a category (e.g. Cookies, Pastry, Brew)"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
              <datalist id="house-menu-category-options">
                {menuCategories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              {editing.category === 'cafe-menu' && menuCategories.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {menuCategories.map((cat) => {
                    const selected =
                      editing.subcategory.trim().toLowerCase() === cat.toLowerCase();
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setEditing({ ...editing, subcategory: cat })}
                        className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                          selected
                            ? 'bg-[#07503F] text-white border-[#07503F]'
                            : 'bg-white text-[#5C554E] border-[#DCD6CC] hover:border-[#07503F]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Price (NPR) <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="number"
                min={0}
                required
                value={editing.priceNpr}
                onChange={(e) => setEditing({ ...editing, priceNpr: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Unit / Serving Size <span className="text-[#8A8177] font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={editing.unitLabel}
                onChange={(e) => setEditing({ ...editing, unitLabel: e.target.value })}
                placeholder="e.g. Per Cup, Double Shot, 250g Bag"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Availability Label <span className="text-[#8A8177] font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={editing.availabilityLabel}
                onChange={(e) => setEditing({ ...editing, availabilityLabel: e.target.value })}
                placeholder="e.g. Daily, Seasonal"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Description{' '}
                <span className="text-[#8A8177] font-normal">
                  (optional — shown in small text under the title)
                </span>
              </label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Optional short description shown beneath the item title on the menu"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                Tasting Notes / Highlights <span className="text-[#8A8177] font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={editing.notes}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                placeholder="e.g. Caramel · Hazelnut · Smooth finish"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Reference Photo</label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={editing.imageUrl}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DCD6CC] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload &amp; Compress</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
              {uploadNote && (
                <p className="text-xs font-medium text-[#07503F] mt-1.5">{uploadNote}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 text-xs font-medium text-[#5C554E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer"
            >
              Save Item
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
              {(['all', 'cafe-menu', 'beans', 'training', 'baking', 'events', 'equipment'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      filterCat === cat
                        ? 'bg-white text-[#171412] shadow-xs'
                        : 'text-[#5C554E] hover:text-[#171412]'
                    }`}
                  >
                    {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
                  </button>
                )
              )}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#7D746A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded-md"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E6E2DA] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E6E2DA] text-[11px] font-semibold text-[#6B635B] bg-[#FAFAF8]">
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Price (NPR)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-sm">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFAF8]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-9 rounded overflow-hidden bg-[#F2F1ED] border border-[#E6E2DA] shrink-0">
                          <MediaRenderer
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-[#171412] truncate max-w-[240px]">
                            {item.name}
                          </div>
                          <div className="text-xs text-[#6B635B] truncate max-w-[240px]">
                            {item.unitLabel}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5C554E]">
                      {[CATEGORY_LABELS[item.category], item.subcategory].filter(Boolean).join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {inlinePriceId === item.id ? (
                        <input
                          type="number"
                          min={0}
                          autoFocus
                          value={inlinePriceVal}
                          onChange={(e) => setInlinePriceVal(e.target.value)}
                          onBlur={() => commitInlinePrice(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlinePrice(item);
                            if (e.key === 'Escape') setInlinePriceId(null);
                          }}
                          className="w-24 px-2 py-1 text-right text-xs font-mono tabular-nums border border-[#7A4924] rounded bg-white focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setInlinePriceId(item.id);
                            setInlinePriceVal(String(item.priceNpr));
                          }}
                          className="font-mono text-xs font-medium text-[#171412] tabular-nums hover:text-[#7A4924] underline decoration-dotted underline-offset-4 cursor-pointer"
                        >
                          {formatNpr(item.priceNpr)}
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={item.available ? 'text-[#1E352B] font-medium' : 'text-[#9B9186]'}>
                        {item.available ? 'Published' : 'Hidden'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => upsertCatalogItem({ ...item, available: !item.available })}
                          aria-label="Toggle status"
                          className="p-1.5 text-[#5C554E] hover:text-[#171412] cursor-pointer"
                        >
                          {item.available ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(item)}
                          className="px-2.5 py-1 text-xs font-medium text-[#171412] border border-[#DCD6CC] rounded cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCatalogItem(item.id)}
                          aria-label="Delete item"
                          className="p-1.5 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
