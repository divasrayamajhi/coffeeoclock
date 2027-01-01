import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  MapPin,
  Paperclip,
  Play,
  Users,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  EventGalleryItem,
  EventPageSection,
  EventPdfDocument,
  WorkshopEvent,
} from '../../types/cms';
import { formatNpr } from '../../utils/mediaUtils';
import { useResolvedMediaUrl } from '../../utils/mediaStore';
import { MediaRenderer } from '../MediaRenderer';
import { ParallaxFrame, ScrollReveal } from '../ScrollMotion';
import { ViewOnlyPdfViewer } from '../ViewOnlyPdfViewer';
import { CmsFormEmbed } from './CmsFormEmbed';

function isSafePdfHref(url: string): boolean {
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('/') ||
    url.startsWith('blob:') ||
    url.startsWith('data:application/pdf')
  );
}

interface EventDetailViewProps {
  event: WorkshopEvent;
  onNavigate: (path: string) => void;
  scrollToRegister?: boolean;
}

export function EventDetailView({
  event,
  onNavigate,
  scrollToRegister = false,
}: EventDetailViewProps) {
  const { data } = useCms();
  const { theme } = data.settings;
  const outerRadius = `${theme.cardRadiusPx}px`;
  const innerRadius = `${Math.max(4, theme.cardRadiusPx - 8)}px`;

  const firstFormSection = event.sections.find((s) => s.type === 'form-embed');
  const activeRegForm = firstFormSection?.customForm
    ? firstFormSection.customForm
    : data.forms.find((f) => f.id === firstFormSection?.formId && f.active);
  const hasRegistrationForm = Boolean(firstFormSection && (!firstFormSection.customForm || firstFormSection.customForm.active));
  const supportsAttachments = Boolean(activeRegForm?.fields.some((f) => f.type === 'file'));

  const handleScrollToRegister = () => {
    const el = document.getElementById('event-register');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    if (!scrollToRegister) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById('event-register');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [event.id, scrollToRegister]);

  return (
    <div className="min-h-screen" style={{ color: theme.textColor }}>
      {/* Event Hero Architectural Shell */}
      <section className="px-3 sm:px-4 lg:px-5 pt-6 pb-8">
        <div
          className="max-w-[1360px] mx-auto border border-black/8 p-6 sm:p-10 lg:p-12"
          style={{
            backgroundColor: theme.surfaceTintColor,
            borderRadius: outerRadius,
          }}
        >
          <button
            type="button"
            onClick={() => onNavigate('/events-workshops')}
            className="inline-flex items-center gap-2 text-xs font-medium hover:opacity-80 mb-8 cursor-pointer"
            style={{ color: theme.accentColor }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Events &amp; Workshops</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <ScrollReveal className="lg:col-span-6 space-y-5">
              <div
                className="text-xs font-medium tracking-[0.14em]"
                style={{ color: theme.accentColor }}
              >
                {event.categoryLabel}
              </div>

              <h1
                className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.03]"
                style={{ textWrap: 'balance', color: theme.textColor }}
              >
                {event.title}
              </h1>

              <p className="text-base leading-relaxed" style={{ color: theme.mutedTextColor }}>
                {event.summary}
              </p>

              {/* Key Event Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                <div
                  className="p-3.5 border border-black/8 flex items-start gap-2.5"
                  style={{ backgroundColor: theme.surfaceColor, borderRadius: innerRadius }}
                >
                  <Calendar className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.accentColor }} />
                  <div>
                    <div className="opacity-60">Schedule</div>
                    <div className="font-medium mt-0.5">{event.dateLabel}</div>
                  </div>
                </div>

                <div
                  className="p-3.5 border border-black/8 flex items-start gap-2.5"
                  style={{ backgroundColor: theme.surfaceColor, borderRadius: innerRadius }}
                >
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.accentColor }} />
                  <div>
                    <div className="opacity-60">Venue</div>
                    <div className="font-medium mt-0.5">{event.locationLabel}</div>
                  </div>
                </div>

                <div
                  className="p-3.5 border border-black/8 flex items-start gap-2.5"
                  style={{ backgroundColor: theme.surfaceColor, borderRadius: innerRadius }}
                >
                  <Users className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.accentColor }} />
                  <div>
                    <div className="opacity-60">Capacity</div>
                    <div className="font-medium mt-0.5">{event.seatsLabel}</div>
                  </div>
                </div>

                <div
                  className="p-3.5 border border-black/8 flex items-start justify-between gap-2.5"
                  style={{ backgroundColor: theme.surfaceColor, borderRadius: innerRadius }}
                >
                  <div>
                    <div className="opacity-60">Registration Fee</div>
                    <div className="font-mono text-sm font-semibold tabular-nums mt-0.5">
                      {event.priceNpr > 0 ? formatNpr(event.priceNpr) : 'Free Entry'}
                    </div>
                  </div>
                </div>
              </div>

              {hasRegistrationForm && (
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleScrollToRegister}
                    className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold rounded-full text-white hover:opacity-90 transition-opacity cursor-pointer"
                    style={{ backgroundColor: theme.accentColor }}
                  >
                    <span>Register Online</span>
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {supportsAttachments && (
                    <span
                      className="inline-flex items-center gap-1.5 text-xs"
                      style={{ color: theme.mutedTextColor }}
                    >
                      <Paperclip className="w-3.5 h-3.5" style={{ color: theme.accentColor }} />
                      <span>File attachments supported</span>
                    </span>
                  )}
                </div>
              )}
            </ScrollReveal>

            <div className="lg:col-span-6">
              <div style={{ borderRadius: innerRadius }} className="parallax-clip">
                <ParallaxFrame
                  intensity={20}
                  disabled={event.heroMediaType === 'video'}
                  className="aspect-[4/3] bg-black/10"
                >
                  <MediaRenderer
                    src={
                      event.heroMediaType === 'video' && event.heroVideoUrl
                        ? event.heroVideoUrl
                        : event.coverImageUrl
                    }
                    alt={event.title}
                    mediaType={event.heroMediaType === 'video' ? 'video' : 'image'}
                    posterUrl={event.coverImageUrl}
                    backgroundVideo={event.heroMediaType === 'video'}
                    autoPlay={true}
                    muted={true}
                    loop={true}
                    controls={false}
                    className="w-full h-full object-cover"
                    fallbackTitle={event.title}
                  />
                </ParallaxFrame>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Modular Event Detail Sections (Text/Media, Highlights, PDF Files, Gallery, Form) */}
      <div className="px-3 sm:px-4 lg:px-5 pb-16 space-y-6 lg:space-y-8">
        {event.sections.map((section, idx) => (
          <EventSectionRenderer
            key={section.id}
            section={section}
            index={idx}
            eventTitle={event.title}
            isPrimaryForm={firstFormSection?.id === section.id}
          />
        ))}
      </div>
    </div>
  );
}

