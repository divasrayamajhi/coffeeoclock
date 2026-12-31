import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { ProductItem } from '../../types/cms';
import { buildProductWhatsAppHref, createId } from '../../utils/mediaUtils';
import { optimizeImageFile } from '../../utils/mediaOptimizer';
import { MediaRenderer } from '../MediaRenderer';

interface ProductsManagerProps {
  onPreviewProducts: () => void;
}

export function ProductsManager({ onPreviewProducts }: ProductsManagerProps) {
  const { data, upsertProduct, deleteProduct, setProducts } = useCms();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [uploadNote, setUploadNote] = useState('');

  const sortedProducts = useMemo(
    () => [...(data.products || [])].sort((a, b) => a.order - b.order),
    [data.products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedProducts;
    return sortedProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [sortedProducts, search]);

  const handleNew = () => {
    setUploadNote('');
    setEditing({
      id: createId('prod'),
      name: '',
      category: '',
      description: '',
      imageUrl: data.media.find((m) => m.type === 'photo')?.url || '',
      whatsappButtonLabel: 'Enquire on WhatsApp',
      whatsappMessage: '',
      whatsappPhoneOverride: '',
      published: true,
      order: sortedProducts.length + 1,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanName = editing.name.trim();
    upsertProduct({
      ...editing,
      name: cleanName,
      category: editing.category.trim(),
      description: editing.description.trim(),
      whatsappButtonLabel: editing.whatsappButtonLabel.trim() || 'Enquire on WhatsApp',
      whatsappMessage:
        editing.whatsappMessage.trim() ||
        `Hello ${data.settings.brandName}! I would like to enquire about ${cleanName}.`,
      whatsappPhoneOverride: editing.whatsappPhoneOverride?.trim() || '',
    });
    setEditing(null);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadNote('Compressing product photo...');
    try {
      const res = await optimizeImageFile(file, 'card');
      setEditing({ ...editing, imageUrl: res.url });
      setUploadNote(res.summary);
    } catch (err) {
      setUploadNote(err instanceof Error ? err.message : 'Could not optimize photo.');
    }
    e.target.value = '';
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= sortedProducts.length) return;
    const copy = [...sortedProducts];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setProducts(copy);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">
            Products Showcase (No Price · WhatsApp Enquire)
          </h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Manage product cards displayed on <code className="font-mono">/products</code>. Prices are intentionally hidden—every card includes an editable WhatsApp Enquire button.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPreviewProducts}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#171412] bg-white border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open /products</span>
          </button>
          {!editing && (
            <button
              type="button"
              onClick={handleNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#EFECE6]">
              <h3 className="text-sm font-semibold text-[#171412]">
                {sortedProducts.some((p) => p.id === editing.id) ? 'Edit Product' : 'New Product'}
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171412] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.published}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                  className="accent-[#07503F]"
                />
                <span>Published</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Product Name <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Gulmi Highland Washed Arabica"
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Category Label <span className="text-[#8A8177] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  placeholder="e.g. Single-Origin Beans, Brew Gear"
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Product Description
                </label>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  placeholder="Describe origin, flavor notes, materials, or packaging options..."
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Product Photo (4:3 recommended)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={editing.imageUrl}
                    onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                    placeholder="Image URL or upload"
                    className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DCD6CC] rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImage}
                      className="hidden"
                    />
                  </label>
                </div>
                {uploadNote && (
                  <p className="text-xs font-medium text-[#07503F] mt-1.5">{uploadNote}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  WhatsApp Button Label
                </label>
                <input
                  type="text"
                  value={editing.whatsappButtonLabel}
                  onChange={(e) =>
                    setEditing({ ...editing, whatsappButtonLabel: e.target.value })
                  }
                  placeholder="Enquire on WhatsApp"
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  WhatsApp Phone Override{' '}
                  <span className="text-[#8A8177] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={editing.whatsappPhoneOverride || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, whatsappPhoneOverride: e.target.value })
                  }
                  placeholder={`Default: ${data.settings.whatsapp.phoneNumber}`}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Prefilled WhatsApp Enquiry Message
                </label>
                <textarea
                  rows={2}
                  value={editing.whatsappMessage}
                  onChange={(e) => setEditing({ ...editing, whatsappMessage: e.target.value })}
                  placeholder="Hello! I would like to enquire about this product..."
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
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
                className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </form>

          {/* Live Card Preview */}
          <div className="lg:col-span-5 bg-white border border-[#E6E2DA] rounded-lg p-5 space-y-3">
            <div className="text-xs font-semibold text-[#171412]">
              Live Product Card Preview (No Price)
            </div>
            <article className="overflow-hidden border border-black/10 rounded-xl bg-[#FAFAF8]">
              <div className="aspect-[4/3] bg-black/5 overflow-hidden">
                <MediaRenderer
                  src={editing.imageUrl}
                  alt={editing.name || 'Product preview'}
                  mediaType="image"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                {editing.category?.trim() && (
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#07503F] mb-1">
                    {editing.category}
                  </p>
                )}
                <h4 className="font-editorial text-xl font-medium text-[#171412]">
                  {editing.name || 'Product Name'}
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-[#5C554E]">
                  {editing.description || 'Product description appears cleanly here.'}
                </p>
                <div className="mt-4 pt-3 border-t border-black/8">
                  <a
                    href={buildProductWhatsAppHref(
                      editing.name || 'Product',
                      editing.whatsappMessage,
                      data.settings.whatsapp,
                      editing.whatsappPhoneOverride
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-full bg-[#128C7E]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{editing.whatsappButtonLabel || 'Enquire on WhatsApp'}</span>
                  </a>
                </div>
              </div>
            </article>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#6B635B]">
              {sortedProducts.filter((p) => p.published).length} published of {sortedProducts.length}{' '}
              products
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#7D746A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded-md"
              />
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E6E2DA] rounded-lg p-8 text-center text-xs text-[#6B635B]">
              No products found. Click <strong>Add Product</strong> to create your first product card.
            </div>
          ) : (
            <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
              {filteredProducts.map((product) => {
                const idx = sortedProducts.findIndex((p) => p.id === product.id);
                return (
                  <div
                    key={product.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAF8]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-16 h-12 rounded overflow-hidden bg-[#F2F1ED] border border-[#E6E2DA] shrink-0">
                        <MediaRenderer
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-[#6B635B]">
                          {product.category && (
                            <span className="text-[#07503F] font-medium">{product.category}</span>
                          )}
                          <span className={product.published ? 'text-[#1E352B]' : 'text-[#9B9186]'}>
                            · {product.published ? 'Published' : 'Hidden'}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-[#171412] truncate">
                          {product.name}
                        </h3>
                        <p className="text-xs text-[#5C554E] line-clamp-1 mt-0.5">
                          {product.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!search.trim() && (
                        <>
                          <button
                            type="button"
                            disabled={idx <= 0}
                            onClick={() => handleMove(idx, -1)}
                            aria-label="Move product up"
                            className="p-1.5 text-[#5C554E] hover:text-[#171412] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sortedProducts.length - 1}
                            onClick={() => handleMove(idx, 1)}
                            aria-label="Move product down"
                            className="p-1.5 text-[#5C554E] hover:text-[#171412] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          upsertProduct({ ...product, published: !product.published })
                        }
                        aria-label="Toggle visibility"
                        className="p-1.5 text-[#5C554E] hover:text-[#171412] cursor-pointer"
                      >
                        {product.published ? (
                          <Eye className="w-4 h-4" />
                        ) : (
                          <EyeOff className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadNote('');
                          setEditing(product);
                        }}
                        className="px-2.5 py-1 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(product.id)}
                        aria-label="Delete product"
                        className="p-1.5 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
