import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  CmsData,
  SiteSettings,
  NavMenuItem,
  HomeHeroConfig,
  HomePillarSection,
  CmsPage,
  WorkshopEvent,
  CatalogItem,
  ProductItem,
  MediaAsset,
  FormDefinition,
  FormSubmission,
} from '../types/cms';
import { DEFAULT_CMS_DATA } from '../data/defaultCmsData';
import {
  AuthStatusResponse,
  changeAdminCredentialsApi,
  clearAuthSession,
  deleteAdminSubmissionApi,
  fetchAdminSubmissionsApi,
  fetchAuthStatus,
  fetchRemoteCms,
  loginAdminAccount,
  saveRemoteCms,
  setupAdminAccount,
  submitPublicFormApi,
  updateAdminSubmissionStatusApi,
} from '../utils/apiClient';
import {
  isIdbUrl,
  readBlobFromIdbUrl,
  resolveMediaUrl,
  saveBlobToMediaStore,
} from '../utils/mediaStore';
import { setActiveCompressionSettings } from '../utils/mediaOptimizer';

const STORAGE_KEY = 'coffee_oclock_nepal_cms_v4';
const SYNC_CHANNEL_NAME = 'coffee_oclock_cms_sync';
const TAB_INSTANCE_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

interface CmsContextValue {
  data: CmsData;
  isAdminAuthed: boolean;
  adminId: string | null;
  authStatus: AuthStatusResponse | null;
  syncStatus: SyncStatus;
  hasPendingSave: boolean;
  localOnlyMediaCount: number;
  storageWarning: string | null;
  clearStorageWarning: () => void;
  saveNow: () => Promise<boolean>;
  syncLocalMediaToCloud: () => Promise<{
    migrated: number;
    failed: number;
    missingLocal: number;
    lastError?: string;
  }>;
  refreshRemoteCms: (force?: boolean) => Promise<void>;
  refreshAuthStatus: () => Promise<AuthStatusResponse>;
  setupAdmin: (
    adminId: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  loginAdmin: (
    adminId: string,
    password: string
  ) => Promise<{ ok: boolean; setupRequired?: boolean; error?: string }>;
  changeAdminCredentials: (input: {
    currentPassword: string;
    newAdminId: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => void;
  updateSettings: (settings: Partial<SiteSettings>) => void;
  setNavigation: (items: NavMenuItem[]) => void;
  updateHomeHero: (hero: HomeHeroConfig) => void;
  setHomePillars: (pillars: HomePillarSection[]) => void;
  upsertHomePillar: (pillar: HomePillarSection) => void;
  deleteHomePillar: (id: string) => void;
  upsertPage: (page: CmsPage) => void;
  deletePage: (id: string) => void;
  upsertEvent: (event: WorkshopEvent) => void;
  deleteEvent: (id: string) => void;
  setEvents: (events: WorkshopEvent[]) => void;
  setMenuCategories: (categories: string[]) => void;
  upsertCatalogItem: (item: CatalogItem) => void;
  deleteCatalogItem: (id: string) => void;
  upsertProduct: (product: ProductItem) => void;
  deleteProduct: (id: string) => void;
  setProducts: (products: ProductItem[]) => void;
  upsertMediaAsset: (asset: MediaAsset) => void;
  deleteMediaAsset: (id: string) => void;
  upsertForm: (form: FormDefinition) => void;
  deleteForm: (id: string) => void;
  addSubmission: (submission: FormSubmission, options?: { skipRemote?: boolean }) => void;
  updateSubmissionStatus: (id: string, status: FormSubmission['status']) => void;
  deleteSubmission: (id: string) => void;
  exportCmsJson: () => string;
  importCmsJson: (rawJson: string) => { ok: boolean; error?: string };
  resetToDefaults: () => void;
}

const CmsContext = createContext<CmsContextValue | null>(null);

function mergeCmsData(parsed: Partial<CmsData>): CmsData {
  const incomingSettings = { ...(parsed.settings || {}) } as Partial<SiteSettings> & {
    adminPasscode?: unknown;
  };
  delete incomingSettings.adminPasscode;

  return {
    ...DEFAULT_CMS_DATA,
    ...parsed,
    settings: {
      ...DEFAULT_CMS_DATA.settings,
      ...incomingSettings,
      social: {
        ...DEFAULT_CMS_DATA.settings.social,
        ...(parsed.settings?.social || {}),
      },
      cursor: {
        ...DEFAULT_CMS_DATA.settings.cursor,
        ...(parsed.settings?.cursor || {}),
      },
      navbarLogo: {
        ...DEFAULT_CMS_DATA.settings.navbarLogo,
        ...(parsed.settings?.navbarLogo || {}),
      },
      whatsapp: {
        ...DEFAULT_CMS_DATA.settings.whatsapp,
        ...(parsed.settings?.whatsapp || {}),
      },
      theme: {
        ...DEFAULT_CMS_DATA.settings.theme,
        ...(parsed.settings?.theme || {}),
      },
      menuPriceStyle: {
        ...DEFAULT_CMS_DATA.settings.menuPriceStyle,
        ...(parsed.settings?.menuPriceStyle || {}),
      },
      compression: {
        ...DEFAULT_CMS_DATA.settings.compression,
        ...(parsed.settings?.compression || {}),
      },
      maintenance: {
        ...DEFAULT_CMS_DATA.settings.maintenance,
        ...(parsed.settings?.maintenance || {}),
      },
      popup: {
        ...DEFAULT_CMS_DATA.settings.popup,
        ...(parsed.settings?.popup || {}),
      },
      footer: {
        ...DEFAULT_CMS_DATA.settings.footer,
        ...(parsed.settings?.footer || {}),
        brandDescription:
          parsed.settings?.footer?.brandDescription ??
          parsed.settings?.footerNote ??
          DEFAULT_CMS_DATA.settings.footer.brandDescription,
        exploreLinks: Array.isArray(parsed.settings?.footer?.exploreLinks)
          ? parsed.settings.footer.exploreLinks
          : DEFAULT_CMS_DATA.settings.footer.exploreLinks,
        secondaryLinks: Array.isArray(parsed.settings?.footer?.secondaryLinks)
          ? parsed.settings.footer.secondaryLinks
          : DEFAULT_CMS_DATA.settings.footer.secondaryLinks,
        bottomLinks: Array.isArray(parsed.settings?.footer?.bottomLinks)
          ? parsed.settings.footer.bottomLinks
          : DEFAULT_CMS_DATA.settings.footer.bottomLinks,
      },
    },
    homeHero: {
      ...DEFAULT_CMS_DATA.homeHero,
      ...(parsed.homeHero || {}),
    },
    navigation: Array.isArray(parsed.navigation) ? parsed.navigation : DEFAULT_CMS_DATA.navigation,
    homePillars: Array.isArray(parsed.homePillars)
      ? parsed.homePillars
      : DEFAULT_CMS_DATA.homePillars,
    pages: Array.isArray(parsed.pages) ? parsed.pages : DEFAULT_CMS_DATA.pages,
    events: Array.isArray(parsed.events) ? parsed.events : DEFAULT_CMS_DATA.events,
    menuCategories: Array.isArray(parsed.menuCategories)
      ? parsed.menuCategories
      : DEFAULT_CMS_DATA.menuCategories,
    catalog: Array.isArray(parsed.catalog) ? parsed.catalog : DEFAULT_CMS_DATA.catalog,
    products: Array.isArray(parsed.products) ? parsed.products : DEFAULT_CMS_DATA.products,
    media: Array.isArray(parsed.media) ? parsed.media : DEFAULT_CMS_DATA.media,
    forms: Array.isArray(parsed.forms) ? parsed.forms : DEFAULT_CMS_DATA.forms,
    submissions: Array.isArray(parsed.submissions)
      ? parsed.submissions
      : DEFAULT_CMS_DATA.submissions,
  };
}

function loadCachedCmsData(): CmsData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CMS_DATA;
    const parsed = JSON.parse(raw) as Partial<CmsData>;
    return mergeCmsData({ ...parsed, submissions: [] });
  } catch {
    return DEFAULT_CMS_DATA;
  }
}

function collectLocalMediaUrls(node: unknown, out: Set<string>): void {
  if (typeof node === 'string') {
    if (isIdbUrl(node) || node.startsWith('blob:')) {
      out.add(node);
    }
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectLocalMediaUrls(item, out);
    return;
  }
  if (node && typeof node === 'object') {
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      if (key === 'submissions') continue;
      collectLocalMediaUrls(val, out);
    }
  }
}

