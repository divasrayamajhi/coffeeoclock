import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Lightweight IntersectionObserver scroll-reveal wrapper.
 * - Immediately shows elements already in/above the viewport on mount.
 * - Triggers slightly before entering the viewport (rootMargin +40px) so tall sections never stall invisible.
 * - Clears transform & will-change once settled so GPU layers and fixed descendants are never trapped.
 */
interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  yOffset?: number;
}

export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
  yOffset = 22,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rect = el.getBoundingClientRect();
    if (reduced || rect.top < window.innerHeight * 0.98) {
      setShown(true);
      setSettled(true);
      return;
    }

    const reveal = () => {
      setShown(true);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 60) {
            reveal();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
    );

    observer.observe(el);
    // Safety fallback: ensure dynamically hydrated CMS content is never trapped invisible on mobile
    const safetyTimer = window.setTimeout(() => {
      reveal();
      observer.disconnect();
    }, 900);

    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!shown || settled) return;
    const timer = window.setTimeout(() => setSettled(true), 760 + delayMs);
    return () => window.clearTimeout(timer);
  }, [shown, settled, delayMs]);

  return (
    <div
      ref={ref}
      className={className}
      style={
        settled
          ? undefined
          : {
              opacity: shown ? 1 : 0,
              transform: shown ? 'translate3d(0, 0, 0)' : `translate3d(0, ${yOffset}px, 0)`,
              transition: `opacity 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms, transform 680ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`,
              willChange: 'transform, opacity',
            }
      }
    >
      {children}
    </div>
  );
}

/**
 * Scroll-linked vertical parallax media container (compositor transform only).
 * - Mathematically guarantees zero exposed edges: dynamically caps vertical shift to frame height
 *   and computes exact scale bleed > 2 * maxShift / height + safety buffer.
 * - Supports `disabled` (e.g., interactive video players with controls or carousels with overlay buttons)
 *   so controls are never zoomed or clipped.
 */
interface ParallaxFrameProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number; // max px range (+/-)
  disabled?: boolean;
}

