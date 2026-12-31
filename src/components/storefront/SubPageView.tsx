import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Paperclip,
  Phone,
  Play,
  Users,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { CmsPage, MediaAsset, PageBlock } from '../../types/cms';
import { buildProductWhatsAppHref, formatNpr } from '../../utils/mediaUtils';
import { MediaRenderer } from '../MediaRenderer';
import { ParallaxFrame, ScrollReveal } from '../ScrollMotion';
import { ViewOnlyPdfViewer } from '../ViewOnlyPdfViewer';
import { CmsFormEmbed } from './CmsFormEmbed';

interface SubPageViewProps {
  page: CmsPage;
  onNavigate: (path: string) => void;
}

export function SubPageView({ page, onNavigate }: SubPageViewProps) {
  const { data } = useCms();
  const { theme } = data.settings;
  const isDarkTheme = page.layout === 'dark-roastery';
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);

  useEffect(() => {
    setHeroSlideIdx(0);
  }, [page.id]);

  const heroSlides = page.heroSlides || [];
  const activeHeroSlide = heroSlides[heroSlideIdx] || heroSlides[0];
  const heroParallaxDisabled =
    page.heroMediaType === 'video' || page.heroMediaType === 'carousel';
  const outerRadius = `${theme.cardRadiusPx}px`;
  const innerRadius = `${Math.max(4, theme.cardRadiusPx - 8)}px`;

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: isDarkTheme ? theme.darkBandColor : 'transparent',
        color: isDarkTheme ? '#F6F6F3' : theme.textColor,
      }}
    >
      {/* Unique Agrovas-Framed Page Header per Layout Template */}
      {page.layout === 'menu-atelier' && (
        <section className="px-3 sm:px-4 lg:px-5 pt-6 pb-8">
          <div
            className="max-w-[1360px] mx-auto border border-black/8 p-6 sm:p-10 lg:p-12"
            style={{ backgroundColor: theme.surfaceColor, borderRadius: outerRadius }}
          >
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 text-xs font-medium hover:opacity-80 mb-8 cursor-pointer"
              style={{ color: theme.mutedTextColor }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>

            <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-10">
              <div className="lg:col-span-7">
                <p
                  className="text-xs font-medium tracking-[0.14em] mb-3"
                  style={{ color: theme.accentColor }}
                >
                  {page.eyebrow}
                </p>
                <h1
                  className="font-editorial text-4xl sm:text-5xl lg:text-[4rem] font-medium leading-[1.02]"
                  style={{ textWrap: 'balance', color: theme.textColor }}
                >
                  {page.title}
                </h1>
              </div>
              <div className="lg:col-span-5">
                <p className="text-base leading-relaxed" style={{ color: theme.mutedTextColor }}>
                  {page.intro}
                </p>
              </div>
            </ScrollReveal>

            <div style={{ borderRadius: innerRadius }} className="parallax-clip">
              <ParallaxFrame
                intensity={22}
                disabled={heroParallaxDisabled}
                className="aspect-[21/9] max-h-[480px] w-full bg-black/5"
              >
                <PageHeroMedia
                  page={page}
                  activeSlide={activeHeroSlide}
                  slideIdx={heroSlideIdx}
                  setSlideIdx={setHeroSlideIdx}
                />
              </ParallaxFrame>
            </div>
          </div>
        </section>
      )}

      {page.layout === 'dark-roastery' && (
        <section className="px-3 sm:px-4 lg:px-5 pt-6 pb-8">
          <div
            className="max-w-[1360px] mx-auto relative min-h-[68vh] flex items-end parallax-clip border border-white/10"
            style={{ backgroundColor: theme.darkBandColor, borderRadius: outerRadius }}
          >
            <div className="absolute inset-0">
              <ParallaxFrame
                intensity={22}
                disabled={heroParallaxDisabled}
                className="w-full h-full"
              >
                <PageHeroMedia
                  page={page}
                  activeSlide={activeHeroSlide}
                  slideIdx={heroSlideIdx}
                  setSlideIdx={setHeroSlideIdx}
                  backgroundVideo={page.heroMediaType === 'video'}
                />
              </ParallaxFrame>
              <div className="absolute inset-0 bg-gradient-to-t from-[#131509] via-[#131509]/55 to-[#131509]/25 pointer-events-none" />
            </div>
            <div className="relative z-10 w-full px-6 sm:px-10 lg:px-14 py-12 lg:py-16">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#C5D5C4] hover:text-white mb-6 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
              <p className="text-xs font-medium tracking-[0.14em] text-[#B7D8C9] mb-3">
                {page.eyebrow}
              </p>
              <h1
                className="font-editorial text-4xl sm:text-5xl lg:text-[4rem] font-medium leading-[1.02] text-white max-w-3xl"
                style={{ textWrap: 'balance' }}
              >
                {page.title}
              </h1>
              <p className="mt-5 text-base lg:text-lg text-[#D7DBD4] max-w-xl leading-relaxed">
                {page.intro}
              </p>
            </div>
          </div>
        </section>
      )}

      {page.layout === 'academy-studio' && (
        <section className="px-3 sm:px-4 lg:px-5 pt-6 pb-8">
          <div
            className="max-w-[1360px] mx-auto border border-black/8 p-6 sm:p-10 lg:p-12"
            style={{ backgroundColor: theme.surfaceTintColor, borderRadius: outerRadius }}
          >
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 text-xs font-medium hover:opacity-80 mb-8 cursor-pointer"
              style={{ color: theme.accentColor }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <ScrollReveal className="lg:col-span-5">
                <p
                  className="text-xs font-medium tracking-[0.14em] mb-3"
                  style={{ color: theme.accentColor }}
                >
                  {page.eyebrow}
                </p>
                <h1
                  className="font-editorial text-4xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.03]"
                  style={{ textWrap: 'balance', color: theme.textColor }}
                >
                  {page.title}
                </h1>
                <p className="mt-5 text-base leading-relaxed" style={{ color: theme.mutedTextColor }}>
                  {page.intro}
                </p>
              </ScrollReveal>
              <div className="lg:col-span-7">
                <div style={{ borderRadius: innerRadius }} className="parallax-clip">
                  <ParallaxFrame
                    intensity={20}
                    disabled={heroParallaxDisabled}
                    className="aspect-[16/10] bg-black/10"
                  >
                    <PageHeroMedia
                      page={page}
                      activeSlide={activeHeroSlide}
                      slideIdx={heroSlideIdx}
                      setSlideIdx={setHeroSlideIdx}
                    />
                  </ParallaxFrame>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {page.layout === 'editorial-magazine' && (
        <section className="px-3 sm:px-4 lg:px-5 pt-6 pb-8">
          <div
            className="max-w-[1360px] mx-auto border border-black/8 p-6 sm:p-10 lg:p-14"
            style={{ backgroundColor: theme.surfaceColor, borderRadius: outerRadius }}
          >
            <div className="max-w-3xl mx-auto text-center">
              <p
                className="text-xs font-medium tracking-[0.14em] mb-3"
                style={{ color: theme.accentColor }}
              >
                {page.eyebrow}
              </p>
              <h1
                className="font-editorial text-4xl sm:text-5xl lg:text-[4rem] font-medium leading-[1.03]"
                style={{ textWrap: 'balance', color: theme.textColor }}
              >
                {page.title}
              </h1>
              <p
                className="mt-5 text-base lg:text-lg leading-relaxed"
                style={{ color: theme.mutedTextColor }}
              >
                {page.intro}
              </p>
            </div>
            <div style={{ borderRadius: innerRadius }} className="parallax-clip mt-10">
              <ParallaxFrame
                intensity={22}
                disabled={heroParallaxDisabled}
                className="aspect-[16/9] max-h-[500px] w-full bg-black/5"
              >
                <PageHeroMedia
                  page={page}
                  activeSlide={activeHeroSlide}
                  slideIdx={heroSlideIdx}
                  setSlideIdx={setHeroSlideIdx}
                />
              </ParallaxFrame>
            </div>
          </div>
        </section>
      )}

      {page.layout === 'contact-minimal' && (
        <section className="px-3 sm:px-4 lg:px-5 pt-6 pb-8">
          <div
            className="max-w-[1360px] mx-auto text-[#F6F6F3] p-6 sm:p-10 lg:p-14"
            style={{ backgroundColor: theme.accentColor, borderRadius: outerRadius }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <ScrollReveal className="lg:col-span-6">
                <p className="text-xs font-medium tracking-[0.14em] text-white/75 mb-3">
                  {page.eyebrow}
                </p>
                <h1
                  className="font-editorial text-4xl sm:text-5xl lg:text-[3.75rem] font-medium leading-[1.03] text-white"
                  style={{ textWrap: 'balance' }}
                >
                  {page.title}
                </h1>
                <p className="mt-5 text-base text-white/85 max-w-lg leading-relaxed">
                  {page.intro}
                </p>
              </ScrollReveal>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div
                  className="bg-white/8 border border-white/12 p-5"
                  style={{ borderRadius: innerRadius }}
                >
                  <div className="flex items-center gap-2 text-xs text-white/75 mb-2">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Location</span>
                  </div>
                  <p className="text-white">{data.settings.address}</p>
                </div>
                <div
                  className="bg-white/8 border border-white/12 p-5"
                  style={{ borderRadius: innerRadius }}
                >
                  <div className="flex items-center gap-2 text-xs text-white/75 mb-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Hours</span>
                  </div>
                  <p className="text-white">{data.settings.openingHours}</p>
                </div>
                <div
                  className="bg-white/8 border border-white/12 p-5"
                  style={{ borderRadius: innerRadius }}
                >
                  <div className="flex items-center gap-2 text-xs text-white/75 mb-2">
                    <Phone className="w-3.5 h-3.5" />
                    <span>Telephone</span>
                  </div>
                  <p className="font-mono text-xs tabular-nums text-white">
                    {data.settings.phones.join(' · ')}
                  </p>
                </div>
                <div
                  className="bg-white/8 border border-white/12 p-5"
                  style={{ borderRadius: innerRadius }}
                >
                  <div className="flex items-center gap-2 text-xs text-white/75 mb-2">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </div>
                  <a
                    href={`mailto:${data.settings.primaryEmail}`}
                    className="text-white hover:underline break-all"
                  >
                    {data.settings.primaryEmail}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Modular CMS Page Blocks inside Agrovas Architectural Grid */}
      <div className="px-3 sm:px-4 lg:px-5 pb-16 space-y-6 lg:space-y-8">
        {page.blocks.map((block, index) => (
          <PageBlockRenderer
            key={block.id}
            block={block}
            index={index}
            isDark={isDarkTheme}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </div>
  );
}

function PageHeroMedia({
  page,
  activeSlide,
  slideIdx,
  setSlideIdx,
  backgroundVideo = false,
}: {
  page: CmsPage;
  activeSlide?: {
    id: string;
    title: string;
    mediaType: 'image' | 'video';
    mediaUrl: string;
    posterUrl?: string;
  };
  slideIdx: number;
  setSlideIdx: React.Dispatch<React.SetStateAction<number>>;
  backgroundVideo?: boolean;
}) {
  if (
    page.heroMediaType === 'carousel' &&
    activeSlide &&
    page.heroSlides &&
    page.heroSlides.length > 0
  ) {
    return (
      <div className="relative w-full h-full">
        <MediaRenderer
          key={activeSlide.id}
          src={activeSlide.mediaUrl}
          alt={activeSlide.title}
          mediaType={activeSlide.mediaType}
          posterUrl={activeSlide.posterUrl}
          backgroundVideo={activeSlide.mediaType === 'video'}
          autoPlay={true}
          muted={true}
          loop={true}
          controls={false}
          className="w-full h-full object-cover"
        />
        {page.heroSlides.length > 1 && (
          <div className="absolute bottom-4 right-4 flex items-center gap-2 z-20">
            <button
              type="button"
              onClick={() =>
                setSlideIdx((p) => (p - 1 + page.heroSlides!.length) % page.heroSlides!.length)
              }
              aria-label="Previous slide"
              className="p-2.5 rounded-full bg-[#131509]/75 text-white hover:bg-[#131509] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSlideIdx((p) => (p + 1) % page.heroSlides!.length)}
              aria-label="Next slide"
              className="p-2.5 rounded-full bg-[#131509]/75 text-white hover:bg-[#131509] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <MediaRenderer
      src={page.heroMediaUrl}
      alt={page.title}
      mediaType={page.heroMediaType === 'video' ? 'video' : 'image'}
      posterUrl={page.heroPosterUrl}
      backgroundVideo={backgroundVideo || page.heroMediaType === 'video'}
      autoPlay={true}
      muted={true}
      loop={true}
      controls={false}
      className="w-full h-full object-cover"
      fallbackTitle={page.title}
    />
  );
}

function PageBlockRenderer({
  block,
  index,
  isDark,
  onNavigate,
}: {
  block: PageBlock;
  index: number;
  isDark: boolean;
  onNavigate: (path: string) => void;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const outerRadius = `${theme.cardRadiusPx}px`;
  const innerRadius = `${Math.max(4, theme.cardRadiusPx - 8)}px`;

  const panelStyle: React.CSSProperties = isDark
    ? {
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderRadius: outerRadius,
      }
    : {
        backgroundColor: index % 2 === 1 ? theme.surfaceTintColor : theme.surfaceColor,
        color: theme.textColor,
        borderRadius: outerRadius,
      };

  const panelCls = isDark
    ? 'max-w-[1360px] mx-auto border border-white/10 p-6 sm:p-10 lg:p-12'
    : 'max-w-[1360px] mx-auto border border-black/8 p-6 sm:p-10 lg:p-12';

  const mutedColor = isDark ? 'rgba(255,255,255,0.7)' : theme.mutedTextColor;
  const accentColor = isDark ? '#B7D8C9' : theme.accentColor;

  if (block.type === 'events-grid') {
    const publishedEvents = [...data.events]
      .filter((ev) => ev.published)
      .sort((a, b) => a.order - b.order);

    return (
      <section className={panelCls} style={panelStyle}>
        <ScrollReveal>
          <div className="max-w-2xl mb-10">
            {block.eyebrow && (
              <p
                className="text-xs font-medium tracking-[0.14em] mb-3"
                style={{ color: accentColor }}
              >
                {block.eyebrow}
              </p>
            )}
            <h2 className="font-editorial text-3xl lg:text-5xl font-medium leading-[1.06]">
              {block.heading}
            </h2>
            {block.body && (
              <p className="mt-4 text-sm lg:text-base leading-relaxed" style={{ color: mutedColor }}>
                {block.body}
              </p>
            )}
          </div>

          {publishedEvents.length === 0 ? (
            <p className="text-sm" style={{ color: mutedColor }}>
              No upcoming events published yet. Add workshops inside the Admin CMS.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {publishedEvents.map((ev) => {
                const pdfCount = ev.sections.reduce(
                  (acc, s) => acc + (s.pdfDocuments?.length || 0),
                  0
                );
                const photoCount = ev.sections.reduce(
                  (acc, s) => acc + (s.galleryItems?.length || 0),
                  0
                );
                const formSection = ev.sections.find((s) => s.type === 'form-embed');
                const activeRegForm = formSection?.customForm
                  ? formSection.customForm
                  : data.forms.find((f) => f.id === formSection?.formId && f.active);
                const hasRegForm = Boolean(
                  formSection && (!formSection.customForm || formSection.customForm.active)
                );
                const hasAttachments = Boolean(
                  activeRegForm?.fields.some((f) => f.type === 'file')
                );

                return (
                  <article
                    key={ev.id}
                    className="group border border-black/10 p-5 sm:p-6 flex flex-col justify-between transition-shadow hover:shadow-[0_18px_42px_-24px_rgba(19,21,9,0.28)]"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : theme.backgroundColor,
                      borderRadius: innerRadius,
                    }}
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/events-workshops/${ev.slug}`)}
                        style={{ borderRadius: `${Math.max(4, theme.cardRadiusPx - 12)}px` }}
                        className="block w-full parallax-clip mb-5 cursor-pointer text-left"
                      >
                        <ParallaxFrame intensity={20} className="aspect-[16/10] bg-black/10">
                          <MediaRenderer
                            src={ev.coverImageUrl}
                            alt={ev.title}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                            fallbackTitle={ev.title}
                          />
                        </ParallaxFrame>
                      </button>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                        <span className="font-medium" style={{ color: accentColor }}>
                          {ev.categoryLabel}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {ev.priceNpr > 0 ? formatNpr(ev.priceNpr) : 'Free Entry'}
                        </span>
                      </div>

                      <h3 className="font-editorial text-2xl font-medium leading-snug">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/events-workshops/${ev.slug}`)}
                          className="text-left hover:opacity-80 cursor-pointer"
                        >
                          {ev.title}
                        </button>
                      </h3>

                      <p
                        className="mt-2.5 text-sm leading-relaxed line-clamp-3"
                        style={{ color: mutedColor }}
                      >
                        {ev.summary}
                      </p>

                      <div
                        className="mt-4 pt-4 border-t border-black/8 space-y-1.5 text-xs"
                        style={{ color: mutedColor }}
                      >
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                          <span>{ev.dateLabel}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                          <span>{ev.locationLabel}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                          <span>{ev.seatsLabel}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-black/8 flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] opacity-70">
                        {pdfCount > 0 && (
                          <>
                            <FileText className="w-3.5 h-3.5" />
                            <span>
                              {pdfCount} PDF{pdfCount > 1 ? 's' : ''}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{photoCount} Photos</span>
                        {hasAttachments && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="w-3 h-3" />
                              <span>Attachments</span>
                            </span>
                          </>
                        )}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {hasRegForm && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(`/events-workshops/${ev.slug}?register=1`)
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full border border-current/25 hover:border-current/60 transition-colors cursor-pointer"
                          >
                            <span>Register Online</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate(`/events-workshops/${ev.slug}`)}
                          className="group/btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full text-white hover:opacity-90 transition-opacity cursor-pointer"
                          style={{ backgroundColor: theme.accentColor }}
                        >
                          <span>View Event</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </ScrollReveal>
      </section>
    );
  }

  if (block.type === 'text-media') {
    const isFull = block.alignment === 'full';
    const isLeft = block.alignment === 'left';

    return (
      <section className={panelCls} style={panelStyle}>
        <ScrollReveal>
          {isFull ? (
            <div className="space-y-8">
              <div className="max-w-2xl">
                {block.eyebrow && (
                  <p
                    className="text-xs font-medium tracking-[0.14em] mb-3"
                    style={{ color: accentColor }}
                  >
                    {block.eyebrow}
                  </p>
                )}
                <h2 className="font-editorial text-3xl lg:text-5xl font-medium leading-[1.06]">
                  {block.heading}
                </h2>
                {block.body && (
                  <p
                    className="mt-4 text-sm lg:text-base leading-[1.8]"
                    style={{ color: mutedColor }}
                  >
                    {block.body}
                  </p>
                )}
              </div>
              {block.mediaUrl && (
                <div style={{ borderRadius: innerRadius }} className="parallax-clip">
                  <ParallaxFrame
                    intensity={22}
                    disabled={block.mediaType === 'video'}
                    className="aspect-[16/9] max-h-[500px] w-full bg-black/10"
                  >
                    <MediaRenderer
                      src={block.mediaUrl}
                      alt={block.heading}
                      mediaType={block.mediaType || 'image'}
                      posterUrl={block.posterUrl}
                      backgroundVideo={block.mediaType === 'video'}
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
                {block.eyebrow && (
                  <p
                    className="text-xs font-medium tracking-[0.14em] mb-3"
                    style={{ color: accentColor }}
                  >
                    {block.eyebrow}
                  </p>
                )}
                <h2
                  className="font-editorial text-3xl lg:text-[2.75rem] font-medium leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  {block.heading}
                </h2>
                {block.body && (
                  <p
                    className="mt-5 text-sm lg:text-base leading-[1.8]"
                    style={{ color: mutedColor }}
                  >
                    {block.body}
                  </p>
                )}
              </div>
              <div className={`lg:col-span-7 ${isLeft ? 'lg:order-1' : 'lg:order-2'}`}>
                <div style={{ borderRadius: innerRadius }} className="parallax-clip">
                  <ParallaxFrame
                    intensity={20}
                    disabled={block.mediaType === 'video'}
                    className="aspect-[4/3] bg-black/10"
                  >
                    <MediaRenderer
                      src={block.mediaUrl || ''}
                      alt={block.heading}
                      mediaType={block.mediaType || 'image'}
                      posterUrl={block.posterUrl}
                      backgroundVideo={block.mediaType === 'video'}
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

  if (block.type === 'editorial-prose') {
    return (
      <section className={panelCls} style={panelStyle}>
        <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
          <div className="lg:col-span-5">
            {block.eyebrow && (
              <p
                className="text-xs font-medium tracking-[0.14em] mb-3"
                style={{ color: accentColor }}
              >
                {block.eyebrow}
              </p>
            )}
            <h2 className="font-editorial text-3xl lg:text-[2.85rem] font-medium leading-[1.06]">
              {block.heading}
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-6">
            {block.body && (
              <p className="text-base leading-[1.85]" style={{ color: mutedColor }}>
                {block.body}
              </p>
            )}
            {block.quote && (
              <blockquote
                className={`font-editorial text-xl lg:text-2xl font-medium leading-snug pt-6 border-t ${
                  isDark ? 'border-white/12' : 'border-black/12'
                }`}
              >
                “{block.quote}”
              </blockquote>
            )}
          </div>
        </ScrollReveal>
      </section>
    );
  }

  if (block.type === 'menu-pricing') {
    return (
      <SubPageMenuPricingBlock
        block={block}
        panelCls={panelCls}
        panelStyle={panelStyle}
        isDark={isDark}
      />
    );
  }

  if (block.type === 'products-grid') {
    return (
      <SubPageProductsGridBlock
        block={block}
        panelCls={panelCls}
        panelStyle={panelStyle}
        innerRadius={innerRadius}
        isDark={isDark}
      />
    );
  }

  if (block.type === 'carousel') {
    return (
      <SubPageCarouselBlock
        block={block}
        panelCls={panelCls}
        panelStyle={panelStyle}
        innerRadius={innerRadius}
        isDark={isDark}
      />
    );
  }

  if (block.type === 'media-gallery') {
    return (
      <SubPageGalleryBlock
        block={block}
        panelCls={panelCls}
        panelStyle={panelStyle}
        innerRadius={innerRadius}
        isDark={isDark}
      />
    );
  }

  if (block.type === 'pdf-viewer') {
    return (
      <SubPagePdfViewerBlock
        block={block}
        panelCls={panelCls}
        panelStyle={panelStyle}
        isDark={isDark}
      />
    );
  }

  if (block.type === 'form-embed') {
    return (
      <CmsFormEmbed
        formId={block.formId}
        eyebrow={block.eyebrow}
        heading={block.heading}
        isDark={isDark}
        panelClassName={panelCls}
        panelStyle={panelStyle}
      />
    );
  }

  return null;
}

function SubPageMenuPricingBlock({
  block,
  panelCls,
  panelStyle,
  isDark,
}: {
  block: PageBlock;
  panelCls: string;
  panelStyle: React.CSSProperties;
  isDark: boolean;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const accentColor = isDark ? '#B7D8C9' : theme.accentColor;
  const mutedColor = isDark ? 'rgba(255,255,255,0.72)' : theme.mutedTextColor;
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const CATEGORY_FALLBACK: Record<string, string> = {
    'cafe-menu': 'House Menu',
    beans: 'Roastery Beans',
    training: 'Barista Training',
    baking: 'Baking Academy',
    events: 'Events & Workshops',
    equipment: 'Brew Gear',
  };

  const items = useMemo(
    () =>
      data.catalog
        .filter((item) => item.available)
        .filter((item) =>
          !block.catalogCategory || block.catalogCategory === 'all'
            ? true
            : item.category === block.catalogCategory
        )
        .sort((a, b) => a.order - b.order),
    [data.catalog, block.catalogCategory]
  );

  // Build ordered category groups using editable menuCategories for House Menu
  const groupedSections = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      const label =
        item.subcategory?.trim() || CATEGORY_FALLBACK[item.category] || 'Other';
      const bucket = map.get(label) || [];
      bucket.push(item);
      map.set(label, bucket);
    }

    const orderedKeys: string[] = [];
    if (block.catalogCategory === 'cafe-menu' || block.catalogCategory === 'all') {
      for (const configured of data.menuCategories || []) {
        const matchKey = Array.from(map.keys()).find(
          (k) => k.toLowerCase() === configured.toLowerCase()
        );
        if (matchKey && !orderedKeys.includes(matchKey)) {
          orderedKeys.push(matchKey);
        }
      }
    }
    for (const key of map.keys()) {
      if (!orderedKeys.includes(key)) {
        orderedKeys.push(key);
      }
    }

    return orderedKeys.map((category) => ({
      category,
      items: map.get(category) || [],
    }));
  }, [items, block.catalogCategory, data.menuCategories]);

  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !groupedSections.some((g) => g.category === selectedCategory)
    ) {
      setSelectedCategory('all');
    }
  }, [groupedSections, selectedCategory]);

  const visibleGroups =
    selectedCategory === 'all'
      ? groupedSections
      : groupedSections.filter((g) => g.category === selectedCategory);

  const showCategoryGrouping =
    block.catalogCategory === 'cafe-menu' || groupedSections.length > 1;

  return (
    <section className={panelCls} style={panelStyle}>
      <ScrollReveal>
        <div className="max-w-2xl mb-8">
          {block.eyebrow && (
            <p
              className="text-xs font-medium tracking-[0.14em] mb-3"
              style={{ color: accentColor }}
            >
              {block.eyebrow}
            </p>
          )}
          <h2 className="font-editorial text-3xl lg:text-5xl font-medium leading-[1.06]">
            {block.heading}
          </h2>
          {block.body && (
            <p className="mt-4 text-sm lg:text-base leading-relaxed" style={{ color: mutedColor }}>
              {block.body}
            </p>
          )}
        </div>

        {/* Clean editorial category filter tabs */}
        {showCategoryGrouping && groupedSections.length > 1 && (
          <div
            role="tablist"
            aria-label="Menu categories"
            className={`flex items-center gap-x-6 gap-y-2 flex-wrap pb-4 mb-8 border-b ${
              isDark ? 'border-white/15' : 'border-black/10'
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className="pb-1 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              style={{
                color:
                  selectedCategory === 'all'
                    ? isDark
                      ? '#FFFFFF'
                      : theme.textColor
                    : mutedColor,
                borderBottom:
                  selectedCategory === 'all'
                    ? `2px solid ${accentColor}`
                    : '2px solid transparent',
              }}
            >
              All ({items.length})
            </button>
            {groupedSections.map((group) => {
              const active = selectedCategory === group.category;
              return (
                <button
                  key={group.category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(group.category)}
                  className="pb-1 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    color: active ? (isDark ? '#FFFFFF' : theme.textColor) : mutedColor,
                    borderBottom: active
                      ? `2px solid ${accentColor}`
                      : '2px solid transparent',
                  }}
                >
                  {group.category}{' '}
                  <span className="font-mono text-[11px] opacity-65 tabular-nums">
                    {group.items.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {items.length === 0 ? (
          <p className="text-sm" style={{ color: mutedColor }}>
            No items listed in this category yet.
          </p>
        ) : (
          <div className="space-y-12">
            {visibleGroups.map((group, groupIdx) => (
              <div key={group.category}>
                {showCategoryGrouping && (
                  <div className="flex items-baseline justify-between gap-4 mb-4">
                    <div className="flex items-baseline gap-3">
                      <span
                        className="font-mono text-xs tabular-nums"
                        style={{ color: accentColor }}
                      >
                        {String(groupIdx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="font-editorial text-2xl sm:text-3xl font-medium">
                        {group.category}
                      </h3>
                    </div>
                    <span
                      className="font-mono text-[11px] tabular-nums"
                      style={{ color: mutedColor }}
                    >
                      {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                )}

                <div
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-12 gap-x-3 sm:gap-x-6 pb-2.5 text-[10px] sm:text-[11px] font-medium tracking-[0.12em] uppercase"
                  style={{ color: mutedColor }}
                >
                  <div className="md:col-span-5">Item</div>
                  <div className="md:col-span-4 text-right md:text-left">Category</div>
                  <div className="md:col-span-3 text-right">Price</div>
                </div>

                <div
                  className={`divide-y ${
                    isDark
                      ? 'divide-white/12 border-t border-b border-white/12'
                      : 'divide-black/10 border-t border-b border-black/10'
                  }`}
                >
                  {group.items.map((item) => {
                    const categoryLabel =
                      item.subcategory?.trim() || CATEGORY_FALLBACK[item.category] || '';
                    const unitLabel = item.unitLabel?.trim();
                    const desc = item.description?.trim();
                    const notes = item.notes?.trim();

                    return (
                      <div key={item.id} className="py-3.5 sm:py-5">
                        {/* Strictly single-line primary row on mobile & desktop: Title | Category | Price */}
                        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-12 gap-x-3 sm:gap-x-6 items-baseline">
                          <h4 className="min-w-0 md:col-span-5 font-editorial text-[15px] sm:text-lg lg:text-[1.25rem] font-medium leading-snug truncate">
                            {item.name}
                          </h4>

                          <div
                            className="md:col-span-4 text-[11px] sm:text-xs lg:text-[13px] tracking-wide truncate max-w-[100px] sm:max-w-[180px] md:max-w-none text-right md:text-left"
                            style={{ color: mutedColor }}
                          >
                            {categoryLabel}
                          </div>

                          <div className="md:col-span-3 text-right shrink-0 flex items-baseline justify-end gap-x-1">
                            <span className="font-mono text-xs sm:text-base font-medium tabular-nums whitespace-nowrap">
                              {formatNpr(item.priceNpr)}
                            </span>
                            {unitLabel && (
                              <span
                                className="hidden sm:inline text-[11px] whitespace-nowrap"
                                style={{ color: mutedColor }}
                              >
                                / {unitLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Optional small description, unit (mobile), & tasting notes cleanly underneath the title */}
                        {(desc || notes || unitLabel) && (
                          <div
                            className={
                              !desc && !notes
                                ? 'sm:hidden mt-0.5'
                                : 'mt-1 md:grid md:grid-cols-12 md:gap-x-6'
                            }
                          >
                            <div className="md:col-span-9">
                              {unitLabel && (
                                <p
                                  className="sm:hidden text-[11px] leading-snug"
                                  style={{ color: mutedColor }}
                                >
                                  {unitLabel}
                                </p>
                              )}
                              {desc && (
                                <p
                                  className="text-[11px] sm:text-xs leading-relaxed"
                                  style={{ color: mutedColor }}
                                >
                                  {desc}
                                </p>
                              )}
                              {notes && (
                                <p
                                  className="text-[11px] mt-0.5 font-medium"
                                  style={{ color: accentColor }}
                                >
                                  {notes}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollReveal>
    </section>
  );
}

function SubPageProductsGridBlock({
  block,
  panelCls,
  panelStyle,
  innerRadius,
  isDark,
}: {
  block: PageBlock;
  panelCls: string;
  panelStyle: React.CSSProperties;
  innerRadius: string;
  isDark: boolean;
}) {
  const { data } = useCms();
  const { theme, whatsapp } = data.settings;
  const accentColor = isDark ? '#B7D8C9' : theme.accentColor;
  const mutedColor = isDark ? 'rgba(255,255,255,0.72)' : theme.mutedTextColor;
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const products = useMemo(
    () =>
      (data.products || [])
        .filter((p) => p.published)
        .sort((a, b) => a.order - b.order),
    [data.products]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category?.trim()) set.add(p.category.trim());
    }
    return Array.from(set);
  }, [products]);

  const filteredProducts =
    selectedCategory === 'all'
      ? products
      : products.filter((p) => (p.category?.trim() || '') === selectedCategory);

  return (
    <section className={panelCls} style={panelStyle}>
      <ScrollReveal>
        <div className="max-w-2xl mb-8">
          {block.eyebrow && (
            <p
              className="text-xs font-medium tracking-[0.14em] mb-3"
              style={{ color: accentColor }}
            >
              {block.eyebrow}
            </p>
          )}
          <h2 className="font-editorial text-3xl lg:text-5xl font-medium leading-[1.06]">
            {block.heading}
          </h2>
          {block.body && (
            <p className="mt-4 text-sm lg:text-base leading-relaxed" style={{ color: mutedColor }}>
              {block.body}
            </p>
          )}
        </div>

        {categories.length > 1 && (
          <div
            role="tablist"
            aria-label="Product categories"
            className={`flex items-center gap-x-6 gap-y-2 flex-wrap pb-4 mb-10 border-b ${
              isDark ? 'border-white/15' : 'border-black/10'
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className="pb-1 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              style={{
                color:
                  selectedCategory === 'all'
                    ? isDark
                      ? '#FFFFFF'
                      : theme.textColor
                    : mutedColor,
                borderBottom:
                  selectedCategory === 'all'
                    ? `2px solid ${accentColor}`
                    : '2px solid transparent',
              }}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className="pb-1 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    color: active ? (isDark ? '#FFFFFF' : theme.textColor) : mutedColor,
                    borderBottom: active
                      ? `2px solid ${accentColor}`
                      : '2px solid transparent',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <p className="text-sm" style={{ color: mutedColor }}>
            No products published yet. Add products from Admin CMS → Products.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filteredProducts.map((product) => {
              const waHref = buildProductWhatsAppHref(
                product.name,
                product.whatsappMessage,
                whatsapp,
                product.whatsappPhoneOverride
              );
              return (
                <article
                  key={product.id}
                  className={`group flex flex-col overflow-hidden border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
                    isDark
                      ? 'border-white/12 bg-white/[0.04]'
                      : 'border-black/8 bg-white/80'
                  }`}
                  style={{ borderRadius: innerRadius }}
                >
                  <div className="aspect-[4/3] overflow-hidden bg-black/5">
                    <MediaRenderer
                      src={product.imageUrl}
                      alt={product.name}
                      mediaType="image"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="p-5 sm:p-6 flex flex-col flex-1">
                    {product.category?.trim() && (
                      <p
                        className="text-[11px] font-medium uppercase tracking-[0.14em] mb-1.5"
                        style={{ color: accentColor }}
                      >
                        {product.category}
                      </p>
                    )}

                    <h3 className="font-editorial text-xl font-medium leading-snug">
                      {product.name}
                    </h3>

                    {product.description?.trim() && (
                      <p
                        className="mt-2.5 text-sm leading-relaxed flex-1"
                        style={{ color: mutedColor }}
                      >
                        {product.description}
                      </p>
                    )}

                    <div className="mt-5 pt-4 border-t border-black/8">
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-full transition-opacity hover:opacity-90"
                        style={{ backgroundColor: '#128C7E' }}
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>{product.whatsappButtonLabel?.trim() || 'Enquire on WhatsApp'}</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </ScrollReveal>
    </section>
  );
}

function SubPagePdfViewerBlock({
  block,
  panelCls,
  panelStyle,
  isDark,
}: {
  block: PageBlock;
  panelCls: string;
  panelStyle: React.CSSProperties;
  isDark: boolean;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const docs = (block.pdfDocuments || []).filter((d) => Boolean(d.fileUrl?.trim()));
  const [activeDocId, setActiveDocId] = useState<string>(docs[0]?.id || '');

  useEffect(() => {
    if (docs.length > 0 && !docs.some((d) => d.id === activeDocId)) {
      setActiveDocId(docs[0].id);
    }
  }, [docs, activeDocId]);

  const activeDoc = docs.find((d) => d.id === activeDocId) || docs[0];
  const accentColor = isDark ? '#B7D8C9' : theme.accentColor;
  const mutedColor = isDark ? 'rgba(255,255,255,0.7)' : theme.mutedTextColor;

  return (
    <section className={panelCls} style={panelStyle}>
      <ScrollReveal>
        <div className="max-w-2xl mb-8">
          {block.eyebrow && (
            <p
              className="text-xs font-medium tracking-[0.14em] mb-3"
              style={{ color: accentColor }}
            >
              {block.eyebrow}
            </p>
          )}
          <h2 className="font-editorial text-3xl lg:text-5xl font-medium leading-[1.06]">
            {block.heading}
          </h2>
          {block.body && (
            <p className="mt-4 text-sm lg:text-base leading-relaxed" style={{ color: mutedColor }}>
              {block.body}
            </p>
          )}
        </div>

        {docs.length === 0 ? (
          <p className="text-sm" style={{ color: mutedColor }}>
            No PDF document attached yet. Upload a PDF inside Admin CMS → Pages &amp; Layouts.
          </p>
        ) : (
          <div className="space-y-5">
            {docs.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {docs.map((doc) => {
                  const selected = doc.id === activeDoc?.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setActiveDocId(doc.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full border transition-colors cursor-pointer ${
                        selected
                          ? 'text-white border-transparent'
                          : isDark
                          ? 'border-white/20 text-white/80 hover:border-white/50'
                          : 'border-black/15 text-black/80 hover:border-black/40'
                      }`}
                      style={selected ? { backgroundColor: theme.accentColor } : undefined}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{doc.title || doc.fileName}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeDoc && (
              <div className="space-y-3">
                {activeDoc.description && (
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: mutedColor }}>
                    {activeDoc.description}
                  </p>
                )}
                <ViewOnlyPdfViewer
                  fileUrl={activeDoc.fileUrl}
                  title={activeDoc.title || activeDoc.fileName}
                  accentColor={accentColor}
                  isDark={isDark}
                />
              </div>
            )}
          </div>
        )}
      </ScrollReveal>
    </section>
  );
}

function SubPageCarouselBlock({
  block,
  panelCls,
  panelStyle,
  innerRadius,
  isDark,
}: {
  block: PageBlock;
  panelCls: string;
  panelStyle: React.CSSProperties;
  innerRadius: string;
  isDark: boolean;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const slides = block.slides || [];
  const [idx, setIdx] = useState(0);
  if (slides.length === 0) return null;
  const active = slides[idx] || slides[0];

  return (
    <section className={panelCls} style={panelStyle}>
      <ScrollReveal>
        <div className="flex flex-wrap items-end justify-between gap-6 mb-8">
          <div>
            {block.eyebrow && (
              <p
                className="text-xs font-medium tracking-[0.14em] mb-2"
                style={{ color: isDark ? '#B7D8C9' : theme.accentColor }}
              >
                {block.eyebrow}
              </p>
            )}
            <h2 className="font-editorial text-3xl lg:text-4xl font-medium">{block.heading}</h2>
          </div>

          {slides.length > 1 && (
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs tabular-nums opacity-70 mr-1">
                {String(idx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => setIdx((p) => (p - 1 + slides.length) % slides.length)}
                aria-label="Previous slide"
                className={`p-2.5 rounded-full border cursor-pointer transition-colors ${
                  isDark
                    ? 'border-white/25 hover:border-white hover:bg-white/10'
                    : 'border-black/20 hover:border-black/60'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIdx((p) => (p + 1) % slides.length)}
                aria-label="Next slide"
                className={`p-2.5 rounded-full border cursor-pointer transition-colors ${
                  isDark
                    ? 'border-white/25 hover:border-white hover:bg-white/10'
                    : 'border-black/20 hover:border-black/60'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div style={{ borderRadius: innerRadius }} className="parallax-clip">
          <ParallaxFrame
            intensity={20}
            disabled={active.mediaType === 'video'}
            className="aspect-[16/9] max-h-[500px] w-full bg-black/10"
          >
            <MediaRenderer
              key={active.id}
              src={active.mediaUrl}
              alt={active.title}
              mediaType={active.mediaType}
              posterUrl={active.posterUrl}
              backgroundVideo={active.mediaType === 'video'}
              autoPlay={true}
              muted={true}
              loop={true}
              controls={false}
              className="w-full h-full object-cover"
            />
          </ParallaxFrame>
        </div>
        <div className="mt-5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h3 className="font-editorial text-xl lg:text-2xl font-medium">{active.title}</h3>
          <p
            className="text-sm"
            style={{ color: isDark ? 'rgba(255,255,255,0.7)' : theme.mutedTextColor }}
          >
            {active.subtitle}
          </p>
        </div>
      </ScrollReveal>
    </section>
  );
}

function SubPageGalleryBlock({
  block,
  panelCls,
  panelStyle,
  innerRadius,
  isDark,
}: {
  block: PageBlock;
  panelCls: string;
  panelStyle: React.CSSProperties;
  innerRadius: string;
  isDark: boolean;
}) {
  const { data } = useCms();
  const { theme } = data.settings;
  const [lightbox, setLightbox] = useState<MediaAsset | null>(null);

  const items = useMemo(() => {
    return data.media.filter((m) =>
      !block.galleryTopic || block.galleryTopic === 'all' ? true : m.category === block.galleryTopic
    );
  }, [data.media, block.galleryTopic]);

  if (items.length === 0) return null;

  return (
    <section className={panelCls} style={panelStyle}>
      <ScrollReveal>
        <div className="mb-8">
          {block.eyebrow && (
            <p
              className="text-xs font-medium tracking-[0.14em] mb-2"
              style={{ color: isDark ? '#B7D8C9' : theme.accentColor }}
            >
              {block.eyebrow}
            </p>
          )}
          <h2 className="font-editorial text-3xl lg:text-4xl font-medium">{block.heading}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((asset) => (
            <div key={asset.id} className="group">
              <button
                type="button"
                onClick={() => setLightbox(asset)}
                style={{ borderRadius: innerRadius }}
                className="relative w-full aspect-[4/3] overflow-hidden bg-black/10 cursor-pointer text-left block"
              >
                <MediaRenderer
                  src={asset.url}
                  alt={asset.title}
                  mediaType={asset.type === 'video' ? 'video' : 'image'}
                  posterUrl={asset.posterUrl}
                  backgroundVideo={asset.type === 'video'}
                  autoPlay={true}
                  muted={true}
                  loop={true}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  fallbackTitle={asset.title}
                />
                {asset.type === 'video' && (
                  <div className="absolute bottom-3 right-3 pointer-events-none z-20">
                    <span className="w-8 h-8 rounded-full bg-[#131509]/70 text-[#F6F6F3] flex items-center justify-center backdrop-blur-xs">
                      <Play className="w-3.5 h-3.5 ml-0.5" />
                    </span>
                  </div>
                )}
              </button>
              <div className="mt-3">
                <h3 className="text-sm font-medium">{asset.title}</h3>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: isDark ? 'rgba(255,255,255,0.68)' : theme.mutedTextColor }}
                >
                  {asset.caption}
                </p>
              </div>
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
              <span>{lightbox.title}</span>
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
                alt={lightbox.title}
                mediaType={lightbox.type === 'video' ? 'video' : 'image'}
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
