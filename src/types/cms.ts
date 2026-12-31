export type MediaType = 'photo' | 'video';
export type VideoSourceType = 'direct' | 'youtube' | 'vimeo';

export type HeroMediaMode = 'video' | 'image' | 'carousel';

export type CatalogCategory = 'beans' | 'cafe-menu' | 'training' | 'baking' | 'events' | 'equipment';

export type FormFieldType = 'text' | 'email' | 'tel' | 'select' | 'textarea' | 'date' | 'file';
export type FormDeliveryMode = 'smtp' | 'mailto' | 'formsubmit' | 'webhook';

export type CursorPresetId =
  | 'minimal-ring'
  | 'coffee-bean'
  | 'espresso-cup'
  | 'editorial-cross'
  | 'warm-dot';

export interface CursorSettings {
  enabled: boolean;
  mode: 'preset' | 'custom-image';
  preset: CursorPresetId;
  customImageUrl: string;
  size: number; // px (20 - 64)
  hotspot: 'center' | 'top-left';
  scaleOnHover: boolean;
  accentColor: string;
}

export interface NavbarLogoConfig {
  mode: 'text' | 'image' | 'image-and-text';
  imageUrl: string;
  lightImageUrl?: string;
  heightPx: number; // 24 - 56
  altText: string;
}

export interface WhatsAppConfig {
  enabled: boolean;
  label: string;
  phoneNumber: string;
  prefilledMessage: string;
  customUrl: string;
}

export type ThemePresetId =
  | 'agrovas-botanical'
  | 'espresso-atelier'
  | 'himalayan-slate'
  | 'terracotta-roast'
  | 'custom';

export type SiteBackgroundPattern = 'none' | 'dots' | 'grid' | 'paper-grain';

export interface ThemeSettings {
  preset: ThemePresetId;
  backgroundColor: string;
  surfaceColor: string;
  surfaceTintColor: string;
  textColor: string;
  mutedTextColor: string;
  accentColor: string;
  darkBandColor: string;
  backgroundImageUrl: string;
  backgroundPattern: SiteBackgroundPattern;
  backgroundOverlayOpacity: number; // 0 - 0.95
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  cardRadiusPx: number; // 0 - 32
}

export interface NavMenuItem {
  id: string;
  label: string;
  target: string; // e.g. '/cafe', '/roastery', or 'https://...'
  openInNewTab?: boolean;
  visible: boolean;
  order: number;
}

export type PopupStyle = 'modal' | 'slide-in' | 'banner';
export type PopupPurpose = 'promo' | 'signup' | 'privacy';
export type PopupPosition = 'center' | 'bottom-right' | 'bottom-left' | 'top' | 'bottom';
export type PopupFrequency = 'once-per-session' | 'once-per-visitor' | 'always';

export interface SitePopupConfig {
  enabled: boolean;
  style: PopupStyle;
  purpose: PopupPurpose;
  position: PopupPosition;
  eyebrow: string;
  headline: string;
  body: string;
  imageUrl?: string;
  ctaLabel: string;
  ctaTarget: string;
  ctaOpenInNewTab?: boolean;
  dismissLabel: string;
  signupPlaceholder?: string;
  signupSuccessMessage?: string;
  delaySeconds: number;
  frequency: PopupFrequency;
  targetPages: 'all' | 'home-only' | 'custom';
  customSlugs?: string;
}

export interface FooterLinkItem {
  id: string;
  label: string;
  target: string;
  openInNewTab?: boolean;
}

export interface FooterSettings {
  brandDescription: string;
  exploreHeading: string;
  useMainNavInExplore: boolean;
  exploreLinks: FooterLinkItem[];
  secondaryHeading: string;
  secondaryLinks: FooterLinkItem[];
  contactHeading: string;
  showContactInfo: boolean;
  showSocialLinks: boolean;
  copyrightText: string;
  bottomLinks: FooterLinkItem[];
  showAdminLink: boolean;
}

export interface MenuPriceStyle {
  fontSizePx: number; // 12 - 28
  bold: boolean;
  italic: boolean;
  color: string; // empty = inherit theme color, or hex e.g. '#07503F'
}