function EventSectionRenderer({
  section,
  index,
  eventTitle,
  isPrimaryForm,
}: {
  section: EventPageSection;
  index: number;
  eventTitle: string;
  isPrimaryForm: boolean;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const outerRadius = `${theme.cardRadiusPx}px`;
  const innerRadius = `${Math.max(4, theme.cardRadiusPx - 8)}px`;

  const panelStyle: React.CSSProperties = {
    backgroundColor: index % 2 === 1 ? theme.surfaceTintColor : theme.surfaceColor,
    color: theme.textColor,
    borderRadius: outerRadius,
  };
  const panelCls = 'max-w-[1360px] mx-auto border border-black/8 p-6 sm:p-10 lg:p-12';

  if (section.type === 'text-media') {
    const isFull = section.alignment === 'full';
    const isLeft = section.alignment === 'left';

    return (
      <section className={panelCls} style={panelStyle}>
        <ScrollReveal>
          {isFull ? (
            <div className="space-y-8">
              <div className="max-w-2xl">
                {section.eyebrow && (
                  <p
                    className="text-xs font-medium tracking-[0.14em] mb-3"
                    style={{ color: theme.accentColor }}
                  >
                    {section.eyebrow}
                  </p>
                )}
                <h2 className="font-editorial text-3xl lg:text-4xl font-medium leading-tight">
                  {section.heading}
                </h2>
                {section.body && (
                  <p
                    className="mt-4 text-sm lg:text-base leading-[1.8]"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {section.body}
                  </p>
                )}
              </div>
              {section.mediaUrl && (
                <div style={{ borderRadius: innerRadius }} className="parallax-clip">
                  <ParallaxFrame
                    intensity={20}
                    disabled={section.mediaType === 'video'}
                    className="aspect-[16/9] max-h-[480px] bg-black/10"
                  >
                    <MediaRenderer
                      src={section.mediaUrl}
                      alt={section.heading}
                      mediaType={section.mediaType || 'image'}
                      posterUrl={section.posterUrl}
                      backgroundVideo={section.mediaType === 'video'}
                      autoPlay={true}
                      muted={true}
                      loop={true}
                      controls={false}
                      className="w-full h-full object-cover"
                    />
                  </ParallaxFrame>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className={`lg:col-span-5 ${isLeft ? 'lg:order-2' : 'lg:order-1'}`}>
                {section.eyebrow && (
                  <p
                    className="text-xs font-medium tracking-[0.14em] mb-3"
                    style={{ color: theme.accentColor }}
                  >
                    {section.eyebrow}
                  </p>
                )}
                <h2
                  className="font-editorial text-3xl lg:text-[2.65rem] font-medium leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  {section.heading}
                </h2>
                {section.body && (
                  <p
                    className="mt-5 text-sm lg:text-base leading-[1.8]"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {section.body}
                  </p>
                )}
              </div>
              <div className={`lg:col-span-7 ${isLeft ? 'lg:order-1' : 'lg:order-2'}`}>
                <div style={{ borderRadius: innerRadius }} className="parallax-clip">
                  <ParallaxFrame
                    intensity={20}
                    disabled={section.mediaType === 'video'}
                    className="aspect-[4/3] bg-black/10"
                  >
                    <MediaRenderer
                      src={section.mediaUrl || ''}
                      alt={section.heading}
                      mediaType={section.mediaType || 'image'}
                      posterUrl={section.posterUrl}
                      backgroundVideo={section.mediaType === 'video'}
                      autoPlay={true}
                      muted={true}
                      loop={true}
                      controls={false}
                      className="w-full h-full object-cover"
                    />
                  </ParallaxFrame>
                </div>
              </div>
            </div>
          )}
        </ScrollReveal>
      </section>
    );
  }

  if (section.type === 'editorial-prose') {
    return (
      <section className={panelCls} style={panelStyle}>
        <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
          <div className="lg:col-span-5">
            {section.eyebrow && (
              <p
                className="text-xs font-medium tracking-[0.14em] mb-3"
                style={{ color: theme.accentColor }}
              >
                {section.eyebrow}
              </p>
            )}
            <h2 className="font-editorial text-3xl lg:text-[2.75rem] font-medium leading-[1.06]">
              {section.heading}
            </h2>
          </div>
          <div className="lg:col-span-7">
            <p className="text-base leading-[1.85]" style={{ color: theme.mutedTextColor }}>
              {section.body}
            </p>
          </div>
        </ScrollReveal>
      </section>
    );
  }

  if (section.type === 'highlights') {
    const rows = section.highlights || [];
    if (rows.length === 0) return null;

    return (
      <section className={panelCls} style={panelStyle}>
        <ScrollReveal>
          <div className="max-w-2xl mb-8">
            {section.eyebrow && (
              <p
                className="text-xs font-medium tracking-[0.14em] mb-3"
                style={{ color: theme.accentColor }}
              >
                {section.eyebrow}
              </p>
            )}
            <h2 className="font-editorial text-3xl lg:text-4xl font-medium leading-tight">
              {section.heading}
            </h2>
          </div>

          <div className="divide-y divide-black/10 border-t border-b border-black/10">
            {rows.map((row, idx) => (
              <div
                key={row.id}
                className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 items-baseline"
              >
                <div className="md:col-span-4 flex items-baseline gap-3">
                  <span
                    className="font-mono text-xs tabular-nums"
                    style={{ color: theme.accentColor }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-editorial text-lg font-medium">{row.label}</h3>
                </div>
                <p
                  className="md:col-span-8 text-sm leading-relaxed"
                  style={{ color: theme.mutedTextColor }}
                >
                  {row.detail}
                </p>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </section>
    );
  }

  if (section.type === 'pdf-document') {
    return (
      <EventPdfSection
        section={section}
        panelCls={panelCls}
        panelStyle={panelStyle}
        innerRadius={innerRadius}
      />
    );
  }

  if (section.type === 'gallery') {
    return (
      <EventGallerySection
        section={section}
        panelCls={panelCls}
        panelStyle={panelStyle}
        innerRadius={innerRadius}
      />
    );
  }

  if (section.type === 'form-embed') {
    return (
      <CmsFormEmbed
        formId={section.formId}
        customForm={section.customForm}
        sectionId={isPrimaryForm ? 'event-register' : undefined}
        eyebrow={section.eyebrow}
        heading={section.heading}
        contextTitle={eventTitle}
        panelClassName={panelCls}
        panelStyle={panelStyle}
      />
    );
  }

  return null;
}

function EventPdfSection({
  section,
  panelCls,
  panelStyle,
  innerRadius,
}: {
  section: EventPageSection;
  panelCls: string;
  panelStyle: React.CSSProperties;
  innerRadius: string;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const docs = section.pdfDocuments || [];
  const [previewDocId, setPreviewDocId] = useState<string | null>(docs[0]?.id || null);

  return (
    <section className={panelCls} style={panelStyle}>
      <ScrollReveal>
        <div className="max-w-2xl mb-8">
          {section.eyebrow && (
            <p
              className="text-xs font-medium tracking-[0.14em] mb-3"
              style={{ color: theme.accentColor }}
            >
              {section.eyebrow}
            </p>
          )}
          <h2 className="font-editorial text-3xl lg:text-4xl font-medium leading-tight">
            {section.heading}
          </h2>
          {section.body && (
            <p className="mt-3 text-sm leading-relaxed" style={{ color: theme.mutedTextColor }}>
              {section.body}
            </p>
          )}
        </div>

        {docs.length === 0 ? (
          <p className="text-sm" style={{ color: theme.mutedTextColor }}>
            No PDF files attached yet. Upload PDF syllabi, schedules, or recipes in the Admin CMS.
          </p>
        ) : (
          <div className="space-y-5">
            {docs.map((doc) => (
              <EventPdfRow
                key={doc.id}
                doc={doc}
                isOpen={previewDocId === doc.id}
                onToggle={() => setPreviewDocId(previewDocId === doc.id ? null : doc.id)}
                innerRadius={innerRadius}
              />
            ))}
          </div>
        )}
      </ScrollReveal>
    </section>
  );
}

function EventPdfRow({
  doc,
  isOpen,
  onToggle,
  innerRadius,
}: {
  doc: EventPdfDocument;
  isOpen: boolean;
  onToggle: () => void;
  innerRadius: string;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const resolvedUrl = useResolvedMediaUrl(doc.fileUrl);

  return (
    <div
      className="border border-black/10 overflow-hidden"
      style={{
        backgroundColor: theme.surfaceColor,
        borderRadius: innerRadius,
      }}
    >
      <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <div
            className="w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 text-white"
            style={{ backgroundColor: theme.accentColor }}
          >
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-editorial text-lg font-medium leading-snug">{doc.title}</h3>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: theme.mutedTextColor }}>
              {doc.description}
            </p>
            <div className="text-[11px] font-mono opacity-65 mt-1.5">
              {doc.fileName}
              {doc.fileSizeLabel ? ` · ${doc.fileSizeLabel}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {resolvedUrl && isSafePdfHref(resolvedUrl) && (
            <>
              <button
                type="button"
                onClick={onToggle}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full border border-black/15 hover:border-black/40 transition-colors cursor-pointer"
              >
                {isOpen ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide Preview</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview PDF</span>
                  </>
                )}
              </button>

              <a
                href={resolvedUrl}
                download={doc.fileName || 'workshop-document.pdf'}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full text-white hover:opacity-90 transition-opacity"
                style={{ backgroundColor: theme.accentColor }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </a>

              {!resolvedUrl.startsWith('data:') && (
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open PDF in new tab"
                  className="p-2 rounded-full border border-black/15 hover:border-black/40"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </>
          )}
        </div>
      </div>

      {isOpen && resolvedUrl && isSafePdfHref(resolvedUrl) && (
        <div className="border-t border-black/10 p-3 sm:p-4 bg-[#F2F2EE]">
          <ViewOnlyPdfViewer
            fileUrl={doc.fileUrl}
            title={doc.title}
            accentColor={theme.accentColor}
          />
        </div>
      )}
    </div>
  );
}

function EventGallerySection({
  section,
  panelCls,
  panelStyle,
  innerRadius,
}: {
  section: EventPageSection;
  panelCls: string;
  panelStyle: React.CSSProperties;
  innerRadius: string;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const items = section.galleryItems || [];
  const [lightbox, setLightbox] = useState<EventGalleryItem | null>(null);

  if (items.length === 0) return null;

  return (
    <section className={panelCls} style={panelStyle}>
      <ScrollReveal>
        <div className="mb-8">
          {section.eyebrow && (
            <p
              className="text-xs font-medium tracking-[0.14em] mb-2"
              style={{ color: theme.accentColor }}
            >
              {section.eyebrow}
            </p>
          )}
          <h2 className="font-editorial text-3xl lg:text-4xl font-medium">{section.heading}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <div key={item.id} className="group">
              <button
                type="button"
                onClick={() => setLightbox(item)}
                style={{ borderRadius: innerRadius }}
                className="relative w-full aspect-[4/3] overflow-hidden bg-black/10 cursor-pointer text-left block"
              >
                <MediaRenderer
                  src={item.url}
                  alt={item.caption}
                  mediaType={item.mediaType === 'video' ? 'video' : 'image'}
                  posterUrl={item.posterUrl}
                  backgroundVideo={item.mediaType === 'video'}
                  autoPlay={true}
                  muted={true}
                  loop={true}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  fallbackTitle={item.caption}
                />
                {item.mediaType === 'video' && (
                  <div className="absolute bottom-3 right-3 pointer-events-none z-20">
                    <span className="w-8 h-8 rounded-full bg-[#131509]/70 text-white flex items-center justify-center backdrop-blur-xs">
                      <Play className="w-3.5 h-3.5 ml-0.5" />
                    </span>
                  </div>
                )}
              </button>
              {item.caption && (
                <p className="mt-2.5 text-xs leading-relaxed" style={{ color: theme.mutedTextColor }}>
                  {item.caption}
                </p>
              )}
            </div>
          ))}
        </div>
      </ScrollReveal>

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#131509]/92 backdrop-blur-sm flex items-center justify-center p-4 sm:p-10"
          onClick={() => setLightbox(null)}
        >
          <div
            className="w-full max-w-4xl rounded-[20px] overflow-hidden bg-[#131509] border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-3.5 border-b border-white/10 text-xs text-[#D7DBD4]">
              <span>{lightbox.caption || 'Gallery Item'}</span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close"
                className="p-1 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <MediaRenderer
                src={lightbox.url}
                alt={lightbox.caption}
                mediaType={lightbox.mediaType === 'video' ? 'video' : 'image'}
                posterUrl={lightbox.posterUrl}
                autoPlay={true}
                muted={true}
                loop={true}
                controls={true}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
