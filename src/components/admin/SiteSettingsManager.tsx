import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Download,
  Globe,
  HardDrive,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  clearMediaStore,
  getMediaStoreStats,
  saveBlobToMediaStore,
  useResolvedMediaUrl,
} from '../../utils/mediaStore';
import { formatBytes, optimizeImageFile } from '../../utils/mediaOptimizer';

export function SiteSettingsManager() {
  const {
    data,
    adminId,
    authStatus,
    changeAdminCredentials,
    updateSettings,
    exportCmsJson,
    importCmsJson,
    resetToDefaults,
  } = useCms();
  const { settings } = data;
  const [importStatus, setImportStatus] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // Admin credential update state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newAdminId, setNewAdminId] = useState(adminId || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [credSaving, setCredSaving] = useState(false);
  const [credMessage, setCredMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [mediaStats, setMediaStats] = useState({
    count: 0,
    totalBytes: 0,
    totalOriginalBytes: 0,
  });
  const [faviconUploading, setFaviconUploading] = useState(false);
  const [faviconStatus, setFaviconStatus] = useState('');
  const resolvedFaviconUrl = useResolvedMediaUrl(settings.faviconUrl);

  const handleFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFaviconUploading(true);
    setFaviconStatus('');
    try {
      const lowerName = file.name.toLowerCase();
      if (
        lowerName.endsWith('.ico') ||
        file.type === 'image/x-icon' ||
        file.type === 'image/vnd.microsoft.icon'
      ) {
        const icoBlob = new Blob([await file.arrayBuffer()], { type: 'image/x-icon' });
        const saved = await saveBlobToMediaStore(icoBlob, {
          fileName: file.name,
          originalBytes: file.size,
        });
        updateSettings({ faviconUrl: saved.url });
        setFaviconStatus(`Uploaded ${file.name} (${formatBytes(saved.sizeBytes)}).`);
      } else {
        const optimized = await optimizeImageFile(file, 'cursor');
        updateSettings({ faviconUrl: optimized.url });
        setFaviconStatus(
          `Favicon saved (${formatBytes(optimized.optimizedBytes)}${
            optimized.savedPercent > 0 ? `, ${optimized.savedPercent}% smaller` : ''
          }).`
        );
      }
    } catch {
      setFaviconStatus('Could not process favicon file. Try a PNG, SVG, ICO, or WebP icon.');
    } finally {
      setFaviconUploading(false);
    }
  };

  useEffect(() => {
    if (adminId) setNewAdminId(adminId);
  }, [adminId]);

  useEffect(() => {
    getMediaStoreStats().then(setMediaStats);
  }, [data.updatedAt]);

  const handleDownloadBackup = () => {
    const json = exportCmsJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coffee-oclock-cms-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importCmsJson(String(reader.result));
      setImportStatus(
        result.ok ? 'CMS backup imported and synced to backend.' : result.error || 'Import failed.'
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredMessage(null);
    if (newAdminId.trim().length < 3) {
      setCredMessage({ ok: false, text: 'Admin ID must be at least 3 characters.' });
      return;
    }
    if (newPassword.length < 8) {
      setCredMessage({ ok: false, text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setCredMessage({ ok: false, text: 'New passwords do not match.' });
      return;
    }

    setCredSaving(true);
    const res = await changeAdminCredentials({
      currentPassword,
      newAdminId: newAdminId.trim(),
      newPassword,
    });
    setCredSaving(false);

    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setCredMessage({
        ok: true,
        text: 'Admin ID and password updated on the server.',
      });
    } else {
      setCredMessage({
        ok: false,
        text: res.error || 'Could not update admin credentials.',
      });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-[#171412]">
          Site Settings, Security &amp; Self-Hosting
        </h2>
        <p className="text-xs text-[#6B635B] mt-0.5">
          Edit brand details, Bharatpur location, contact numbers, Admin ID &amp; password, self-hosting setup, and JSON backups.
        </p>
      </div>

      {/* Maintenance Mode Quick Control */}
      <div
        className={`border rounded-lg p-6 space-y-4 ${
          settings.maintenance?.enabled
            ? 'bg-[#FFFBEB] border-[#D97706]/50'
            : 'bg-white border-[#E6E2DA]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <ShieldAlert
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                settings.maintenance?.enabled ? 'text-[#B45309]' : 'text-[#07503F]'
              }`}
            />
            <div>
              <h3 className="text-sm font-semibold text-[#171412]">
                Website Maintenance Mode
              </h3>
              <p className="text-xs text-[#5C554E] mt-0.5 leading-relaxed">
                When turned on, only the <strong>Website Pop-Up</strong> and its{' '}
                <strong>Button Link Target</strong> page remain accessible. Every other storefront
                route is blocked until you switch Maintenance Mode off.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2.5 text-xs font-semibold cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={Boolean(settings.maintenance?.enabled)}
              onChange={(e) =>
                updateSettings({
                  maintenance: {
                    ...settings.maintenance,
                    enabled: e.target.checked,
                  },
                })
              }
              className="w-4 h-4 accent-[#B45309]"
            />
            <span
              className={
                settings.maintenance?.enabled ? 'text-[#B45309]' : 'text-[#6B635B]'
              }
            >
              {settings.maintenance?.enabled ? 'Maintenance Active' : 'Off (Full Site Live)'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-black/8">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Unlocked Button Link Target Page
            </label>
            <input
              type="text"
              list="settings-maintenance-targets"
              value={settings.popup?.ctaTarget || ''}
              onChange={(e) =>
                updateSettings({
                  popup: {
                    ...settings.popup,
                    ctaTarget: e.target.value,
                  },
                })
              }
              placeholder="/events-workshops or /house-menu"
              className="w-full px-3 py-2 text-xs font-mono border border-[#DCD6CC] rounded-md bg-white focus:outline-none focus:border-[#07503F]"
            />
            <datalist id="settings-maintenance-targets">
              {data.pages
                .filter((p) => p.published && p.slug !== '/')
                .map((p) => (
                  <option key={p.id} value={p.slug} label={p.title} />
                ))}
              {data.events
                .filter((ev) => ev.published)
                .map((ev) => (
                  <option
                    key={ev.id}
                    value={`/events-workshops/${ev.slug}`}
                    label={`Event: ${ev.title}`}
                  />
                ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Maintenance Backdrop Headline
            </label>
            <input
              type="text"
              value={settings.maintenance?.headline || ''}
              onChange={(e) =>
                updateSettings({
                  maintenance: {
                    ...settings.maintenance,
                    headline: e.target.value,
                  },
                })
              }
              placeholder="We are brewing something fresh."
              className="w-full px-3 py-2 text-xs border border-[#DCD6CC] rounded-md bg-white focus:outline-none focus:border-[#07503F]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#171412] pb-3 border-b border-[#EFECE6]">
          Brand &amp; Contact Information
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Brand Wordmark</label>
            <input
              type="text"
              value={settings.brandName}
              onChange={(e) => updateSettings({ brandName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#07503F]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Primary Email</label>
            <input
              type="email"
              value={settings.primaryEmail}
              onChange={(e) => updateSettings({ primaryEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Tagline</label>
            <input
              type="text"
              value={settings.tagline}
              onChange={(e) => updateSettings({ tagline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Address</label>
            <input
              type="text"
              value={settings.address}
              onChange={(e) => updateSettings({ address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Opening Hours</label>
            <input
              type="text"
              value={settings.openingHours}
              onChange={(e) => updateSettings({ openingHours: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">
              Phone Numbers (comma-separated)
            </label>
            <input
              type="text"
              value={settings.phones.join(', ')}
              onChange={(e) =>
                updateSettings({
                  phones: e.target.value
                    .split(',')
                    .map((p) => p.trim())
                    .filter(Boolean),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#2A2521] mb-1">Footer Note</label>
            <textarea
              rows={2}
              value={settings.footerNote}
              onChange={(e) => updateSettings({ footerNote: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
            />
          </div>
        </div>
      </div>

      {/* Browser Favicon */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#07503F]" />
            <h3 className="text-sm font-semibold text-[#171412]">Browser Favicon</h3>
          </div>
          <span className="text-[11px] text-[#6B635B]">PNG, SVG, ICO, or WebP</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {/* Live Browser Tab Preview */}
          <div className="shrink-0">
            <div className="text-[11px] font-medium text-[#6B635B] mb-1.5">Browser Tab Preview</div>
            <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-t-lg rounded-b-sm bg-[#F2F1ED] border border-[#DCD6CC] max-w-[230px]">
              <div className="w-5 h-5 rounded-xs bg-white border border-black/10 flex items-center justify-center overflow-hidden shrink-0">
                {resolvedFaviconUrl ? (
                  <img
                    src={resolvedFaviconUrl}
                    alt="Site favicon preview"
                    className="w-4 h-4 object-contain"
                  />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-[#8A8177]" />
                )}
              </div>
              <span className="text-xs font-medium text-[#171412] truncate">
                {settings.brandName || "Coffee O'Clock Nepal"}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{faviconUploading ? 'Optimizing...' : 'Upload Favicon'}</span>
                <input
                  type="file"
                  accept="image/png,image/svg+xml,image/x-icon,image/vnd.microsoft.icon,image/webp,.ico"
                  onChange={handleFaviconUpload}
                  disabled={faviconUploading}
                  className="hidden"
                />
              </label>

              {settings.faviconUrl && (
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ faviconUrl: '' });
                    setFaviconStatus('Favicon removed.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#6B635B] mb-1">
                Or paste Favicon URL
              </label>
              <input
                type="text"
                value={settings.faviconUrl || ''}
                onChange={(e) => updateSettings({ faviconUrl: e.target.value })}
                placeholder="https://... or uploaded /api/media/... icon"
                className="w-full px-3 py-2 text-xs font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#07503F]"
              />
            </div>

            {faviconStatus && <p className="text-xs text-[#07503F]">{faviconStatus}</p>}
          </div>
        </div>
      </div>

      {/* Admin ID & Password Management */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#07503F]" />
            <h3 className="text-sm font-semibold text-[#171412]">
              Admin ID &amp; Password Authentication
            </h3>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#E6EEE5] text-[#07503F]">
            {authStatus?.mode === 'env' ? 'Server Env Secrets' : 'Server-Hashed Account'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Signed-In Admin ID</div>
            <div className="font-mono text-sm font-semibold text-[#171412] mt-1 truncate">
              {adminId || '—'}
            </div>
          </div>
          <div className="p-3.5 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">CMS Data Storage</div>
            <div className="font-mono text-sm font-semibold text-[#07503F] mt-1">
              {authStatus?.runtime === 'cloudflare-pages'
                ? authStatus?.kvBound
                  ? 'Cloudflare KV Connected'
                  : 'Pending Binding'
                : 'Self-Hosted Disk Ready'}
            </div>
          </div>
          <div className="p-3.5 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Media &amp; Attachments</div>
            <div className="font-mono text-sm font-semibold text-[#07503F] mt-1">
              {authStatus?.runtime === 'cloudflare-pages'
                ? authStatus?.r2Bound
                  ? 'R2 Bucket Connected'
                  : 'KV Fallback Active'
                : 'Self-Hosted Disk Ready'}
            </div>
          </div>
        </div>

        {authStatus?.mode === 'env' ? (
          <p className="text-xs text-[#5C554E] bg-[#FAFAF8] border border-[#EFECE6] rounded-md px-3.5 py-3 leading-relaxed">
            Your Admin ID and Password are locked to server environment variables (
            <span className="font-mono text-[#171412]">ADMIN_ID</span> and{' '}
            <span className="font-mono text-[#171412]">ADMIN_PASSWORD</span>). To rotate them,
            update your server <span className="font-mono text-[#171412]">.env</span> or hosting
            environment settings and restart the app.
          </p>
        ) : (
          <form onSubmit={handleUpdateCredentials} className="space-y-4 pt-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171412]">
              <KeyRound className="w-3.5 h-3.5 text-[#07503F]" />
              <span>Change Admin ID or Password</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  New Admin ID
                </label>
                <input
                  type="text"
                  required
                  value={newAdminId}
                  onChange={(e) => setNewAdminId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#07503F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Verify current password"
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#07503F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  New Password (8+ chars)
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#07503F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A2521] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8] focus:bg-white focus:outline-none focus:border-[#07503F]"
                />
              </div>
            </div>

            {credMessage && (
              <p
                className={`text-xs px-3 py-2 rounded-md border ${
                  credMessage.ok
                    ? 'text-[#07503F] bg-[#E6EEE5]/70 border-[#07503F]/20'
                    : 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]'
                }`}
              >
                {credMessage.text}
              </p>
            )}

            <button
              type="submit"
              disabled={credSaving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {credSaving ? 'Updating...' : 'Save New Credentials'}
            </button>
          </form>
        )}
      </div>

      {/* Self-Hosting Deployment Reference (Zero Firebase / Third-Party Lock-In) */}
      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-3">
        <div className="flex items-center gap-2 pb-3 border-b border-[#EFECE6]">
          <Cloud className="w-4 h-4 text-[#07503F]" />
          <h3 className="text-sm font-semibold text-[#171412]">
            Self-Hosting on Your Own Domain &amp; Server
          </h3>
        </div>
        <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#4C453E] leading-relaxed">
          <li>
            No Firebase or external database required. Copy{' '}
            <span className="font-mono text-[#171412]">.env.example</span> to{' '}
            <span className="font-mono text-[#171412]">.env</span> and set{' '}
            <span className="font-mono text-[#171412]">ADMIN_ID</span>,{' '}
            <span className="font-mono text-[#171412]">ADMIN_PASSWORD</span>,{' '}
            <span className="font-mono text-[#171412]">AUTH_SECRET</span>,{' '}
            <span className="font-mono text-[#171412]">SMTP_PASS</span>, and an optional{' '}
            <span className="font-mono text-[#171412]">DATA_DIR</span> path.
          </li>
          <li>
            Build the frontend and Node 20 CommonJS server bundle with{' '}
            <span className="font-mono text-[#171412]">npm run build</span> (creates{' '}
            <span className="font-mono text-[#171412]">dist/</span> and{' '}
            <span className="font-mono text-[#171412]">server.cjs</span>).
          </li>
          <li>
            In <span className="font-semibold text-[#171412]">cPanel &rarr; Setup Node.js App</span>
            , select <span className="font-mono text-[#171412]">Node.js 20.x</span>,{' '}
            <span className="font-mono text-[#171412]">Production</span> mode, set{' '}
            <span className="font-mono text-[#171412]">Application startup file</span> to{' '}
            <span className="font-mono text-[#171412]">server.cjs</span>, click{' '}
            <span className="font-semibold text-[#171412]">Run NPM Install</span>, and restart. All
            CMS content, uploaded media, and private registration attachments persist inside{' '}
            <span className="font-mono text-[#171412]">DATA_DIR</span>.
          </li>
        </ol>
      </div>

      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#171412] pb-3 border-b border-[#EFECE6]">
          Social Links
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['instagram', 'facebook', 'youtube', 'tiktok'] as const).map((key) => (
            <div key={key}>
              <label className="block text-xs font-medium text-[#2A2521] mb-1 capitalize">
                {key} URL
              </label>
              <input
                type="url"
                value={settings.social[key]}
                onChange={(e) =>
                  updateSettings({
                    social: { ...settings.social, [key]: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#DCD6CC] rounded-md bg-[#FAFAF8]"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#07503F]" />
            <h3 className="text-sm font-semibold text-[#171412]">
              File Compression &amp; Fast Loading Options
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171412] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.compression?.enabled !== false}
              onChange={(e) =>
                updateSettings({
                  compression: {
                    ...settings.compression,
                    enabled: e.target.checked,
                  },
                })
              }
              className="accent-[#07503F]"
            />
            <span>Auto-compress uploads</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {(
            [
              {
                id: 'maximum',
                label: 'Maximum Compression',
                desc: 'Smallest WebP files & fastest mobile 4G loading (up to 78% scale).',
              },
              {
                id: 'balanced',
                label: 'Balanced (Recommended)',
                desc: 'Sharp editorial photos converted to compact WebP/JPEG automatically.',
              },
              {
                id: 'high-quality',
                label: 'High Quality',
                desc: 'Larger resolution budget for detailed hero photography and print.',
              },
            ] as const
          ).map((opt) => {
            const active = (settings.compression?.preset || 'balanced') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={settings.compression?.enabled === false}
                onClick={() =>
                  updateSettings({
                    compression: {
                      ...settings.compression,
                      preset: opt.id,
                    },
                  })
                }
                className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer disabled:opacity-45 ${
                  active
                    ? 'border-[#07503F] bg-[#E6EEE5]/50'
                    : 'border-[#E6E2DA] bg-[#FAFAF8] hover:border-[#BDB4A7]'
                }`}
              >
                <div className="font-semibold text-[#171412]">{opt.label}</div>
                <p className="text-[11px] text-[#5C554E] mt-1 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-6 pt-1 text-xs text-[#2A2521]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.compression?.compressFormAttachments !== false}
              onChange={(e) =>
                updateSettings({
                  compression: {
                    ...settings.compression,
                    compressFormAttachments: e.target.checked,
                  },
                })
              }
              className="accent-[#07503F]"
            />
            <span>Auto-compress visitor image attachments on forms (faster upload &amp; SMTP email)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.compression?.lazyLoadImages !== false}
              onChange={(e) =>
                updateSettings({
                  compression: {
                    ...settings.compression,
                    lazyLoadImages: e.target.checked,
                  },
                })
              }
              className="accent-[#07503F]"
            />
            <span>Lazy-load offscreen storefront images</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-[#EFECE6]">
          <div className="p-3.5 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Local Cache Files</div>
            <div className="font-mono text-base font-semibold text-[#171412] mt-1 tabular-nums">
              {mediaStats.count} {mediaStats.count === 1 ? 'file' : 'files'}
            </div>
          </div>
          <div className="p-3.5 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Local Cache Used</div>
            <div className="font-mono text-base font-semibold text-[#07503F] mt-1 tabular-nums">
              {formatBytes(mediaStats.totalBytes)}
            </div>
          </div>
          <div className="p-3.5 rounded-md bg-[#FAFAF8] border border-[#EFECE6]">
            <div className="text-[#6B635B]">Compression Savings</div>
            <div className="font-mono text-base font-semibold text-[#171412] mt-1 tabular-nums">
              {mediaStats.totalOriginalBytes > mediaStats.totalBytes
                ? `${Math.round(
                    ((mediaStats.totalOriginalBytes - mediaStats.totalBytes) /
                      mediaStats.totalOriginalBytes) *
                      100
                  )}% saved (${formatBytes(mediaStats.totalOriginalBytes - mediaStats.totalBytes)})`
                : 'Ready on upload'}
            </div>
          </div>
        </div>
        <p className="text-[11px] text-[#6B635B]">
          When signed into Admin CMS, compressed WebP photos, videos, logos, cursors, and PDFs
          upload directly to <span className="font-mono">/api/media</span> on your server so every
          visitor on any device sees your updates immediately.
        </p>
      </div>

      <div className="bg-white border border-[#E6E2DA] rounded-lg p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#171412] pb-3 border-b border-[#EFECE6]">
          CMS Data Backup &amp; Restore
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#171412] hover:bg-[#07503F] rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CMS JSON</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#171412] border border-[#DCD6CC] hover:border-[#171412] rounded-md cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import CMS JSON</span>
            <input
              type="file"
              accept="application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>

          {confirmReset ? (
            <div className="inline-flex items-center gap-2 ml-auto">
              <span className="text-xs text-[#B91C1C]">Restore defaults?</span>
              <button
                type="button"
                onClick={async () => {
                  await clearMediaStore();
                  resetToDefaults();
                  setConfirmReset(false);
                  setMediaStats({ count: 0, totalBytes: 0, totalOriginalBytes: 0 });
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 text-xs text-[#5C554E] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#6B635B] hover:text-[#B91C1C] ml-auto cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}
        </div>
        {importStatus && <p className="text-xs text-[#1E352B]">{importStatus}</p>}
      </div>
    </div>
  );
}
