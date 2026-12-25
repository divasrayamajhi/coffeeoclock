import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { HomePillarSection, ThemeSettings } from '../../types/cms';
import { MediaRenderer } from '../MediaRenderer';
import { ParallaxFrame, StickyCardDeck, StickyParallaxCard } from '../ScrollMotion';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { data } = useCms();
  const { homeHero, homePillars, settings } = data;
  const { theme } = settings;

  const [carouselIdx, setCarouselIdx] = useState(0);
  // Always start muted so iOS Safari, Android Chrome, and Desktop browsers never block autoplay
  const [heroMuted, setHeroMuted] = useState(true);
  const [filmModalOpen, setFilmModalOpen] = useState(false);
  const heroSectionRef = useRef<HTMLDivElement | null>(null);
  const heroBgRef = useRef<HTMLDivElement | null>(null);

  const visiblePillars = [...homePillars]
    .filter((p) => p.visible)
    .sort((a, b) => a.order - b.order);

  useEffect(() => {
    setHeroMuted(true);
  }, [homeHero.videoUrl]);

  const isHeroVideo = homeHero.mode === 'video';

  useEffect(() => {
    const el = heroBgRef.current;
    if (!el) return;
    // Disable CSS scale/parallax transform on video heroes so iOS Safari never clips or blocks video playback
    if (isHeroVideo || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.transform = 'none';
      return;
    }
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const section = heroSectionRef.current;
      const bg = heroBgRef.current;
      if (!section || !bg) return;

      const rect = section.getBoundingClientRect();
      const h = rect.height || window.innerHeight || 700;
      const docTop = Math.max(0, rect.top + window.scrollY);
      // Progress 0 (page at top) -> 1 (hero scrolled completely past top)
      const progress = Math.max(0, Math.min(1, window.scrollY / Math.max(300, h + docTop)));
      // Keep max downward shift strictly inside the 6% top bleed of scale(1.14) -> zero top gap ever!
      const maxShift = Math.min(44, h * 0.055);
      const translate = progress * maxShift;
      const scale = 1.14 - progress * 0.03;
      bg.style.transform = `translate3d(0, ${translate.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [isHeroVideo]);

  useEffect(() => {
    if (
      homeHero.mode !== 'carousel' ||
      !homeHero.carouselAutoPlay ||
      homeHero.carouselSlides.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setCarouselIdx((prev) => (prev + 1) % homeHero.carouselSlides.length);
    }, Math.max(3000, homeHero.carouselIntervalMs || 6000));
    return () => window.clearInterval(timer);
  }, [
    homeHero.mode,
    homeHero.carouselAutoPlay,
    homeHero.carouselIntervalMs,
    homeHero.carouselSlides.length,
  ]);

  const activeSlide =
    homeHero.carouselSlides[carouselIdx] || homeHero.carouselSlides[0];

  return (
    <div>
      {/* SECTION 1: AGROVAS FRAMED FULL-VIEWPORT HERO WITH PARALLAX */}
      <section className="px-3 sm:px-4 lg:px-5 pt-4 sm:pt-5 lg:pt-6">
        <div
          ref={heroSectionRef}
          className="max-w-[1360px] mx-auto relative parallax-clip min-h-[76svh] lg:min-h-[calc(100svh-120px)] text-[#F6F6F3] flex items-end"
          style={{
            borderRadius: `${theme.cardRadiusPx}px`,
            backgroundColor: theme.darkBandColor,
          }}
        >
          {/* Parallax Background Media Layer */}
          <div
            ref={heroBgRef}
            className={`absolute inset-0 ${isHeroVideo ? '' : 'will-change-transform'}`}
            style={isHeroVideo ? undefined : { transform: 'translate3d(0, 0, 0) scale(1.14)' }}
          >
            {homeHero.mode === 'video' && (
              <MediaRenderer
                src={homeHero.videoUrl}
                alt={homeHero.headline}
                mediaType="video"
                posterUrl={homeHero.videoPosterUrl}
                backgroundVideo={true}
                autoPlay={true}
                muted={heroMuted}
                loop={homeHero.videoLoop !== false}
                className="w-full h-full object-cover"
                fallbackTitle={homeHero.headline}
              />
            )}

            {homeHero.mode === 'image' && (
              <MediaRenderer
                src={homeHero.imageUrl}
                alt={homeHero.headline}
                mediaType="image"
                className="w-full h-full object-cover"
                fallbackTitle={homeHero.headline}
              />
            )}

            {homeHero.mode === 'carousel' && activeSlide && (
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
                className="w-full h-full object-cover transition-opacity duration-700"
                fallbackTitle={activeSlide.title}
              />
            )}
          </div>

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#131509]/92 via-[#131509]/35 to-[#131509]/30 pointer-events-none"
          />

          <div className="relative z-10 w-full px-6 sm:px-10 lg:px-14 pt-16 sm:pt-20 pb-10 sm:pb-12 lg:pb-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-8">
                <p className="text-xs font-medium tracking-[0.14em] text-[#D7E4D6] mb-5">
                  {homeHero.eyebrow}
                </p>
                <h1
                  className="font-editorial text-[clamp(2.5rem,5.4vw,4.75rem)] font-medium leading-[1.02] tracking-[-0.03em] text-white"
                  style={{ textWrap: 'balance' }}
                >
                  {homeHero.mode === 'carousel' && activeSlide
                    ? activeSlide.title
                    : homeHero.headline}
                </h1>
                <p className="mt-5 text-sm sm:text-base text-[#D7DBD4] leading-relaxed max-w-xl">
                  {homeHero.mode === 'carousel' && activeSlide
                    ? activeSlide.subtitle
                    : homeHero.subheadline}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-5">
                  {homeHero.ctaLabel && (
                    <button
                      type="button"
                      onClick={() => onNavigate(homeHero.ctaTarget || '/cafe')}
                      className="group inline-flex items-center gap-2.5 px-6 py-3.5 text-xs font-semibold rounded-full bg-[#F6F6F3] text-[#131509] hover:bg-white transition-colors cursor-pointer"
                    >
                      <span>{homeHero.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  )}

                  {homeHero.mode === 'video' && homeHero.videoUrl && (
                    <button
                      type="button"
                      onClick={() => setFilmModalOpen(true)}
                      className="inline-flex items-center gap-2 text-xs font-medium text-[#E6EEE5] hover:text-white border-b border-white/40 hover:border-white pb-1 transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Watch Film</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-4 flex items-center lg:justify-end gap-3">
                {homeHero.mode === 'video' && (
                  <button
                    type="button"
                    onClick={() => setHeroMuted((m) => !m)}
                    aria-label={heroMuted ? 'Unmute background film' : 'Mute background film'}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full text-[#F6F6F3] bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-colors cursor-pointer"
                  >
                    {heroMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{heroMuted ? 'Sound Off' : 'Sound On'}</span>
                  </button>
                )}

                {homeHero.mode === 'carousel' && homeHero.carouselSlides.length > 1 && (
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs tabular-nums text-[#E6EEE5] mr-1">
                      {String(carouselIdx + 1).padStart(2, '0')} /{' '}
                      {String(homeHero.carouselSlides.length).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCarouselIdx(
                          (prev) =>
                            (prev - 1 + homeHero.carouselSlides.length) %
                            homeHero.carouselSlides.length
                        )
                      }
                      aria-label="Previous hero slide"
                      className="p-2.5 rounded-full bg-white/10 backdrop-blur-md border border-white/25 hover:bg-white/20 text-white cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCarouselIdx((prev) => (prev + 1) % homeHero.carouselSlides.length)
                      }
                      aria-label="Next hero slide"
                      className="p-2.5 rounded-full bg-white/10 backdrop-blur-md border border-white/25 hover:bg-white/20 text-white cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTIONS 2–6: AGROVAS UNIFIED STICKY PARALLAX STACKING DECK */}
      <section className="px-3 sm:px-4 lg:px-5 pt-10 pb-16 lg:pt-14 lg:pb-24">
        <StickyCardDeck
          total={visiblePillars.length}
          baseTop={86}
          stepPx={14}
          className="max-w-[1360px] mx-auto space-y-6 lg:space-y-8"
        >
          {visiblePillars.map((pillar, index) => (
            <StickyParallaxCard key={pillar.id} index={index} total={visiblePillars.length}>
              <PillarCard pillar={pillar} theme={theme} onNavigate={onNavigate} />
            </StickyParallaxCard>
          ))}
        </StickyCardDeck>
      </section>

      {/* Full Feature Film Modal */}
      {filmModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Coffee O'Clock Film"
          className="fixed inset-0 z-50 bg-[#131509]/92 backdrop-blur-sm flex items-center justify-center p-4 sm:p-10"
          onClick={() => setFilmModalOpen(false)}
        >
          <div
            className="w-full max-w-5xl rounded-[20px] overflow-hidden bg-[#131509] border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-3.5 border-b border-white/10 text-xs text-[#D7DBD4]">
              <span>{settings.brandName} · Feature Film</span>
              <button
                type="button"
                onClick={() => setFilmModalOpen(false)}
                aria-label="Close film player"
                className="p-1 text-white hover:opacity-75 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <MediaRenderer
                src={homeHero.videoUrl}
                alt={homeHero.headline}
                mediaType="video"
                posterUrl={homeHero.videoPosterUrl}
                autoPlay={true}
                muted={false}
                controls={true}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PillarCard({
  pillar,
  theme,
  onNavigate,
}: {
  pillar: HomePillarSection;
  theme: ThemeSettings;
  onNavigate: (path: string) => void;
}) {
  const outerRadius = `${theme.cardRadiusPx}px`;
  const innerRadius = `${Math.max(4, theme.cardRadiusPx - 8)}px`;

  const isVideo = pillar.mediaType === 'video';

  // 1. Accent / Forest Split Card
  if (pillar.layout === 'forest-split') {
    return (
      <article
        className="text-[#F6F6F3] p-6 sm:p-7 lg:p-8 shadow-[0_18px_48px_-24px_rgba(7,80,63,0.45)]"
        style={{ backgroundColor: theme.accentColor, borderRadius: outerRadius }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-0.5">
            <div>
              <div className="flex items-baseline gap-3 text-xs font-medium tracking-[0.12em] text-white/75 mb-3.5">
                <span className="font-mono tabular-nums">{pillar.indexLabel}</span>
                <span aria-hidden="true">/</span>
                <span>{pillar.eyebrow}</span>
              </div>
              <h2
                className="font-editorial text-3xl sm:text-4xl lg:text-[2.5rem] font-medium leading-[1.06] text-white"
                style={{ textWrap: 'balance' }}
              >
                {pillar.title}
              </h2>
              <p className="mt-3.5 text-sm sm:text-base text-white/90 leading-relaxed">{pillar.lead}</p>
              <p className="mt-2.5 text-sm text-white/75 leading-[1.68]">{pillar.body}</p>
            </div>

            <div className="mt-5 pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-white/75">{pillar.detailLine}</span>
              <button
                type="button"
                onClick={() => onNavigate(pillar.targetSlug)}
                className="group inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full bg-white text-[#131509] hover:opacity-90 transition-opacity self-start sm:self-auto whitespace-nowrap cursor-pointer"
              >
                <span>{pillar.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div style={{ borderRadius: innerRadius }} className="parallax-clip h-full">
              <ParallaxFrame
                intensity={20}
                disabled={isVideo}
                className="h-[280px] sm:h-[340px] lg:h-[395px] w-full bg-black/20"
              >
                <MediaRenderer
                  src={pillar.mediaUrl}
                  alt={pillar.title}
                  mediaType={pillar.mediaType}
                  posterUrl={pillar.videoPosterUrl}
                  autoPlay={true}
                  muted={true}
                  loop={true}
                  backgroundVideo={isVideo}
                  controls={false}
                  className="w-full h-full object-cover"
                  fallbackTitle={pillar.eyebrow}
                />
              </ParallaxFrame>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // 2. Dark Band Card
  if (pillar.layout === 'dark-split') {
    return (
      <article
        className="text-[#F6F6F3] p-6 sm:p-7 lg:p-8 shadow-[0_18px_48px_-24px_rgba(19,21,9,0.5)]"
        style={{ backgroundColor: theme.darkBandColor, borderRadius: outerRadius }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-0.5">
            <div>
              <div className="flex items-baseline gap-3 text-xs font-medium tracking-[0.12em] text-white/70 mb-3.5">
                <span className="font-mono tabular-nums">{pillar.indexLabel}</span>
                <span aria-hidden="true">/</span>
                <span>{pillar.eyebrow}</span>
              </div>
              <h2
                className="font-editorial text-3xl sm:text-4xl lg:text-[2.5rem] font-medium leading-[1.06] text-white"
                style={{ textWrap: 'balance' }}
              >
                {pillar.title}
              </h2>
              <p className="mt-3.5 text-sm sm:text-base text-white/88 leading-relaxed">{pillar.lead}</p>
              <p className="mt-2.5 text-sm text-white/68 leading-[1.68]">{pillar.body}</p>
            </div>

            <div className="mt-5 pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-white/60">{pillar.detailLine}</span>
              <button
                type="button"
                onClick={() => onNavigate(pillar.targetSlug)}
                className="group inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full bg-white text-[#131509] hover:opacity-90 transition-opacity self-start sm:self-auto whitespace-nowrap cursor-pointer"
              >
                <span>{pillar.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div style={{ borderRadius: innerRadius }} className="parallax-clip h-full">
              <ParallaxFrame
                intensity={20}
                disabled={isVideo}
                className="h-[280px] sm:h-[340px] lg:h-[395px] w-full bg-white/5"
              >
                <MediaRenderer
                  src={pillar.mediaUrl}
                  alt={pillar.title}
                  mediaType={pillar.mediaType}
                  posterUrl={pillar.videoPosterUrl}
                  autoPlay={true}
                  muted={true}
                  loop={true}
                  backgroundVideo={isVideo}
                  controls={false}
                  className="w-full h-full object-cover"
                  fallbackTitle={pillar.eyebrow}
                />
              </ParallaxFrame>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // 3. Tint / Sage Panoramic Stack Card (harmonized height ~460px to match split cards)
  if (pillar.layout === 'editorial-stack') {
    return (
      <article
        className="border border-black/8 p-6 sm:p-7 lg:p-8 shadow-[0_18px_48px_-28px_rgba(19,21,9,0.2)]"
        style={{
          backgroundColor: theme.surfaceTintColor,
          color: theme.textColor,
          borderRadius: outerRadius,
        }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-3.5">
          <div
            className="flex items-baseline gap-3 text-xs font-medium tracking-[0.12em]"
            style={{ color: theme.accentColor }}
          >
            <span className="font-mono tabular-nums">{pillar.indexLabel}</span>
            <span aria-hidden="true">/</span>
            <span>{pillar.eyebrow}</span>
          </div>
          <span className="text-xs" style={{ color: theme.mutedTextColor }}>
            {pillar.detailLine}
          </span>
        </div>

        <div style={{ borderRadius: innerRadius }} className="parallax-clip mb-5">
          <ParallaxFrame
            intensity={16}
            disabled={isVideo}
            className="h-[200px] sm:h-[225px] lg:h-[225px] w-full bg-black/5"
          >
            <MediaRenderer
              src={pillar.mediaUrl}
              alt={pillar.title}
              mediaType={pillar.mediaType}
              posterUrl={pillar.videoPosterUrl}
              autoPlay={true}
              muted={true}
              loop={true}
              backgroundVideo={isVideo}
              controls={false}
              className="w-full h-full object-cover"
              fallbackTitle={pillar.eyebrow}
            />
          </ParallaxFrame>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-9 items-end">
          <div className="lg:col-span-5">
            <h2
              className="font-editorial text-3xl sm:text-4xl lg:text-[2.35rem] font-medium leading-[1.06]"
              style={{ textWrap: 'balance', color: theme.textColor }}
            >
              {pillar.title}
            </h2>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between">
            <p className="text-sm sm:text-base leading-relaxed">{pillar.lead}</p>
            <p className="mt-2 text-sm leading-[1.65]" style={{ color: theme.mutedTextColor }}>
              {pillar.body}
            </p>
            <div>
              <button
                type="button"
                onClick={() => onNavigate(pillar.targetSlug)}
                className="group mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full text-white hover:opacity-90 transition-opacity cursor-pointer"
                style={{ backgroundColor: theme.accentColor }}
              >
                <span>{pillar.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // 4 & 5. Primary Surface ('media-left') or Soft Tint ('media-right') Split Card
  const isMediaLeft = pillar.layout === 'media-left';

  return (
    <article
      className="border border-black/8 p-6 sm:p-7 lg:p-8 shadow-[0_18px_48px_-28px_rgba(19,21,9,0.18)]"
      style={{
        backgroundColor: isMediaLeft
          ? theme.surfaceColor
          : `color-mix(in srgb, ${theme.surfaceColor} 65%, ${theme.surfaceTintColor})`,
        color: theme.textColor,
        borderRadius: outerRadius,
      }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-stretch">
        <div className={`lg:col-span-7 ${isMediaLeft ? 'lg:order-1' : 'lg:order-2'}`}>
          <div style={{ borderRadius: innerRadius }} className="parallax-clip h-full">
            <ParallaxFrame
              intensity={20}
              disabled={isVideo}
              className="h-[280px] sm:h-[340px] lg:h-[395px] w-full bg-black/5"
            >
              <MediaRenderer
                src={pillar.mediaUrl}
                alt={pillar.title}
                mediaType={pillar.mediaType}
                posterUrl={pillar.videoPosterUrl}
                autoPlay={true}
                muted={true}
                loop={true}
                backgroundVideo={isVideo}
                controls={false}
                className="w-full h-full object-cover"
                fallbackTitle={pillar.eyebrow}
              />
            </ParallaxFrame>
          </div>
        </div>

        <div
          className={`lg:col-span-5 flex flex-col justify-between py-0.5 ${
            isMediaLeft ? 'lg:order-2' : 'lg:order-1'
          }`}
        >
          <div>
            <div
              className="flex items-baseline gap-3 text-xs font-medium tracking-[0.12em] mb-3.5"
              style={{ color: theme.accentColor }}
            >
              <span className="font-mono tabular-nums">{pillar.indexLabel}</span>
              <span aria-hidden="true">/</span>
              <span>{pillar.eyebrow}</span>
            </div>
            <h2
              className="font-editorial text-3xl sm:text-4xl lg:text-[2.5rem] font-medium leading-[1.06]"
              style={{ textWrap: 'balance', color: theme.textColor }}
            >
              {pillar.title}
            </h2>
            <p className="mt-3.5 text-sm sm:text-base leading-relaxed">{pillar.lead}</p>
            <p className="mt-2.5 text-sm leading-[1.68]" style={{ color: theme.mutedTextColor }}>
              {pillar.body}
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs" style={{ color: theme.mutedTextColor }}>
              {pillar.detailLine}
            </span>
            <button
              type="button"
              onClick={() => onNavigate(pillar.targetSlug)}
              className="group inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full text-white hover:opacity-90 transition-opacity self-start sm:self-auto whitespace-nowrap cursor-pointer"
              style={{ backgroundColor: theme.darkBandColor }}
            >
              <span>{pillar.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