export type CompressionQualityPreset = 'balanced' | 'maximum' | 'high-quality';

export interface MediaCompressionSettings {
  enabled: boolean;
  preset: CompressionQualityPreset;
  compressFormAttachments: boolean;
  lazyLoadImages: boolean;
}

export interface MaintenanceSettings {
  enabled: boolean;
  eyebrow: string;
  headline: string;
  message: string;
}

export interface SiteSettings {
  brandName: string;
  tagline: string;
  address: string;
  phones: string[];
  primaryEmail: string;
  openingHours: string;
  footerNote: string;
  social: {
    instagram: string;
    facebook: string;
    youtube: string;
    tiktok: string;
  };
  cursor: CursorSettings;
  navbarLogo: NavbarLogoConfig;
  faviconUrl?: string;
  whatsapp: WhatsAppConfig;
  theme: ThemeSettings;
  popup: SitePopupConfig;
  footer: FooterSettings;
  menuPriceStyle: MenuPriceStyle;
  compression: MediaCompressionSettings;
  maintenance: MaintenanceSettings;
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  posterUrl?: string;
}

export interface HomeHeroConfig {
  mode: HeroMediaMode;
  eyebrow: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  ctaTarget: string;
  // Primary Video mode
  videoUrl: string;
  videoPosterUrl: string;
  videoMuted: boolean;
  videoLoop: boolean;
  // Single Image mode
  imageUrl: string;
  // Carousel mode
  carouselAutoPlay: boolean;
  carouselIntervalMs: number;
  carouselSlides: HeroSlide[];
}

export type HomePillarLayout =
  | 'media-left'
  | 'dark-split'
  | 'editorial-stack'
  | 'media-right'
  | 'forest-split';

export interface HomePillarSection {
  id: string;
  indexLabel: string; // e.g. '01'
  eyebrow: string;
  title: string;
  lead: string;
  body: string;
  detailLine: string; // e.g. 'Daily · 7:00 AM – 8:30 PM'
  ctaLabel: string;
  targetSlug: string; // e.g. '/cafe'
  layout: HomePillarLayout;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  videoPosterUrl?: string;
  visible: boolean;
  order: number;
}

export type PageLayoutTemplate =
  | 'menu-atelier'
  | 'dark-roastery'
  | 'academy-studio'
  | 'editorial-magazine'
  | 'contact-minimal';

export type PageBlockType =
  | 'text-media'
  | 'editorial-prose'
  | 'menu-pricing'
  | 'products-grid'
  | 'curriculum'
  | 'branches-grid'
  | 'events-grid'
  | 'carousel'
  | 'media-gallery'
  | 'pdf-viewer'
  | 'form-embed';

export interface CurriculumModule {
  id: string;
  code: string; // e.g. 'Module 01'
  duration: string; // e.g. 'Days 1 – 3'
  title: string;
  summary: string;
  topics: string[];
  outcome?: string;
}

export interface BranchLocationCard {
  id: string;
  name: string;
  city: string;
  tag: string; // e.g. 'Flagship Studio'
  address: string;
  hours: string;
  phone: string;
  email?: string;
  facilities: string[];
  mapUrl?: string;
  imageUrl: string;
  whatsappMessage?: string;
}

export interface PageBlock {
  id: string;
  type: PageBlockType;
  heading: string;
  eyebrow?: string;
  body?: string;
  quote?: string;
  mediaType?: 'image' | 'video';
  mediaUrl?: string;
  posterUrl?: string;
  alignment?: 'left' | 'right' | 'full';
  // For menu-pricing block
  catalogCategory?: CatalogCategory | 'all';
  // For form-embed block
  formId?: string;
  // For media-gallery block
  galleryTopic?: 'all' | MediaAsset['category'];
  // For carousel block
  slides?: HeroSlide[];
  // For pdf-viewer block (view-only, non-downloadable)
  pdfDocuments?: EventPdfDocument[];
  // For curriculum block (Training & Baking syllabi)
  curriculumModules?: CurriculumModule[];
  // For branches-grid block (Training & Baking branch location cards)
  branches?: BranchLocationCard[];
}

