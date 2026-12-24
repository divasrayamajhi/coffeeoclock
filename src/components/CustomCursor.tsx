import { useEffect, useRef, useState } from 'react';
import { CursorSettings } from '../types/cms';
import { useResolvedMediaUrl } from '../utils/mediaStore';

export function CursorGlyph({
  cursor,
  hovered = false,
}: {
  cursor: CursorSettings;
  hovered?: boolean;
}) {
  const size = Math.min(64, Math.max(18, cursor.size || 28));
  const color = cursor.accentColor || '#7A4924';
  const scale = hovered && cursor.scaleOnHover ? 1.25 : 1;
  const resolvedCustomImage = useResolvedMediaUrl(cursor.customImageUrl);

  if (cursor.mode === 'custom-image' && resolvedCustomImage) {
    return (
      <img
        src={resolvedCustomImage}
        alt=""
        referrerPolicy="no-referrer"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          transform: `scale(${scale})`,
          transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="object-contain select-none pointer-events-none drop-shadow-xs"
      />
    );
  }

  switch (cursor.preset) {
    case 'coffee-bean':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          style={{
            transform: `rotate(-20deg) scale(${scale})`,
            transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <ellipse cx="16" cy="16" rx="10" ry="13.5" fill={color} stroke="#F6F4EF" strokeWidth="1.5" />
          <path
            d="M16 4.5C13.2 10 18.8 22 16 27.5"
            stroke="#F6F4EF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'espresso-cup':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          style={{
            transform: `scale(${scale})`,
            transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <path
            d="M7 11H21V18C21 21.866 17.866 25 14 25C10.134 25 7 21.866 7 18V11Z"
            fill={color}
            stroke="#F6F4EF"
            strokeWidth="1.5"
          />
          <path
            d="M21 13H23.5C25.1569 13 26.5 14.3431 26.5 16C26.5 17.6569 25.1569 19 23.5 19H21"
            stroke={color}
            strokeWidth="2"
          />
          <line x1="6" y1="27.5" x2="22" y2="27.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'editorial-cross':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          style={{
            transform: `scale(${scale})`,
            transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <line x1="16" y1="3" x2="16" y2="29" stroke={color} strokeWidth="1.5" />
          <line x1="3" y1="16" x2="29" y2="16" stroke={color} strokeWidth="1.5" />
          <circle cx="16" cy="16" r="3" fill="#F6F4EF" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'warm-dot':
      return (
        <div
          style={{
            width: `${Math.round(size * 0.55)}px`,
            height: `${Math.round(size * 0.55)}px`,
            backgroundColor: color,
            transform: `scale(${hovered && cursor.scaleOnHover ? 1.8 : 1})`,
            transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="rounded-full border border-[#F6F4EF]/80"
        />
      );
    case 'minimal-ring':
    default:
      return (
        <div
          style={{
            width: `${size}px`,
            height: `${size}px`,
            borderColor: color,
            transform: `scale(${hovered && cursor.scaleOnHover ? 1.35 : 1})`,
            transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="rounded-full border-[1.5px] flex items-center justify-center bg-transparent"
        >
          <div
            style={{ backgroundColor: color }}
            className="w-1.5 h-1.5 rounded-full"
          />
        </div>
      );
  }
}

interface CustomCursorProps {
  cursor: CursorSettings;
  active: boolean;
}

export function CustomCursor({ cursor, active }: CustomCursorProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [isFinePointer, setIsFinePointer] = useState(false);

  const shouldEnable = active && cursor.enabled && isFinePointer;

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    const sync = () => setIsFinePointer(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (shouldEnable) {
      document.body.classList.add('has-custom-cursor');
    } else {
      document.body.classList.remove('has-custom-cursor');
    }
    return () => {
      document.body.classList.remove('has-custom-cursor');
    };
  }, [shouldEnable]);

  useEffect(() => {
    if (!shouldEnable) return;

    const handleMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (isTextInput) {
        setVisible(false);
        return;
      }

      setVisible(true);
      const interactive = Boolean(
        target?.closest('a, button, [role="button"], select, label, summary')
      );
      setHovered(interactive);

      if (elRef.current) {
        const offset = cursor.hotspot === 'center' ? '-50%, -50%' : '0%, 0%';
        elRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(${offset})`;
      }
    };

    const handleLeave = () => setVisible(false);

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [shouldEnable, cursor.hotspot]);

  if (!shouldEnable) return null;

  return (
    <div
      ref={elRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-[9999] pointer-events-none will-change-transform"
      style={{
        opacity: visible ? 1 : 0,
        transition: 'opacity 140ms ease',
      }}
    >
      <CursorGlyph cursor={cursor} hovered={hovered} />
    </div>
  );
}