function replaceStringsDeep<T>(node: T, replacements: Map<string, string>): T {
  if (typeof node === 'string') {
    return (replacements.get(node) ?? node) as unknown as T;
  }
  if (Array.isArray(node)) {
    return node.map((item) => replaceStringsDeep(item, replacements)) as unknown as T;
  }
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      out[key] = key === 'submissions' ? val : replaceStringsDeep(val, replacements);
    }
    return out as T;
  }
  return node;
}

export function CmsProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<CmsData>(() => loadCachedCmsData());
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(false);
  const [adminId, setAdminId] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [hasPendingSave, setHasPendingSave] = useState<boolean>(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const isRemoteSyncRef = useRef(false);
  const dirtyForServerRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const saveSeqRef = useRef(0);
  const dataRef = useRef<CmsData>(data);
  const saveTimerRef = useRef<number | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const lastRemoteSyncAtRef = useRef<number>(0);
  const syncStatusRef = useRef<SyncStatus>('idle');

  dataRef.current = data;

  const localOnlyMediaCount = React.useMemo(() => {
    const found = new Set<string>();
    collectLocalMediaUrls(data, found);
    return found.size;
  }, [data]);

  useEffect(() => {
    syncStatusRef.current = syncStatus;
  }, [syncStatus]);

  // Keep global media optimizer preset synced with CMS Site Settings
  useEffect(() => {
    setActiveCompressionSettings(data.settings.compression);
  }, [data.settings.compression]);

  const refreshAuthStatus = useCallback(async () => {
    const status = await fetchAuthStatus();
    setAuthStatus(status);
    return status;
  }, []);

  const refreshRemoteCms = useCallback(async (force = false) => {
    const isBusySaving = () =>
      pendingSaveRef.current || dirtyForServerRef.current || syncStatusRef.current === 'saving';
    if (isBusySaving()) return;
    const now = Date.now();
    if (!force && now - lastRemoteSyncAtRef.current < 3000) return;
    lastRemoteSyncAtRef.current = now;

    const res = await fetchRemoteCms();
    if (!res.ok || !res.data) return;
    if (isBusySaving()) return;

    isRemoteSyncRef.current = true;
    setData((prev) => {
      const merged = mergeCmsData({
        ...res.data,
        submissions: prev.submissions,
      });
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...merged, submissions: [] }));
      } catch {
        // Ignore storage quota errors during background remote cache refresh
      }
      return merged;
    });
  }, []);

  // Hydrate storefront CMS data from Cloudflare KV / local backend on boot & whenever mobile tab resumes
  useEffect(() => {
    void refreshAuthStatus();
    void refreshRemoteCms(true);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshRemoteCms(true);
      }
    };

    const onPageShow = () => {
      void refreshRemoteCms(true);
    };

    const onFocus = () => {
      void refreshRemoteCms(false);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onFocus);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshAuthStatus, refreshRemoteCms]);

  // Fetch protected form submissions whenever an Admin signs in
  useEffect(() => {
    if (!isAdminAuthed) return;
    let active = true;
    fetchAdminSubmissionsApi().then((res) => {
      if (!active || !res.ok) return;
      isRemoteSyncRef.current = true;
      setData((prev) => ({
        ...prev,
        submissions: res.submissions,
      }));
    });
    return () => {
      active = false;
    };
  }, [isAdminAuthed]);

  // Set up real-time cross-tab synchronization so edits in Admin CMS update open site tabs live
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channelRef.current = channel;
        channel.onmessage = (ev: MessageEvent) => {
          const msg = ev.data as {
            type?: string;
            sender?: string;
            payload?: Partial<CmsData>;
          } | null;
          if (!msg || msg.sender === TAB_INSTANCE_ID) return;
          if (msg.type === 'cms-update' && msg.payload) {
            isRemoteSyncRef.current = true;
            setData((prev) =>
              mergeCmsData({
                ...msg.payload,
                submissions: prev.submissions,
              })
            );
          }
        };
      }
    } catch {
      // Fallback to storage listener below
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== STORAGE_KEY || !ev.newValue) return;
      try {
        const parsed = JSON.parse(ev.newValue) as Partial<CmsData>;
        isRemoteSyncRef.current = true;
        setData((prev) =>
          mergeCmsData({
            ...parsed,
            submissions: prev.submissions,
          })
        );
      } catch {
        // ignore malformed external storage payload
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      if (channel) {
        channel.close();
        channelRef.current = null;
      }
    };
  }, []);

  // Cache public CMS state locally, broadcast to open tabs, and persist admin edits to Cloudflare backend
  useEffect(() => {
    if (isRemoteSyncRef.current) {
      isRemoteSyncRef.current = false;
      return;
    }

    const publicSnapshot: CmsData = { ...data, submissions: [] };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(publicSnapshot));
    } catch {
      setStorageWarning(
        'Browser cache is full. Changes are still synced to your backend; try exporting a JSON backup if needed.'
      );
    }

    try {
      channelRef.current?.postMessage({
        type: 'cms-update',
        sender: TAB_INSTANCE_ID,
        payload: publicSnapshot,
      });
    } catch {
      // ignore broadcast errors
    }

    if (isAdminAuthed && dirtyForServerRef.current) {
      dirtyForServerRef.current = false;
      pendingSaveRef.current = true;
      setHasPendingSave(true);
      const seq = saveSeqRef.current;
      syncStatusRef.current = 'saving';
      setSyncStatus('saving');
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(async () => {
        saveTimerRef.current = null;
        const latestSnapshot: CmsData = { ...dataRef.current, submissions: [] };
        const res = await saveRemoteCms(latestSnapshot);
        if (seq !== saveSeqRef.current) {
          // A newer mutation arrived while this request was in-flight; keep saving state until newer write finishes
          return;
        }
        pendingSaveRef.current = false;
        setHasPendingSave(false);
        if (res.ok) {
          syncStatusRef.current = 'saved';
          setSyncStatus('saved');
          setStorageWarning(null);
        } else if (res.status === 401) {
          clearAuthSession();
          setIsAdminAuthed(false);
          setAdminId(null);
          syncStatusRef.current = 'error';
          setSyncStatus('error');
          setStorageWarning('Your admin session expired. Please sign in again to save changes.');
        } else {
          syncStatusRef.current = 'error';
          setSyncStatus('error');
          setStorageWarning(
            res.error || 'Could not sync changes to backend storage. Check your Cloudflare KV binding.'
          );
        }
      }, 150);
    }
  }, [data, isAdminAuthed]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Keep browser tab title synced with Admin CMS brandName & tagline
  useEffect(() => {
    const brand = data.settings.brandName?.trim();
    const tagline = data.settings.tagline?.trim();
    if (brand) {
      document.title = tagline ? `${brand} — ${tagline}` : brand;
    }
  }, [data.settings.brandName, data.settings.tagline]);

  // Keep browser favicon synced live with Admin CMS settings.faviconUrl
  useEffect(() => {
    let active = true;
    const rawUrl = data.settings.faviconUrl?.trim() || '';

    const applyFavicon = async () => {
      const resolved = rawUrl ? await resolveMediaUrl(rawUrl) : '';
      if (!active) return;

      const isSafe =
        !resolved ||
        resolved.startsWith('https://') ||
        resolved.startsWith('http://') ||
        resolved.startsWith('/') ||
        resolved.startsWith('blob:') ||
        resolved.startsWith('data:image/');
      if (!isSafe) return;

      const upsertLink = (id: string, rel: string) => {
        let link = document.getElementById(id) as HTMLLinkElement | null;
        if (!resolved) {
          if (link) link.remove();
          return;
        }
        if (!link) {
          link = document.createElement('link');
          link.id = id;
          link.rel = rel;
          document.head.appendChild(link);
        }
        link.href = resolved;
      };

      upsertLink('cms-dynamic-favicon', 'icon');
      upsertLink('cms-dynamic-apple-icon', 'apple-touch-icon');
    };

    applyFavicon();
    return () => {
      active = false;
    };
  }, [data.settings.faviconUrl]);

  // Apply live Theme CSS variables & Google Fonts dynamically whenever settings.theme changes
  useEffect(() => {
    const theme = data.settings.theme;
    const root = document.documentElement;
    root.style.setProperty('--cms-bg', theme.backgroundColor);
    root.style.setProperty('--cms-surface', theme.surfaceColor);
    root.style.setProperty('--cms-surface-tint', theme.surfaceTintColor);
    root.style.setProperty('--cms-text', theme.textColor);
    root.style.setProperty('--cms-text-muted', theme.mutedTextColor);
    root.style.setProperty('--cms-accent', theme.accentColor);
    root.style.setProperty('--cms-dark-band', theme.darkBandColor);
    root.style.setProperty('--cms-radius', `${theme.cardRadiusPx}px`);
    root.style.setProperty('--cms-inner-radius', `${Math.max(4, theme.cardRadiusPx - 8)}px`);
    root.style.setProperty(
      '--cms-font-display',
      `"${theme.displayFont}", -apple-system, BlinkMacSystemFont, sans-serif`
    );
    root.style.setProperty(
      '--cms-font-body',
      `"${theme.bodyFont}", -apple-system, BlinkMacSystemFont, sans-serif`
    );
    root.style.setProperty(
      '--cms-font-mono',
      `"${theme.monoFont}", ui-monospace, SFMono-Regular, monospace`
    );

    const uniqueFonts = Array.from(
      new Set([theme.displayFont, theme.bodyFont, theme.monoFont].filter(Boolean))
    );
    const familiesParam = uniqueFonts
      .map((font) => `family=${encodeURIComponent(font)}:wght@400;500;600;700`)
      .join('&');
    const href = `https://fonts.googleapis.com/css2?${familiesParam}&display=swap`;

    let linkEl = document.getElementById('cms-dynamic-fonts') as HTMLLinkElement | null;
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = 'cms-dynamic-fonts';
      linkEl.rel = 'stylesheet';
      document.head.appendChild(linkEl);
    }
    if (linkEl.href !== href) {
      linkEl.href = href;
    }
  }, [data.settings.theme]);

  const mutate = useCallback((updater: (prev: CmsData) => CmsData) => {
    saveSeqRef.current += 1;
    dirtyForServerRef.current = true;
    pendingSaveRef.current = true;
    setHasPendingSave(true);
    setData((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const setupAdmin = useCallback(
    async (id: string, password: string) => {
      const res = await setupAdminAccount(id, password);
      if (res.ok && res.adminId) {
        setIsAdminAuthed(true);
        setAdminId(res.adminId);
        setSyncStatus('saved');
        await refreshAuthStatus();
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },
    [refreshAuthStatus]
  );

  const loginAdmin = useCallback(
    async (id: string, password: string) => {
      const res = await loginAdminAccount(id, password);
      if (res.ok && res.adminId) {
        setIsAdminAuthed(true);
        setAdminId(res.adminId);
        setSyncStatus('saved');
        await refreshAuthStatus();
        return { ok: true };
      }
      return { ok: false, setupRequired: res.setupRequired, error: res.error };
    },
    [refreshAuthStatus]
  );

  const changeAdminCredentials = useCallback(
    async (input: { currentPassword: string; newAdminId: string; newPassword: string }) => {
      const res = await changeAdminCredentialsApi(input);
      if (res.ok && res.adminId) {
        setAdminId(res.adminId);
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },
    []
  );

  const logoutAdmin = useCallback(() => {
    clearAuthSession();
    dirtyForServerRef.current = false;
    pendingSaveRef.current = false;
    setHasPendingSave(false);
    setIsAdminAuthed(false);
    setAdminId(null);
    syncStatusRef.current = 'idle';
    setSyncStatus('idle');
    // Clear private inbox submissions from client memory on logout
    isRemoteSyncRef.current = true;
    setData((prev) => ({ ...prev, submissions: [] }));
  }, []);

  const updateSettings = useCallback(
    (settings: Partial<SiteSettings>) => {
      mutate((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...settings },
      }));
    },
    [mutate]
  );

  const setNavigation = useCallback(
    (items: NavMenuItem[]) => {
      mutate((prev) => ({
        ...prev,
        navigation: items.map((item, idx) => ({ ...item, order: idx + 1 })),
      }));
    },
    [mutate]
  );

  const updateHomeHero = useCallback(
    (homeHero: HomeHeroConfig) => {
      mutate((prev) => ({ ...prev, homeHero }));
    },
    [mutate]
  );

  const setHomePillars = useCallback(
    (homePillars: HomePillarSection[]) => {
      mutate((prev) => ({
        ...prev,
        homePillars: homePillars.map((p, i) => ({ ...p, order: i + 1 })),
      }));
    },
    [mutate]
  );

  const upsertHomePillar = useCallback(
    (pillar: HomePillarSection) => {
      mutate((prev) => {
        const exists = prev.homePillars.some((p) => p.id === pillar.id);
        const list = exists
          ? prev.homePillars.map((p) => (p.id === pillar.id ? pillar : p))
          : [...prev.homePillars, pillar];
        return { ...prev, homePillars: list.sort((a, b) => a.order - b.order) };
      });
    },
    [mutate]
  );

  const deleteHomePillar = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        homePillars: prev.homePillars.filter((p) => p.id !== id),
      }));
    },
    [mutate]
  );

  const upsertPage = useCallback(
    (page: CmsPage) => {
      const normalizedSlug = page.slug.startsWith('/')
        ? page.slug.toLowerCase()
        : `/${page.slug.toLowerCase()}`;
      const cleanPage: CmsPage = { ...page, slug: normalizedSlug.replace(/\s+/g, '-') };
      mutate((prev) => {
        const exists = prev.pages.some((p) => p.id === cleanPage.id);
        const pages = exists
          ? prev.pages.map((p) => (p.id === cleanPage.id ? cleanPage : p))
          : [...prev.pages, cleanPage];
        return { ...prev, pages };
      });
    },
    [mutate]
  );

  const deletePage = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        pages: prev.pages.filter((p) => p.id !== id),
      }));
    },
    [mutate]
  );

  const upsertEvent = useCallback(
    (event: WorkshopEvent) => {
      const cleanSlug = event.slug
        .trim()
        .toLowerCase()
        .replace(/^\/+/, '')
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-');
      const cleanEvent: WorkshopEvent = {
        ...event,
        slug: cleanSlug || `event-${Date.now().toString(36)}`,
      };
      mutate((prev) => {
        const exists = prev.events.some((e) => e.id === cleanEvent.id);
        const events = exists
          ? prev.events.map((e) => (e.id === cleanEvent.id ? cleanEvent : e))
          : [...prev.events, cleanEvent];
        return { ...prev, events: events.sort((a, b) => a.order - b.order) };
      });
    },
    [mutate]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));
    },
    [mutate]
  );

  const setEvents = useCallback(
    (events: WorkshopEvent[]) => {
      mutate((prev) => ({
        ...prev,
        events: events.map((e, i) => ({ ...e, order: i + 1 })),
      }));
    },
    [mutate]
  );

  const setMenuCategories = useCallback(
    (categories: string[]) => {
      const cleaned = Array.from(
        new Set(categories.map((c) => c.trim()).filter(Boolean))
      );
      mutate((prev) => ({
        ...prev,
        menuCategories: cleaned,
      }));
    },
    [mutate]
  );

  const upsertCatalogItem = useCallback(
    (item: CatalogItem) => {
      mutate((prev) => {
        const exists = prev.catalog.some((c) => c.id === item.id);
        const catalog = exists
          ? prev.catalog.map((c) => (c.id === item.id ? item : c))
          : [...prev.catalog, item];
        return { ...prev, catalog: catalog.sort((a, b) => a.order - b.order) };
      });
    },
    [mutate]
  );

  const deleteCatalogItem = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        catalog: prev.catalog.filter((c) => c.id !== id),
      }));
    },
    [mutate]
  );

  const upsertProduct = useCallback(
    (product: ProductItem) => {
      mutate((prev) => {
        const exists = prev.products.some((p) => p.id === product.id);
        const products = exists
          ? prev.products.map((p) => (p.id === product.id ? product : p))
          : [...prev.products, product];
        return { ...prev, products: products.sort((a, b) => a.order - b.order) };
      });
    },
    [mutate]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
    },
    [mutate]
  );

  const setProducts = useCallback(
    (products: ProductItem[]) => {
      mutate((prev) => ({
        ...prev,
        products: products.map((p, i) => ({ ...p, order: i + 1 })),
      }));
    },
    [mutate]
  );

  const upsertMediaAsset = useCallback(
    (asset: MediaAsset) => {
      mutate((prev) => {
        const exists = prev.media.some((m) => m.id === asset.id);
        const media = exists
          ? prev.media.map((m) => (m.id === asset.id ? asset : m))
          : [asset, ...prev.media];
        return { ...prev, media };
      });
    },
    [mutate]
  );

  const deleteMediaAsset = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        media: prev.media.filter((m) => m.id !== id),
      }));
    },
    [mutate]
  );

  const upsertForm = useCallback(
    (form: FormDefinition) => {
      mutate((prev) => {
        const exists = prev.forms.some((f) => f.id === form.id);
        const forms = exists
          ? prev.forms.map((f) => (f.id === form.id ? form : f))
          : [...prev.forms, form];
        return { ...prev, forms };
      });
    },
    [mutate]
  );

  const deleteForm = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        forms: prev.forms.filter((f) => f.id !== id),
      }));
    },
    [mutate]
  );

  const addSubmission = useCallback(
    (submission: FormSubmission, options?: { skipRemote?: boolean }) => {
      if (!options?.skipRemote) {
        // Persist public form submission directly to the server-side protected inbox & SMTP mailer
        void submitPublicFormApi(submission);
      }
      isRemoteSyncRef.current = true;
      setData((prev) => ({
        ...prev,
        submissions: [submission, ...prev.submissions],
      }));
    },
    []
  );

  const updateSubmissionStatus = useCallback((id: string, status: FormSubmission['status']) => {
    void updateAdminSubmissionStatusApi(id, status);
    isRemoteSyncRef.current = true;
    setData((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => (s.id === id ? { ...s, status } : s)),
    }));
  }, []);

  const deleteSubmission = useCallback((id: string) => {
    void deleteAdminSubmissionApi(id);
    isRemoteSyncRef.current = true;
    setData((prev) => ({
      ...prev,
      submissions: prev.submissions.filter((s) => s.id !== id),
    }));
  }, []);

  const exportCmsJson = useCallback(() => JSON.stringify(data, null, 2), [data]);

  const importCmsJson = useCallback((rawJson: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<CmsData>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.settings ||
        !Array.isArray(parsed.pages)
      ) {
        return { ok: false, error: 'Invalid CMS backup structure.' };
      }
      saveSeqRef.current += 1;
      dirtyForServerRef.current = true;
      pendingSaveRef.current = true;
      setHasPendingSave(true);
      setData({
        ...mergeCmsData(parsed),
        updatedAt: new Date().toISOString(),
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON file.' };
    }
  }, []);

  const resetToDefaults = useCallback(() => {
    saveSeqRef.current += 1;
    dirtyForServerRef.current = true;
    pendingSaveRef.current = true;
    setHasPendingSave(true);
    setData({ ...DEFAULT_CMS_DATA, updatedAt: new Date().toISOString() });
    setStorageWarning(null);
  }, []);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (!isAdminAuthed) return false;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    dirtyForServerRef.current = false;
    pendingSaveRef.current = true;
    setHasPendingSave(true);
    const seq = ++saveSeqRef.current;
    syncStatusRef.current = 'saving';
    setSyncStatus('saving');
    const res = await saveRemoteCms({ ...dataRef.current, submissions: [] });
    if (seq === saveSeqRef.current) {
      pendingSaveRef.current = false;
      setHasPendingSave(false);
    }
    if (res.ok) {
      syncStatusRef.current = 'saved';
      setSyncStatus('saved');
      setStorageWarning(null);
      return true;
    }
    if (res.status === 401) {
      clearAuthSession();
      setIsAdminAuthed(false);
      setAdminId(null);
      syncStatusRef.current = 'error';
      setSyncStatus('error');
      setStorageWarning('Your admin session expired. Please sign in again to save changes.');
      return false;
    }
    syncStatusRef.current = 'error';
    setSyncStatus('error');
    setStorageWarning(
      res.error || 'Could not sync changes to backend storage. Check your Cloudflare KV binding.'
    );
    return false;
  }, [isAdminAuthed]);

  const syncLocalMediaToCloud = useCallback(async (): Promise<{
    migrated: number;
    failed: number;
    missingLocal: number;
    lastError?: string;
  }> => {
    if (!isAdminAuthed) return { migrated: 0, failed: 0, missingLocal: 0 };
    const found = new Set<string>();
    collectLocalMediaUrls(dataRef.current, found);
    if (found.size === 0) return { migrated: 0, failed: 0, missingLocal: 0 };

    const replacements = new Map<string, string>();
    let migrated = 0;
    let failed = 0;
    let missingLocal = 0;
    let lastError: string | undefined;

    for (const localUrl of found) {
      if (!isIdbUrl(localUrl)) {
        failed += 1;
        missingLocal += 1;
        lastError = 'Temporary session URL expired; please re-upload the file.';
        continue;
      }
      const record = await readBlobFromIdbUrl(localUrl);
      if (!record?.blob) {
        failed += 1;
        missingLocal += 1;
        lastError = 'File was saved in a different browser or cleared from cache; please re-upload it.';
        continue;
      }
      try {
        const saved = await saveBlobToMediaStore(record.blob, {
          fileName: record.fileName,
          originalBytes: record.blob.size,
        });
        if (saved.storage === 'cloud' && saved.url && !isIdbUrl(saved.url)) {
          replacements.set(localUrl, saved.url);
          migrated += 1;
        } else {
          failed += 1;
          lastError = saved.uploadError || 'Could not upload file to cloud storage.';
        }
      } catch (err) {
        failed += 1;
        lastError = err instanceof Error ? err.message : 'File upload failed.';
      }
    }

    if (replacements.size > 0) {
      const updated: CmsData = {
        ...replaceStringsDeep(dataRef.current, replacements),
        updatedAt: new Date().toISOString(),
      };
      dataRef.current = updated;
      saveSeqRef.current += 1;
      dirtyForServerRef.current = true;
      pendingSaveRef.current = true;
      setHasPendingSave(true);
      setData(updated);
      await saveNow();
    }

    return { migrated, failed, missingLocal, lastError };
  }, [isAdminAuthed, saveNow]);

  return (
    <CmsContext.Provider
      value={{
        data,
        isAdminAuthed,
        adminId,
        authStatus,
        syncStatus,
        hasPendingSave,
        localOnlyMediaCount,
        storageWarning,
        clearStorageWarning: () => setStorageWarning(null),
        saveNow,
        syncLocalMediaToCloud,
        refreshRemoteCms,
        refreshAuthStatus,
        setupAdmin,
        loginAdmin,
        changeAdminCredentials,
        logoutAdmin,
        updateSettings,
        setNavigation,
        updateHomeHero,
        setHomePillars,
        upsertHomePillar,
        deleteHomePillar,
        upsertPage,
        deletePage,
        upsertEvent,
        deleteEvent,
        setEvents,
        setMenuCategories,
        upsertCatalogItem,
        deleteCatalogItem,
        upsertProduct,
        deleteProduct,
        setProducts,
        upsertMediaAsset,
        deleteMediaAsset,
        upsertForm,
        deleteForm,
        addSubmission,
        updateSubmissionStatus,
        deleteSubmission,
        exportCmsJson,
        importCmsJson,
        resetToDefaults,
      }}
    >
      {children}
    </CmsContext.Provider>
  );
}

export function useCms(): CmsContextValue {
  const ctx = useContext(CmsContext);
  if (!ctx) throw new Error('useCms must be used within a CmsProvider');
  return ctx;
}