export interface CmsPage {
  id: string;
  slug: string; // e.g. '/cafe', '/roastery', '/events-workshops', '/house-menu'
  title: string;
  eyebrow: string;
  intro: string;
  layout: PageLayoutTemplate;
  heroMediaType: 'video' | 'image' | 'carousel';
  heroMediaUrl: string;
  heroPosterUrl?: string;
  heroSlides?: HeroSlide[];
  published: boolean;
  blocks: PageBlock[];
}

export interface EventPdfDocument {
  id: string;
  title: string;
  description: string;
  fileName: string;
  fileUrl: string;
  fileSizeLabel?: string;
}

export interface EventGalleryItem {
  id: string;
  url: string;
  caption: string;
  mediaType?: 'image' | 'video';
  posterUrl?: string;
}

export interface EventHighlightItem {
  id: string;
  label: string;
  detail: string;
}

export type EventSectionType =
  | 'text-media'
  | 'editorial-prose'
  | 'highlights'
  | 'pdf-document'
  | 'gallery'
  | 'form-embed';

export interface EventPageSection {
  id: string;
  type: EventSectionType;
  eyebrow?: string;
  heading: string;
  body?: string;
  mediaType?: 'image' | 'video';
  mediaUrl?: string;
  posterUrl?: string;
  alignment?: 'left' | 'right' | 'full';
  highlights?: EventHighlightItem[];
  pdfDocuments?: EventPdfDocument[];
  galleryItems?: EventGalleryItem[];
  formId?: string;
  customForm?: FormDefinition;
}

export interface WorkshopEvent {
  id: string;
  slug: string; // URL segment under /events-workshops/:slug
  title: string;
  categoryLabel: string;
  dateLabel: string;
  locationLabel: string;
  priceNpr: number;
  seatsLabel: string;
  summary: string;
  coverImageUrl: string;
  heroMediaType: 'image' | 'video';
  heroVideoUrl?: string;
  published: boolean;
  featured: boolean;
  order: number;
  sections: EventPageSection[];
}

export interface CatalogItem {
  id: string;
  name: string;
  category: CatalogCategory;
  subcategory: string;
  priceNpr: number;
  unitLabel: string;
  description: string;
  notes: string;
  availabilityLabel: string;
  imageUrl: string;
  available: boolean;
  order: number;
}

export interface MediaAsset {
  id: string;
  title: string;
  caption: string;
  type: MediaType;
  url: string;
  posterUrl?: string;
  videoSource?: VideoSourceType;
  category: 'cafe' | 'roastery' | 'training' | 'baking' | 'events';
  createdAt: string;
}

export interface FormFieldConfig {
  id: string;
  name: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder: string;
  options?: string[];
  accept?: string;
  maxSizeMb?: number;
}

export interface FormDefinition {
  id: string;
  name: string;
  heading: string;
  description: string;
  targetEmail: string;
  ccEmail?: string;
  subjectPrefix: string;
  submitLabel: string;
  successMessage: string;
  deliveryMode: FormDeliveryMode;
  webhookUrl?: string;
  active: boolean;
  fields: FormFieldConfig[];
}

export interface FormSubmissionAttachment {
  id: string;
  fieldName: string;
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface FormSubmission {
  id: string;
  formId: string;
  formName: string;
  targetEmail: string;
  submittedAt: string;
  status: 'new' | 'read' | 'replied' | 'archived';
  deliveryMethod: FormDeliveryMode;
  deliveryNote: string;
  payload: Record<string, string>;
  attachments?: FormSubmissionAttachment[];
}

export interface ProductItem {
  id: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  whatsappButtonLabel: string;
  whatsappMessage: string;
  whatsappPhoneOverride?: string;
  published: boolean;
  order: number;
}

export interface CmsData {
  version: number;
  updatedAt: string;
  settings: SiteSettings;
  navigation: NavMenuItem[];
  homeHero: HomeHeroConfig;
  homePillars: HomePillarSection[];
  pages: CmsPage[];
  events: WorkshopEvent[];
  menuCategories: string[];
  catalog: CatalogItem[];
  products: ProductItem[];
  media: MediaAsset[];
  forms: FormDefinition[];
  submissions: FormSubmission[];
}
