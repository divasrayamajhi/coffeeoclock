import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Film, Image as ImageIcon, Layers, Plus, Trash2, Upload } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { HeroMediaMode, HeroSlide, HomePillarLayout, HomePillarSection } from '../../types/cms';
import { createId } from '../../utils/mediaUtils';
import { optimizeImageFile, optimizeVideoFile } from '../../utils/mediaOptimizer';
import { MediaRenderer } from '../MediaRenderer';

export function HomeCmsManager() {
  const { data, updateHomeHero, setHomePillars, upsertHomePillar, deleteHomePillar } = useCms();
  const { homeHero, homePillars } = data;
  const sortedPillars = [...homePillars].sort((a, b) => a.order - b.order);

  const [editingPillar, setEditingPillar] = useState<HomePillarSection | null>(null);
  const [uploadNote, setUploadNote] = useState('');
  const [compressVideo, setCompressVideo] = useState(false);
  const [uploadBusy, setUploadBusy] = useState<string | null>(null);

  const handleHeroFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'video' | 'poster' | 'image'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNote('');
    setUploadBusy(target === 'video' ? 'Optimizing video...' : 'Compressing image...');
    try {
      if (target === 'video') {
        const res = await optimizeVideoFile(file, {
          compress: compressVideo,
          onProgress: (pct) => setUploadBusy(`Compressing video to 720p WebM (${pct}%)...`),
        });
        updateHomeHero({
          ...homeHero,
          videoUrl: res.url,
          ...(res.posterUrl ? { videoPosterUrl: res.posterUrl } : {}),
        });
        setUploadNote(res.summary);
      } else {
        const res = await optimizeImageFile(file, 'hero');
        if (target === 'poster') {
          updateHomeHero({ ...homeHero, videoPosterUrl: res.url });
        } else {
          updateHomeHero({ ...homeHero, imageUrl: res.url });
        }
        setUploadNote(res.summary);
      }
    } catch {
      setUploadNote('Could not optimize uploaded file.');
    } finally {
      setUploadBusy(null);
    }
    e.target.value = '';
  };

  const handleAddCarouselSlide = () => {
    const slide: HeroSlide = {
      id: createId('hslide'),
      title: 'New Hero Slide',
      subtitle: 'Add a short subtitle for this slide.',
      mediaType: 'image',
      mediaUrl: data.media.find((m) => m.type === 'photo')?.url || '',
    };
    updateHomeHero({
      ...homeHero,
      carouselSlides: [...homeHero.carouselSlides, slide],
    });
  };

  const handleUpdateSlide = (id: string, patch: Partial<HeroSlide>) => {
    updateHomeHero({
      ...homeHero,
      carouselSlides: homeHero.carouselSlides.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const handleRemoveSlide = (id: string) => {
    updateHomeHero({
      ...homeHero,
      carouselSlides: homeHero.carouselSlides.filter((s) => s.id !== id),
    });
  };

  const handleMovePillar = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= sortedPillars.length) return;
    const copy = [...sortedPillars];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setHomePillars(
      copy.map((p, i) => ({
        ...p,
        indexLabel: String(i + 1).padStart(2, '0'),
        order: i + 1,
      }))
    );
  };

  const handlePillarFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingPillar) return;
    setUploadNote('');
    setUploadBusy(editingPillar.mediaType === 'video' ? 'Optimizing video...' : 'Compressing image...');
    try {
      if (editingPillar.mediaType === 'video') {
        const res = await optimizeVideoFile(file, {
          compress: compressVideo,
          onProgress: (pct) => setUploadBusy(`Compressing video (${pct}%)...`),
        });
        setEditingPillar({
          ...editingPillar,
          mediaUrl: res.url,
          ...(res.posterUrl ? { videoPosterUrl: res.posterUrl } : {}),
        });
        setUploadNote(res.summary);
      } else {
        const res = await optimizeImageFile(file, 'card');
        setEditingPillar({ ...editingPillar, mediaUrl: res.url });
        setUploadNote(res.summary);
      }
    } catch {
      setUploadNote('Could not optimize uploaded file.');
    } finally {
      setUploadBusy(null);
    }
    e.target.value = '';
  };

  const handleSavePillar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPillar) return;
    upsertHomePillar(editingPillar);
    setEditingPillar(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-[#171412]">Homepage Hero &amp; Feature Chapters</h2>
        <p className="text-xs text-[#6B635B] mt-0.5">
          Switch the primary homepage hero between Video, Single Image, or Carousel, and customize each parallax stacking chapter (Café, Roastery, Training Center, Baking Academy, Events &amp; Workshops).
        </p>
      </div>

      {/* 1. Primary Hero Controller */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFECE6]">
          <div>
            <h3 className="text-sm font-semibold text-[#171412]">Section 1 — Homepage Hero Media</h3>
            <p className="text-xs text-[#6B635B] mt-0.5">
              Choose Video as primary hero media, or switch anytime to Single Image or Carousel.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
            {(
              [
                { id: 'video', label: 'Video', icon: <Film className="w-3.5 h-3.5" /> },
                { id: 'image', label: 'Image', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                { id: 'carousel', label: 'Carousel', icon: <Layers className="w-3.5 h-3.5" /> },
              ] as { id: HeroMediaMode; label: string; icon: React.ReactNode }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateHomeHero({ ...homeHero, mode: opt.id })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  homeHero.mode === opt.id
                    ? 'bg-white text-[#171412] shadow-xs'
                    : 'text-[#5C554E] hover:text-[#171412]'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Common Hero Text */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Eyebrow Location Line</label>
            <input
              type="text"
              value={homeHero.eyebrow}
              onChange={(e) => updateHomeHero({ ...homeHero, eyebrow: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#7A4924]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Subheadline</label>
            <input
              type="text"
              value={homeHero.subheadline}
              onChange={(e) => updateHomeHero({ ...homeHero, subheadline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#7A4924]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Main Editorial Headline</label>
            <input
              type="text"
              value={homeHero.headline}
              onChange={(e) => updateHomeHero({ ...homeHero, headline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#7A4924]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">CTA Button Label</label>
            <input
              type="text"
              value={homeHero.ctaLabel}
              onChange={(e) => updateHomeHero({ ...homeHero, ctaLabel: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#7A4924]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">CTA Target Page</label>
            <select
              value={homeHero.ctaTarget}
              onChange={(e) => updateHomeHero({ ...homeHero, ctaTarget: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              {data.pages.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.title} ({p.slug})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mode-Specific Controls */}
        {homeHero.mode === 'video' && (
          <div className="pt-4 border-t border-[#EFECE6] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Primary Hero Video URL (YouTube, Vimeo, or direct MP4/WebM)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={homeHero.videoUrl}
                    onChange={(e) => updateHomeHero({ ...homeHero, videoUrl: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=... or .mp4"
                    className="flex-1 min-w-[220px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#7A4924]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Video</span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleHeroFileUpload(e, 'video')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Fallback Poster Image (displayed instantly while video loads)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={homeHero.videoPosterUrl}
                    onChange={(e) => updateHomeHero({ ...homeHero, videoPosterUrl: e.target.value })}
                    className="flex-1 min-w-[220px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Poster</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleHeroFileUpload(e, 'poster')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="md:col-span-2 flex flex-wrap items-center gap-6 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={homeHero.videoMuted}
                    onChange={(e) => updateHomeHero({ ...homeHero, videoMuted: e.target.checked })}
                    className="accent-[#07503F]"
                  />
                  <span>Start muted (recommended for autoplay)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={homeHero.videoLoop}
                    onChange={(e) => updateHomeHero({ ...homeHero, videoLoop: e.target.checked })}
                    className="accent-[#07503F]"
                  />
                  <span>Loop continuously</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compressVideo}
                    onChange={(e) => setCompressVideo(e.target.checked)}
                    className="accent-[#07503F]"
                  />
                  <span>Auto-compress uploaded clips to 720p WebM (&le;45s)</span>
                </label>
              </div>
            </div>
            {(uploadBusy || uploadNote) && (
              <p className="text-xs font-medium text-[#07503F] bg-[#E6EEE5] px-3 py-2 rounded-md">
                {uploadBusy || uploadNote}
              </p>
            )}
          </div>
        )}

        {homeHero.mode === 'image' && (
          <div className="pt-4 border-t border-[#EFECE6] space-y-3">
            <label className="block text-xs font-medium text-[#2A2521]">Hero Image URL</label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={homeHero.imageUrl}
                onChange={(e) => updateHomeHero({ ...homeHero, imageUrl: e.target.value })}
                className="flex-1 min-w-[220px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] rounded-md cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleHeroFileUpload(e, 'image')}
                  className="hidden"
                />
              </label>
            </div>
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) updateHomeHero({ ...homeHero, imageUrl: e.target.value });
              }}
              className="w-full px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            >
              <option value="">Or choose from Media Library...</option>
              {data.media
                .filter((m) => m.type === 'photo')
                .map((m) => (
                  <option key={m.id} value={m.url}>
                    {m.title}
                  </option>
                ))}
            </select>
          </div>
        )}

        {homeHero.mode === 'carousel' && (
          <div className="pt-4 border-t border-[#EFECE6] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={homeHero.carouselAutoPlay}
                    onChange={(e) =>
                      updateHomeHero({ ...homeHero, carouselAutoPlay: e.target.checked })
                    }
                    className="accent-[#7A4924]"
                  />
                  <span>Autoplay slides</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[#6B635B]">Interval (ms):</span>
                  <input
                    type="number"
                    min={3000}
                    step={500}
                    value={homeHero.carouselIntervalMs}
                    onChange={(e) =>
                      updateHomeHero({
                        ...homeHero,
                        carouselIntervalMs: Number(e.target.value) || 6000,
                      })
                    }
                    className="w-20 px-2 py-1 font-mono text-xs border border-[#DCD6CC] rounded bg-[#FAFAF8]"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleAddCarouselSlide}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#171412] rounded-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Slide</span>
              </button>
            </div>

            <div className="space-y-3">
              {homeHero.carouselSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="p-4 border border-[#E6E2DA] rounded-md bg-[#FAFAF8] grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                >
                  <div className="md:col-span-3">
                    <label className="block text-[11px] text-[#6B635B] mb-0.5">Slide {idx + 1} Title</label>
                    <input
                      type="text"
                      value={slide.title}
                      onChange={(e) => handleUpdateSlide(slide.id, { title: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[11px] text-[#6B635B] mb-0.5">Subtitle</label>
                    <input
                      type="text"
                      value={slide.subtitle}
                      onChange={(e) => handleUpdateSlide(slide.id, { subtitle: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[#6B635B] mb-0.5">Type</label>
                    <select
                      value={slide.mediaType}
                      onChange={(e) =>
                        handleUpdateSlide(slide.id, {
                          mediaType: e.target.value as 'image' | 'video',
                        })
                      }
                      className="w-full px-2 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                    >
                      <option value="image">Image</option>
                      <option value="video">Video</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[11px] text-[#6B635B] mb-0.5">Media URL</label>
                    <input
                      type="text"
                      value={slide.mediaUrl}
                      onChange={(e) => handleUpdateSlide(slide.id, { mediaUrl: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DCD6CC] rounded"
                    />
                  </div>
                  <div className="md:col-span-1 text-right pt-4">
                    <button
                      type="button"
                      onClick={() => handleRemoveSlide(slide.id)}
                      aria-label="Remove slide"
                      className="p-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Homepage Pillars (Café, Roastery, Training Center, Baking Academy) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#171412]">
              Homepage Parallax Chapters (Café, Roastery, Training, Baking, Events &amp; Workshops)
            </h3>
            <p className="text-xs text-[#6B635B] mt-0.5">
              Each section links visitors into its full dedicated subpage. Edit copy, photo/video, layout style, or add new chapters.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingPillar({
                id: createId('pillar'),
                indexLabel: String(sortedPillars.length + 1).padStart(2, '0'),
                eyebrow: 'New Feature',
                title: 'Editorial chapter headline.',
                lead: 'Short lead statement introducing this discipline.',
                body: 'Detailed narrative copy explaining this part of Coffee O’Clock Nepal.',
                detailLine: 'Bharatpur, Chitwan',
                ctaLabel: 'Explore Page',
                targetSlug: data.pages[0]?.slug || '/cafe',
                layout: 'media-left',
                mediaType: 'image',
                mediaUrl: data.media.find((m) => m.type === 'photo')?.url || '',
                visible: true,
                order: sortedPillars.length + 1,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Chapter</span>
          </button>
        </div>

        {editingPillar ? (
          <form
            onSubmit={handleSavePillar}
            className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#EFECE6]">
              <h4 className="text-sm font-semibold text-[#171412]">Edit Homepage Chapter</h4>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPillar.visible}
                  onChange={(e) =>
                    setEditingPillar({ ...editingPillar, visible: e.target.checked })
                  }
                  className="accent-[#7A4924]"
                />
                <span>Visible on homepage</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Eyebrow (e.g. The Café)</label>
                <input
                  type="text"
                  required
                  value={editingPillar.eyebrow}
                  onChange={(e) => setEditingPillar({ ...editingPillar, eyebrow: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Section Layout Style</label>
                <select
                  value={editingPillar.layout}
                  onChange={(e) =>
                    setEditingPillar({
                      ...editingPillar,
                      layout: e.target.value as HomePillarLayout,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                >
                  <option value="media-left">Crisp White Card — Parallax Media Left</option>
                  <option value="forest-split">Deep Forest Card — Parallax Media Right</option>
                  <option value="editorial-stack">Botanical Sage Card — Panoramic Stack</option>
                  <option value="media-right">Warm Linen Card — Parallax Media Right</option>
                  <option value="dark-split">Obsidian Dark Card — Parallax Media Right</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Headline</label>
                <input
                  type="text"
                  required
                  value={editingPillar.title}
                  onChange={(e) => setEditingPillar({ ...editingPillar, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Lead Sentence</label>
                <input
                  type="text"
                  value={editingPillar.lead}
                  onChange={(e) => setEditingPillar({ ...editingPillar, lead: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Body Copy</label>
                <textarea
                  rows={3}
                  required
                  value={editingPillar.body}
                  onChange={(e) => setEditingPillar({ ...editingPillar, body: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Detail Footnote</label>
                <input
                  type="text"
                  value={editingPillar.detailLine}
                  onChange={(e) => setEditingPillar({ ...editingPillar, detailLine: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Link Destination Page</label>
                <select
                  value={editingPillar.targetSlug}
                  onChange={(e) => setEditingPillar({ ...editingPillar, targetSlug: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                >
                  {data.pages.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title} ({p.slug})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Button Text</label>
                <input
                  type="text"
                  value={editingPillar.ctaLabel}
                  onChange={(e) => setEditingPillar({ ...editingPillar, ctaLabel: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Media Type</label>
                <select
                  value={editingPillar.mediaType}
                  onChange={(e) =>
                    setEditingPillar({
                      ...editingPillar,
                      mediaType: e.target.value as 'image' | 'video',
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                >
                  <option value="image">Photo</option>
                  <option value="video">Video</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">Media URL or Upload</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    required
                    value={editingPillar.mediaUrl}
                    onChange={(e) => setEditingPillar({ ...editingPillar, mediaUrl: e.target.value })}
                    className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept={editingPillar.mediaType === 'video' ? 'video/*' : 'image/*'}
                      onChange={handlePillarFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EFECE6]">
              <button
                type="button"
                onClick={() => setEditingPillar(null)}
                className="px-4 py-2 text-xs font-medium text-[#5C554E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer"
              >
                Save Chapter
              </button>
            </div>
          </form>
        ) : (
          <div className="bg-white border border-[#E6E2DA] rounded-lg divide-y divide-[#EFECE6]">
            {sortedPillars.map((pillar, idx) => (
              <div
                key={pillar.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#FAFAF8]"
              >
                <div className="w-full sm:w-32 aspect-[4/3] bg-[#141210] overflow-hidden border border-[#E6E2DA] shrink-0">
                  <MediaRenderer
                    src={pillar.mediaUrl}
                    alt={pillar.title}
                    mediaType={pillar.mediaType}
                    controls={false}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-[#6B635B] flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums">{pillar.indexLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#7A4924]">{pillar.eyebrow}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{pillar.targetSlug}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pillar.visible ? 'Visible' : 'Hidden'}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#171412] truncate mt-0.5">
                    {pillar.title}
                  </div>
                  <p className="text-xs text-[#5C554E] line-clamp-1 mt-0.5">{pillar.lead}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMovePillar(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 text-[#5C554E] hover:text-[#171412] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedPillars.length - 1}
                    onClick={() => handleMovePillar(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 text-[#5C554E] hover:text-[#171412] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => upsertHomePillar({ ...pillar, visible: !pillar.visible })}
                    aria-label="Toggle visibility"
                    className="p-1.5 text-[#5C554E] hover:text-[#171412] cursor-pointer"
                  >
                    {pillar.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPillar(pillar)}
                    className="px-3 py-1.5 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHomePillar(pillar.id)}
                    aria-label="Delete chapter"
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
    </div>
  );
}
