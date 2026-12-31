import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  FileText,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  CatalogCategory,
  CmsPage,
  EventPdfDocument,
  MediaAsset,
  PageBlock,
  PageBlockType,
  PageLayoutTemplate,
} from '../../types/cms';
import { createId } from '../../utils/mediaUtils';
import {
  optimizeImageFile,
  optimizePdfFile,
  optimizeVideoFile,
} from '../../utils/mediaOptimizer';

interface PagesManagerProps {
  onPreviewPage: (slug: string) => void;
}

const LAYOUT_LABELS: Record<PageLayoutTemplate, string> = {
  'menu-atelier': 'Menu Atelier (Panoramic Editorial + Menu Ledger)',
  'dark-roastery': 'Dark Roastery (Full-Bleed Espresso Canvas)',
  'academy-studio': 'Academy Studio (Warm Stone Split Header)',
  'editorial-magazine': 'Editorial Magazine (Centered Essay + Frame)',
  'contact-minimal': 'Contact Atelier (Minimal Address Grid + Forms)',
};

const BLOCK_TYPE_LABELS: Record<PageBlockType, string> = {
  'text-media': 'Text & Media Spread',
  'editorial-prose': 'Editorial Essay & Quote',
  'menu-pricing': 'Menu / Pricing Sheet',
  'products-grid': 'Products Cards Grid (No Price · WhatsApp)',
  'events-grid': 'Individual Events & Workshops Grid',
  carousel: 'Photo & Video Carousel',
  'media-gallery': 'Media Gallery',
  'pdf-viewer': 'PDF Viewer (View Only)',
  'form-embed': 'Email-Routed Form',
};