export function ParallaxFrame({
  children,
  className = '',
  intensity = 22,
  disabled = false,
}: ParallaxFrameProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    if (disabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      inner.style.transform = 'none';
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const outer = outerRef.current;
      const layer = innerRef.current;
      if (!outer || !layer) return;

      const rect = outer.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const frameHeight = rect.height;
      if (frameHeight <= 0) return;

      // Cap parallax travel to 7% of the frame's own height so short frames never over-zoom or reveal edges
      const maxShift = Math.min(intensity, Math.max(8, Math.round(frameHeight * 0.07)));
      // Exact scale needed to completely cover +/- maxShift with a 2.5% safety bleed margin
      const safeScale = 1 + (maxShift * 2) / frameHeight + 0.025;

      // Only compute offscreen clamped endpoints if outside viewport
      const centerProgress = (rect.top + frameHeight / 2 - vh / 2) / (vh * 0.72);
      const clamped = Math.max(-1, Math.min(1, centerProgress));
      const shift = clamped * maxShift;

      layer.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0) scale(${safeScale.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    const ro = new ResizeObserver(onScroll);
    if (outerRef.current) ro.observe(outerRef.current);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [intensity, disabled]);

  return (
    <div ref={outerRef} className={`parallax-clip ${className}`}>
      <div
        ref={innerRef}
        className={`w-full h-full ${disabled ? '' : 'will-change-transform'}`}
        style={disabled ? undefined : { transform: 'translate3d(0, 0, 0) scale(1.12)' }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Unified Agrovas-style Sticky Parallax Stacking Deck:
 * Coordinates all cards from a single shared ResizeObserver + batch rAF scroll loop.
 * - All-or-nothing viewport fit check: sticky stacking activates ONLY when desktop (>=1024px)
 *   AND every pinned card fits cleanly inside the viewport simultaneously. This completely prevents
 *   mixed sticky/non-sticky sibling overlap glitches on compact laptop viewports.
 * - Batch-reads all card rects first, then batch-writes GPU transforms (zero layout thrashing).
 * - The final card scrolls naturally over the stack without pinning or stalling against the footer.
 */
interface StickyDeckContextValue {
  deckSticky: boolean;
  baseTop: number;
  stepPx: number;
  total: number;
  registerSlot: (
    index: number,
    wrapper: HTMLDivElement | null,
    card: HTMLDivElement | null
  ) => void;
}

const StickyDeckContext = createContext<StickyDeckContextValue | null>(null);

interface StickyCardDeckProps {
  children: React.ReactNode;
  total: number;
  className?: string;
  baseTop?: number;
  stepPx?: number;
}

export function StickyCardDeck({
  children,
  total,
  className = '',
  baseTop = 86,
  stepPx = 14,
}: StickyCardDeckProps) {
  const slotsRef = useRef<Map<number, { wrapper: HTMLDivElement; card: HTMLDivElement }>>(new Map());
  const roRef = useRef<ResizeObserver | null>(null);
  const evaluateFitRef = useRef<() => void>(() => {});
  const [deckSticky, setDeckSticky] = useState(false);

  const registerSlot = useCallback(
    (index: number, wrapper: HTMLDivElement | null, card: HTMLDivElement | null) => {
      const prev = slotsRef.current.get(index);
      if (prev && roRef.current) {
        roRef.current.unobserve(prev.card);
      }
      if (wrapper && card) {
        slotsRef.current.set(index, { wrapper, card });
        if (roRef.current) {
          roRef.current.observe(card);
        }
      } else {
        slotsRef.current.delete(index);
      }
      evaluateFitRef.current();
    },
    []
  );

  // Evaluate whether the entire deck can safely pin without clipping any card
  useEffect(() => {
    const evaluateFit = () => {
      if (total <= 1 || window.innerWidth < 1024) {
        setDeckSticky(false);
        return;
      }

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        setDeckSticky(false);
        return;
      }

      const vh = window.innerHeight;
      let allFit = true;

      for (let i = 0; i < total - 1; i++) {
        const slot = slotsRef.current.get(i);
        if (!slot) continue;
        const cardH = slot.card.offsetHeight;
        const topOffset = baseTop + Math.min(i, 5) * stepPx;
        if (cardH <= 0 || cardH > vh - topOffset - 16) {
          allFit = false;
          break;
        }
      }

      setDeckSticky(allFit);
    };

    evaluateFitRef.current = evaluateFit;
    const rafInit = window.requestAnimationFrame(evaluateFit);
    const ro = new ResizeObserver(evaluateFit);
    roRef.current = ro;
    for (const slot of slotsRef.current.values()) {
      ro.observe(slot.card);
    }
    window.addEventListener('resize', evaluateFit, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafInit);
      ro.disconnect();
      roRef.current = null;
      window.removeEventListener('resize', evaluateFit);
    };
  }, [total, baseTop, stepPx]);

  // Single batch-read / batch-write rAF scroll loop driving silky stacking recession
  useEffect(() => {
    const resetAll = () => {
      for (const slot of slotsRef.current.values()) {
        slot.card.style.transform = '';
        slot.card.style.opacity = '';
      }
    };

    if (!deckSticky) {
      resetAll();
      return;
    }

    let rafId = 0;

    const updateAll = () => {
      rafId = 0;
      const rects = new Map<number, DOMRect>();
      // Phase 1: Batch DOM reads
      for (let i = 0; i < total; i++) {
        const slot = slotsRef.current.get(i);
        if (slot) {
          rects.set(i, slot.wrapper.getBoundingClientRect());
        }
      }

      // Phase 2: Batch GPU writes
      for (let i = 0; i < total; i++) {
        const slot = slotsRef.current.get(i);
        if (!slot) continue;

        // Final card sits crisp on top at full scale & opacity
        if (i >= total - 1) {
          slot.card.style.transform = 'translate3d(0, 0, 0) scale(1)';
          slot.card.style.opacity = '1';
          continue;
        }

        const currRect = rects.get(i);
        const nextRect = rects.get(i + 1);
        if (!currRect || !nextRect) continue;

        const topOffset = baseTop + Math.min(i, 5) * stepPx;
        const nextTopOffset = baseTop + Math.min(i + 1, 5) * stepPx;

        // Smooth 0 -> 1 progress while the next card glides up from below this card to its own pin position
        const startY = topOffset + currRect.height;
        const endY = nextTopOffset;
        const span = Math.max(200, startY - endY);
        const directCover = Math.max(0, Math.min(1, (startY - nextRect.top) / span));

        // Add subtle cumulative depth for any cards stacked further above (i+2, i+3...)
        let extraDepth = 0;
        for (let j = i + 2; j < total; j++) {
          const deeperRect = rects.get(j);
          if (!deeperRect) continue;
          const deepEndY = baseTop + Math.min(j, 5) * stepPx;
          const deepStartY = deepEndY + currRect.height * 0.85;
          const p = Math.max(0, Math.min(1, (deepStartY - deeperRect.top) / Math.max(180, deepStartY - deepEndY)));
          extraDepth += p * 0.35;
        }

        const totalRecession = Math.min(1.6, directCover + extraDepth);
        const scale = 1 - totalRecession * 0.032;
        const opacity = Math.max(0.76, 1 - totalRecession * 0.12);
        const lift = -directCover * 4;

        slot.card.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        slot.card.style.opacity = `${opacity.toFixed(3)}`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateAll);
    };

    updateAll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      resetAll();
    };
  }, [deckSticky, total, baseTop, stepPx]);

  const contextValue = useMemo(
    () => ({ deckSticky, baseTop, stepPx, total, registerSlot }),
    [deckSticky, baseTop, stepPx, total, registerSlot]
  );

  return (
    <StickyDeckContext.Provider value={contextValue}>
      <div className={className}>{children}</div>
    </StickyDeckContext.Provider>
  );
}

interface StickyParallaxCardProps {
  children: React.ReactNode;
  index: number;
  total: number;
  className?: string;
}

export function StickyParallaxCard({
  children,
  index,
  total,
  className = '',
}: StickyParallaxCardProps) {
  const deck = useContext(StickyDeckContext);
  const registerSlot = deck?.registerSlot;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!registerSlot) return;
    registerSlot(index, wrapperRef.current, cardRef.current);
    return () => registerSlot(index, null, null);
  }, [registerSlot, index]);

  const isLast = index >= (deck?.total ?? total) - 1;
  const shouldStick = Boolean(deck?.deckSticky) && !isLast;
  const topOffset = (deck?.baseTop ?? 86) + Math.min(index, 5) * (deck?.stepPx ?? 14);

  return (
    <div
      ref={wrapperRef}
      style={{
        position: shouldStick ? 'sticky' : 'relative',
        top: shouldStick ? `${topOffset}px` : undefined,
        zIndex: 10 + index,
      }}
    >
      <div
        ref={cardRef}
        className={`origin-top ${shouldStick ? 'will-change-transform' : ''} transition-shadow duration-300 ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
