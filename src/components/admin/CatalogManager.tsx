import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, Search, Trash2, Upload } from 'lucide-react';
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
  const { data, upsertCatalogItem, deleteCatalogItem } = useCms();
  const [filterCat, setFilterCat] = useState<'all' | CatalogCategory>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState('');
  const [uploadNote, setUploadNote] = useState('');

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
    setEditing({
      id: createId('cat'),
      name: '',
      category: filterCat === 'all' ? 'cafe-menu' : filterCat,
      subcategory: '',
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
    upsertCatalogItem({
      ...editing,
      name: editing.name.trim(),
      unitLabel: editing.unitLabel.trim(),
      subcategory: editing.subcategory.trim(),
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
          <h2 className="text-lg font-semibold text-[#171412]">Menu, Beans &amp; Course Pricing</h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Items appear on their dedicated subpages (Café, Roastery, Training Center, Baking Academy, Events &amp; Workshops). Click any NPR price to edit inline.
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
                Menu Category <span className="text-[#8A8177] font-normal">(optional — shown inline on menu)</span>
              </label>
              <input
                type="text"
                value={editing.subcategory}
                onChange={(e) => setEditing({ ...editing, subcategory: e.target.value })}
                placeholder="e.g. Espresso Bar, Filter Bar, Cold Brew"
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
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
                Description <span className="text-[#8A8177] font-normal">(optional — shown in small text under the title)</span>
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