export function PagesManager({ onPreviewPage }: PagesManagerProps) {
  const { data, upsertPage, deletePage, setNavigation } = useCms();
  const [editing, setEditing] = useState<CmsPage | null>(null);
  const [addToNavOnCreate, setAddToNavOnCreate] = useState(true);
  const [uploadNote, setUploadNote] = useState('');
  const [pdfUploadStatus, setPdfUploadStatus] = useState<Record<string, string>>({});

  const isExisting = editing ? data.pages.some((p) => p.id === editing.id) : false;

  const handleNewPage = () => {
    setAddToNavOnCreate(true);
    setEditing({
      id: createId('page'),
      slug: '/new-page',
      title: 'New Custom Page',
      eyebrow: 'Coffee O’Clock Nepal',
      intro: 'Introduce this page with a concise editorial summary.',
      layout: 'editorial-magazine',
      heroMediaType: 'image',
      heroMediaUrl: data.media.find((m) => m.type === 'photo')?.url || '',
      published: true,
      blocks: [
        {
          id: createId('blk'),
          type: 'text-media',
          eyebrow: 'Feature',
          heading: 'Custom section heading',
          body: 'Write your story, craft notes, or program details here.',
          mediaType: 'image',
          mediaUrl: data.media.find((m) => m.type === 'photo')?.url || '',
          alignment: 'right',
        },
      ],
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanSlug = (editing.slug.startsWith('/') ? editing.slug : `/${editing.slug}`)
      .toLowerCase()
      .replace(/\s+/g, '-');
    const savedPage = { ...editing, slug: cleanSlug };
    upsertPage(savedPage);

    if (!isExisting && addToNavOnCreate) {
      const alreadyInNav = data.navigation.some((n) => n.target === cleanSlug);
      if (!alreadyInNav) {
        setNavigation([
          ...data.navigation,
          {
            id: createId('nav'),
            label: savedPage.title,
            target: cleanSlug,
            visible: true,
            order: data.navigation.length + 1,
          },
        ]);
      }
    }
    setEditing(null);
  };

  const handleAddBlock = (type: PageBlockType) => {
    if (!editing) return;
    const defaultPhoto = data.media.find((m) => m.type === 'photo')?.url || '';
    const newBlock: PageBlock = {
      id: createId('blk'),
      type,
      eyebrow: 'Section',
      heading:
        type === 'menu-pricing'
          ? 'Menu & Pricing'
          : type === 'products-grid'
          ? 'Our Products'
          : type === 'events-grid'
          ? 'Individual Events & Workshops'
          : type === 'media-gallery'
          ? 'Gallery'
          : type === 'pdf-viewer'
          ? 'Document Viewer'
          : type === 'form-embed'
          ? 'Inquire With Us'
          : type === 'carousel'
          ? 'Visual Highlights'
          : 'Editorial Heading',
      body:
        type === 'text-media' ||
        type === 'editorial-prose' ||
        type === 'menu-pricing' ||
        type === 'products-grid' ||
        type === 'events-grid' ||
        type === 'pdf-viewer'
          ? type === 'pdf-viewer'
            ? 'Browse the document directly on this page (view-only).'
            : type === 'products-grid'
            ? 'Browse our curated offerings and enquire directly on WhatsApp.'
            : 'Add descriptive prose for this section.'
          : undefined,
      mediaType: type === 'text-media' ? 'image' : undefined,
      mediaUrl: type === 'text-media' ? defaultPhoto : undefined,
      alignment: type === 'text-media' ? 'right' : undefined,
      catalogCategory: type === 'menu-pricing' ? 'cafe-menu' : undefined,
      galleryTopic: type === 'media-gallery' ? 'all' : undefined,
      formId: type === 'form-embed' ? data.forms[0]?.id : undefined,
      pdfDocuments: type === 'pdf-viewer' ? [] : undefined,
      slides:
        type === 'carousel'
          ? [
              {
                id: createId('sl'),
                title: 'Highlight Slide',
                subtitle: 'Describe this photograph or video.',
                mediaType: 'image',
                mediaUrl: defaultPhoto,
              },
            ]
          : undefined,
    };
    setEditing({ ...editing, blocks: [...editing.blocks, newBlock] });
  };

  const handleUpdateBlock = (id: string, patch: Partial<PageBlock>) => {
    if (!editing) return;
    setEditing({
      ...editing,
      blocks: editing.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    });
  };

  const handleMoveBlock = (index: number, dir: -1 | 1) => {
    if (!editing) return;
    const next = index + dir;
    if (next < 0 || next >= editing.blocks.length) return;
    const copy = [...editing.blocks];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setEditing({ ...editing, blocks: copy });
  };

  const handleRemoveBlock = (id: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      blocks: editing.blocks.filter((b) => b.id !== id),
    });
  };

  const handleUploadBlockPdf = async (
    blockId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setPdfUploadStatus((prev) => ({ ...prev, [blockId]: 'Uploading PDF to cloud...' }));
    try {
      const res = await optimizePdfFile(file);
      const doc: EventPdfDocument = {
        id: createId('pdf'),
        title: file.name.replace(/\.pdf$/i, ''),
        description: '',
        fileName: file.name,
        fileUrl: res.url,
        fileSizeLabel: res.sizeLabel,
      };
      setEditing((curr) => {
        if (!curr) return curr;
        return {
          ...curr,
          blocks: curr.blocks.map((b) =>
            b.id === blockId
              ? { ...b, pdfDocuments: [...(b.pdfDocuments || []), doc] }
              : b
          ),
        };
      });
      setPdfUploadStatus((prev) => ({ ...prev, [blockId]: res.summary }));
    } catch (err) {
      setPdfUploadStatus((prev) => ({
        ...prev,
        [blockId]: err instanceof Error ? err.message : 'Could not upload PDF (max 25 MB).',
      }));
    }
    e.target.value = '';
  };

  const handleAddPdfLink = (blockId: string) => {
    if (!editing) return;
    const doc: EventPdfDocument = {
      id: createId('pdf'),
      title: 'Document Title',
      description: '',
      fileName: 'document.pdf',
      fileUrl: '',
    };
    setEditing({
      ...editing,
      blocks: editing.blocks.map((b) =>
        b.id === blockId ? { ...b, pdfDocuments: [...(b.pdfDocuments || []), doc] } : b
      ),
    });
  };

  const handleUpdatePdfDoc = (
    blockId: string,
    docId: string,
    patch: Partial<EventPdfDocument>
  ) => {
    if (!editing) return;
    setEditing({
      ...editing,
      blocks: editing.blocks.map((b) =>
        b.id === blockId
          ? {
              ...b,
              pdfDocuments: (b.pdfDocuments || []).map((d) =>
                d.id === docId ? { ...d, ...patch } : d
              ),
            }
          : b
      ),
    });
  };

  const handleRemovePdfDoc = (blockId: string, docId: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      blocks: editing.blocks.map((b) =>
        b.id === blockId
          ? {
              ...b,
              pdfDocuments: (b.pdfDocuments || []).filter((d) => d.id !== docId),
            }
          : b
      ),
    });
  };

  const handleUploadHeroImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadNote('Optimizing header media...');
    try {
      if (editing.heroMediaType === 'video' || file.type.startsWith('video/')) {
        const res = await optimizeVideoFile(file);
        setEditing({ ...editing, heroMediaUrl: res.url });
        setUploadNote(res.summary);
      } else {
        const res = await optimizeImageFile(file, 'hero');
        setEditing({ ...editing, heroMediaUrl: res.url });
        setUploadNote(res.summary);
      }
    } catch (err) {
      setUploadNote(
        err instanceof Error ? err.message : 'Could not optimize uploaded file (max 25 MB).'
      );
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">Pages &amp; Custom Layouts</h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Create unlimited multi-page routes, pick a unique visual layout for each page, and compose modular content blocks.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={handleNewPage}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Page</span>
          </button>
        )}
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFECE6]">
            <h3 className="text-sm font-semibold text-[#171412]">
              {isExisting ? `Edit Page: ${editing.title}` : 'Create New Page'}
            </h3>
            <div className="flex items-center gap-5 text-xs">
              {!isExisting && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addToNavOnCreate}
                    onChange={(e) => setAddToNavOnCreate(e.target.checked)}
                    className="accent-[#7A4924]"
                  />
                  <span>Add to top navigation menu</span>
                </label>
              )}
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.published}
                  onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                  className="accent-[#7A4924]"
                />
                <span>Published</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Page Title</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#7A4924]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">URL Slug</label>
              <input
                type="text"
                required
                value={editing.slug}
                onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                placeholder="/events"
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#7A4924]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Unique Page Layout Template</label>
              <select
                value={editing.layout}
                onChange={(e) =>
                  setEditing({ ...editing, layout: e.target.value as PageLayoutTemplate })
                }
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              >
                {(Object.keys(LAYOUT_LABELS) as PageLayoutTemplate[]).map((tpl) => (
                  <option key={tpl} value={tpl}>
                    {LAYOUT_LABELS[tpl]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Eyebrow Label</label>
              <input
                type="text"
                value={editing.eyebrow}
                onChange={(e) => setEditing({ ...editing, eyebrow: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Intro Summary</label>
              <textarea
                rows={2}
                value={editing.intro}
                onChange={(e) => setEditing({ ...editing, intro: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Page Header Media Type</label>
              <select
                value={editing.heroMediaType}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    heroMediaType: e.target.value as 'video' | 'image' | 'carousel',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              >
                <option value="image">Image</option>
                <option value="video">Video (YouTube / Vimeo / MP4)</option>
                <option value="carousel">Carousel</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Header Media URL / Upload</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editing.heroMediaUrl}
                  onChange={(e) => setEditing({ ...editing, heroMediaUrl: e.target.value })}
                  className="flex-1 px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-[#DCD6CC] rounded-md cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept={editing.heroMediaType === 'video' ? 'video/*' : 'image/*'}
                    onChange={handleUploadHeroImage}
                    className="hidden"
                  />
                </label>
              </div>
              {uploadNote && (
                <p className="text-xs font-medium text-[#07503F] mt-1.5">{uploadNote}</p>
              )}
            </div>
          </div>

          {/* Modular Page Content Blocks */}
          <div className="pt-5 border-t border-[#EFECE6] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-semibold text-[#171412]">
                  Page Content Blocks ({editing.blocks.length})
                </h4>
                <p className="text-[11px] text-[#6B635B]">
                  Compose unique sections on this page by stacking and reordering blocks below.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(BLOCK_TYPE_LABELS) as PageBlockType[]).map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => handleAddBlock(bt)}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#7A4924] hover:text-[#7A4924] rounded cursor-pointer"
                  >
                    + {BLOCK_TYPE_LABELS[bt]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {editing.blocks.map((block, idx) => (
                <div
                  key={block.id}
                  className="p-4 border border-[#E6E2DA] rounded-md bg-[#FAFAF8] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6E2DA]">
                    <div className="text-xs font-semibold text-[#171412]">
                      <span className="font-mono text-[#7A4924] mr-2">0{idx + 1}</span>
                      {BLOCK_TYPE_LABELS[block.type]}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveBlock(idx, -1)}
                        className="p-1 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                        aria-label="Move block up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === editing.blocks.length - 1}
                        onClick={() => handleMoveBlock(idx, 1)}
                        className="p-1 text-[#5C554E] disabled:opacity-30 cursor-pointer"
                        aria-label="Move block down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveBlock(block.id)}
                        className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                        aria-label="Remove block"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">Eyebrow</label>
                      <input
                        type="text"
                        value={block.eyebrow || ''}
                        onChange={(e) => handleUpdateBlock(block.id, { eyebrow: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6B635B] mb-0.5">Block Heading</label>
                      <input
                        type="text"
                        value={block.heading}
                        onChange={(e) => handleUpdateBlock(block.id, { heading: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                      />
                    </div>

                    {(block.type === 'text-media' ||
                      block.type === 'editorial-prose' ||
                      block.type === 'menu-pricing' ||
                      block.type === 'products-grid' ||
                      block.type === 'events-grid' ||
                      block.type === 'pdf-viewer') && (
                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-[#6B635B] mb-0.5">Body Copy</label>
                        <textarea
                          rows={2}
                          value={block.body || ''}
                          onChange={(e) => handleUpdateBlock(block.id, { body: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        />
                      </div>
                    )}

                    {block.type === 'editorial-prose' && (
                      <div className="md:col-span-2">
                        <label className="block text-[11px] text-[#6B635B] mb-0.5">Pull Quote (optional)</label>
                        <input
                          type="text"
                          value={block.quote || ''}
                          onChange={(e) => handleUpdateBlock(block.id, { quote: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        />
                      </div>
                    )}

                    {block.type === 'text-media' && (
                      <>
                        <div>
                          <label className="block text-[11px] text-[#6B635B] mb-0.5">Layout Alignment</label>
                          <select
                            value={block.alignment || 'right'}
                            onChange={(e) =>
                              handleUpdateBlock(block.id, {
                                alignment: e.target.value as 'left' | 'right' | 'full',
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                          >
                            <option value="right">Media Right</option>
                            <option value="left">Media Left</option>
                            <option value="full">Full-Width Panoramic</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#6B635B] mb-0.5">Media URL (Photo or Video)</label>
                          <input
                            type="text"
                            value={block.mediaUrl || ''}
                            onChange={(e) => handleUpdateBlock(block.id, { mediaUrl: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                          />
                        </div>
                      </>
                    )}

                    {block.type === 'menu-pricing' && (
                      <div>
                        <label className="block text-[11px] text-[#6B635B] mb-0.5">
                          Catalog Category to Display
                        </label>
                        <select
                          value={block.catalogCategory || 'all'}
                          onChange={(e) =>
                            handleUpdateBlock(block.id, {
                              catalogCategory: e.target.value as CatalogCategory | 'all',
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        >
                          <option value="cafe-menu">Café Menu</option>
                          <option value="beans">Roastery Coffee Beans</option>
                          <option value="training">Barista Training Courses</option>
                          <option value="baking">Baking Academy Programs</option>
                          <option value="events">Events &amp; Workshops</option>
                          <option value="equipment">Brew Equipment</option>
                          <option value="all">All Catalog Items</option>
                        </select>
                      </div>
                    )}

                    {block.type === 'media-gallery' && (
                      <div>
                        <label className="block text-[11px] text-[#6B635B] mb-0.5">Gallery Topic Filter</label>
                        <select
                          value={block.galleryTopic || 'all'}
                          onChange={(e) =>
                            handleUpdateBlock(block.id, {
                              galleryTopic: e.target.value as 'all' | MediaAsset['category'],
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        >
                          <option value="all">All Photos &amp; Videos</option>
                          <option value="cafe">Café</option>
                          <option value="roastery">Roastery</option>
                          <option value="training">Training Center</option>
                          <option value="baking">Baking Academy</option>
                          <option value="events">Events &amp; Workshops</option>
                        </select>
                      </div>
                    )}

                    {block.type === 'pdf-viewer' && (
                      <div className="md:col-span-2 space-y-3 pt-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[#6B635B]">
                            Rendered inline in a view-only PDF viewer (download &amp; print disabled · max 25 MB per file).
                          </span>
                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#07503F] hover:opacity-90 rounded cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>Upload PDF</span>
                              <input
                                type="file"
                                accept="application/pdf,.pdf"
                                onChange={(e) => void handleUploadBlockPdf(block.id, e)}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => handleAddPdfLink(block.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#171412] bg-white border border-[#DCD6CC] hover:border-[#171412] rounded cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add URL</span>
                            </button>
                          </div>
                        </div>

                        {pdfUploadStatus[block.id] && (
                          <p className="text-[11px] font-medium text-[#07503F] bg-[#E6EEE5] px-2.5 py-1.5 rounded">
                            {pdfUploadStatus[block.id]}
                          </p>
                        )}

                        {(block.pdfDocuments || []).length === 0 ? (
                          <div className="p-3 bg-white border border-dashed border-[#DCD6CC] rounded text-xs text-[#6B635B] flex items-center gap-2">
                            <FileText className="w-4 h-4 shrink-0" />
                            <span>No PDF attached yet. Click Upload PDF above.</span>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {(block.pdfDocuments || []).map((doc) => (
                              <div
                                key={doc.id}
                                className="p-3 bg-white border border-[#E6E2DA] rounded space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0 text-xs font-medium text-[#171412]">
                                    <FileText className="w-3.5 h-3.5 text-[#07503F] shrink-0" />
                                    <span className="truncate">{doc.fileName || doc.title}</span>
                                    {doc.fileSizeLabel && (
                                      <span className="font-mono text-[10px] text-[#6B635B] shrink-0">
                                        · {doc.fileSizeLabel}
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePdfDoc(block.id, doc.id)}
                                    aria-label="Remove PDF"
                                    className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    placeholder="Document title"
                                    value={doc.title}
                                    onChange={(e) =>
                                      handleUpdatePdfDoc(block.id, doc.id, {
                                        title: e.target.value,
                                      })
                                    }
                                    className="px-2.5 py-1.5 text-xs bg-[#FAFAF8] border border-[#DCD6CC] rounded"
                                  />
                                  <input
                                    type="text"
                                    placeholder="PDF URL (/api/media/... or https://...)"
                                    value={doc.fileUrl}
                                    onChange={(e) =>
                                      handleUpdatePdfDoc(block.id, doc.id, {
                                        fileUrl: e.target.value,
                                      })
                                    }
                                    className="px-2.5 py-1.5 text-xs font-mono bg-[#FAFAF8] border border-[#DCD6CC] rounded"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Short description (optional)"
                                    value={doc.description}
                                    onChange={(e) =>
                                      handleUpdatePdfDoc(block.id, doc.id, {
                                        description: e.target.value,
                                      })
                                    }
                                    className="md:col-span-2 px-2.5 py-1.5 text-xs bg-[#FAFAF8] border border-[#DCD6CC] rounded"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {block.type === 'form-embed' && (
                      <div>
                        <label className="block text-[11px] text-[#6B635B] mb-0.5">Select CMS Form</label>
                        <select
                          value={block.formId || ''}
                          onChange={(e) => handleUpdateBlock(block.id, { formId: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                        >
                          {data.forms.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} → {f.targetEmail}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              ))}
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
              Save Page
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
          {data.pages.map((page) => (
            <div
              key={page.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAF8]"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B635B]">
                  <span className="font-mono text-[#7A4924] font-medium">{page.slug}</span>
                  <span aria-hidden="true">·</span>
                  <span>{page.blocks.length} blocks</span>
                  <span aria-hidden="true">·</span>
                  <span className={page.published ? 'text-[#1E352B] font-medium' : 'text-[#9B9186]'}>
                    {page.published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#171412] mt-0.5">{page.title}</h3>
                <p className="text-xs text-[#5C554E] mt-0.5">
                  Layout: {LAYOUT_LABELS[page.layout]}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPreviewPage(page.slug)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#5C554E] hover:text-[#171412] border border-[#DCD6CC] rounded cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(page)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded cursor-pointer"
                >
                  Edit Layout
                </button>
                <button
                  type="button"
                  onClick={() => deletePage(page.id)}
                  aria-label="Delete page"
                  className="p-1.5 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
