import React, { useState } from 'react';
import { Check, Copy, Film, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { MediaAsset } from '../../types/cms';
import { createId, detectVideoSource } from '../../utils/mediaUtils';
import { optimizeImageFile, optimizeVideoFile } from '../../utils/mediaOptimizer';
import { MediaRenderer } from '../MediaRenderer';

export function MediaLibraryManager() {
  const { data, upsertMediaAsset, deleteMediaAsset } = useCms();
  const [filter, setFilter] = useState<'all' | 'photo' | 'video'>('all');
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploadNote, setUploadNote] = useState('');
  const [uploadBusy, setUploadBusy] = useState<string | null>(null);
  const [compressVideo, setCompressVideo] = useState(false);

  const filtered = data.media.filter((m) => (filter === 'all' ? true : m.type === filter));

  const startNew = (type: 'photo' | 'video') => {
    setUploadNote('');
    setEditing({
      id: createId('media'),
      title: '',
      caption: '',
      type,
      url: '',
      posterUrl: type === 'video' ? data.media.find((m) => m.type === 'photo')?.url || '' : undefined,
      videoSource: type === 'video' ? 'youtube' : undefined,
      category: 'cafe',
      createdAt: new Date().toISOString().slice(0, 10),
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    upsertMediaAsset({
      ...editing,
      videoSource: editing.type === 'video' ? detectVideoSource(editing.url) : undefined,
    });
    setEditing(null);
    setUploadNote('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadNote('');
    setUploadBusy(editing.type === 'video' ? 'Optimizing video...' : 'Compressing photo...');
    try {
      if (editing.type === 'video') {
        const res = await optimizeVideoFile(file, {
          compress: compressVideo,
          onProgress: (pct) => setUploadBusy(`Compressing video to 720p WebM (${pct}%)...`),
        });
        setEditing({
          ...editing,
          url: res.url,
          videoSource: 'direct',
          ...(res.posterUrl ? { posterUrl: res.posterUrl } : {}),
        });
        setUploadNote(res.summary);
      } else {
        const res = await optimizeImageFile(file, 'card');
        setEditing({ ...editing, url: res.url });
        setUploadNote(res.summary);
      }
    } catch (err) {
      setUploadNote(
        err instanceof Error ? err.message : 'Unable to optimize selected file (max 25 MB).'
      );
    } finally {
      setUploadBusy(null);
    }
    e.target.value = '';
  };

  const handleCopyUrl = async (asset: MediaAsset) => {
    try {
      await navigator.clipboard.writeText(asset.url);
      setCopiedId(asset.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#171412]">Photos &amp; Videos Library</h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Upload images or videos, or embed YouTube/Vimeo/MP4 films to reuse across the Homepage Hero, Pillars, and Subpage Blocks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => startNew('photo')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#171412] border border-[#DCD6CC] hover:border-[#171412] bg-white rounded-md cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Add Photo</span>
          </button>
          <button
            type="button"
            onClick={() => startNew('video')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" />
            <span>Add Video</span>
          </button>
        </div>
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-4 border-b border-[#EFECE6]">
            <h3 className="text-sm font-semibold text-[#171412]">
              {editing.type === 'video' ? 'Video Asset' : 'Photo Asset'}
            </h3>
            <div className="flex items-center gap-1 p-0.5 bg-[#EFECE6] rounded-md text-xs">
              {(['photo', 'video'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEditing({ ...editing, type: t })}
                  className={`px-3 py-1 rounded font-medium capitalize cursor-pointer ${
                    editing.type === t ? 'bg-white text-[#171412]' : 'text-[#5C554E]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Title</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Topic</label>
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    category: e.target.value as MediaAsset['category'],
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              >
                <option value="cafe">Café</option>
                <option value="roastery">Roastery</option>
                <option value="training">Training Center</option>
                <option value="baking">Baking Academy</option>
                <option value="events">Events &amp; Workshops</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">
                {editing.type === 'video'
                  ? 'Video URL (YouTube, Vimeo, MP4) or Upload'
                  : 'Photo URL or Upload'}
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  value={editing.url}
                  onChange={(e) => setEditing({ ...editing, url: e.target.value })}
                  className="flex-1 min-w-[220px] px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DCD6CC] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadBusy ? 'Optimizing...' : 'Upload & Optimize'}</span>
                  <input
                    type="file"
                    accept={editing.type === 'video' ? 'video/*' : 'image/*'}
                    onChange={handleFileUpload}
                    disabled={Boolean(uploadBusy)}
                    className="hidden"
                  />
                </label>
              </div>
              {editing.type === 'video' && (
                <label className="inline-flex items-center gap-2 text-xs text-[#5C554E] mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compressVideo}
                    onChange={(e) => setCompressVideo(e.target.checked)}
                    className="accent-[#07503F]"
                  />
                  <span>Compress uploaded video to 720p WebM (&le;45s clips) &amp; auto-generate WebP poster</span>
                </label>
              )}
              {(uploadBusy || uploadNote) && (
                <p className="text-xs font-medium text-[#07503F] bg-[#E6EEE5] px-3 py-1.5 rounded mt-2">
                  {uploadBusy || uploadNote}
                </p>
              )}
            </div>

            {editing.type === 'video' && (
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Video Poster Thumbnail URL
                </label>
                <input
                  type="text"
                  value={editing.posterUrl || ''}
                  onChange={(e) => setEditing({ ...editing, posterUrl: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
                />
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#2A2521] mb-1">Caption</label>
              <textarea
                rows={2}
                value={editing.caption}
                onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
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
              className="px-5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#7A4924] rounded-md cursor-pointer"
            >
              Save Asset
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg w-fit">
            {(['all', 'photo', 'video'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilter(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  filter === t ? 'bg-white text-[#171412] shadow-xs' : 'text-[#5C554E]'
                }`}
              >
                {t === 'all'
                  ? `All (${data.media.length})`
                  : t === 'photo'
                  ? `Photos (${data.media.filter((m) => m.type === 'photo').length})`
                  : `Videos (${data.media.filter((m) => m.type === 'video').length})`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((asset) => (
              <div
                key={asset.id}
                className="bg-white border border-[#E6E2DA] rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#141210] overflow-hidden">
                  <MediaRenderer
                    src={asset.type === 'video' ? asset.posterUrl || asset.url : asset.url}
                    alt={asset.title}
                    mediaType={asset.type === 'video' && !asset.posterUrl ? 'video' : 'image'}
                    controls={false}
                    className="w-full h-full object-cover"
                    fallbackTitle={asset.title}
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="text-[11px] text-[#6B635B] capitalize mb-1">
                    {asset.type} · {asset.category} · <span className="font-mono">{asset.createdAt}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#171412] truncate">{asset.title}</h3>
                  <p className="text-xs text-[#5C554E] line-clamp-2 mt-1 flex-1">{asset.caption}</p>

                  <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-[#EFECE6]">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(asset)}
                      className="inline-flex items-center gap-1 text-xs text-[#5C554E] hover:text-[#171412] cursor-pointer"
                    >
                      {copiedId === asset.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#1E352B]" />
                          <span className="text-[#1E352B]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditing(asset)}
                        className="px-2.5 py-1 text-xs font-medium border border-[#DCD6CC] rounded cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMediaAsset(asset.id)}
                        aria-label="Delete asset"
                        className="p-1.5 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
