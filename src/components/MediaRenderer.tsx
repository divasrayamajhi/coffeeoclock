import { useEffect, useRef, useState } from 'react';
import { Coffee, Film } from 'lucide-react';
import { getVideoEmbedUrl } from '../utils/mediaUtils';
import { useResolvedMediaUrl } from '../utils/mediaStore';

interface MediaRendererProps {
  src: string;
  alt: string;
  mediaType?: 'image' | 'video';
  posterUrl?: string;
  className?: string;
  controls?: boolean;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  backgroundVideo?: boolean;
  fallbackTitle?: string;
}

export function MediaRenderer({
  src,
  alt,
  mediaType = 'image',
  posterUrl,
  className = 'w-full h-full object-cover',
  controls = true,
  autoPlay = true,
  muted = true,
  loop = true,
  backgroundVideo = false,
  fallbackTitle,
}: MediaRendererProps) {
  const resolvedSrc = useResolvedMediaUrl(src);
  const resolvedPoster = useResolvedMediaUrl(posterUrl);
  const [imgFailed, setImgFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const shouldAutoPlay = autoPlay || backgroundVideo;
  const shouldMute = muted;
  const shouldLoop = loop || backgroundVideo;

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc, src]);

  // Keep DOM muted property synced when user toggles sound controls (e.g. Hero Sound On/Off)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || mediaType !== 'video') return;
    video.muted = shouldMute;
    if (shouldMute) {
      video.defaultMuted = true;
      video.setAttribute('muted', '');
    } else {
      video.defaultMuted = false;
      video.removeAttribute('muted');
    }
  }, [shouldMute, mediaType]);

  // Bulletproof autoplay across iOS Safari, Android Chrome, and Desktop browsers
  useEffect(() => {
    const video = videoRef.current;
    if (!video || mediaType !== 'video' || !resolvedSrc || !shouldAutoPlay) return;

    // Imperatively set inline & mute attributes so iOS Safari allows autoplay on first paint
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', 'true');
    video.setAttribute('x5-playsinline', 'true');
    video.setAttribute('autoplay', '');

    if (shouldMute) {
      video.muted = true;
      video.defaultMuted = true;
      video.setAttribute('muted', '');
    }

    let disposed = false;

    const attemptPlay = () => {
      if (disposed || !video || !video.paused) return;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (disposed || !video) return;
          // If browser blocked unmuted autoplay (common on mobile/Chrome), mute and immediately retry
          if (!video.muted) {
            video.muted = true;
            video.defaultMuted = true;
            video.setAttribute('muted', '');
            video.play().catch(() => {
              // Will retry on visibility / intersection / first touch interaction
            });
          }
        });
      }
    };

    const onReady = () => attemptPlay();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        attemptPlay();
      }
    };

    // Fallback unlock for iOS Low Power Mode where video play requires first touch/scroll
    const onFirstInteraction = () => {
      attemptPlay();
    };

    video.addEventListener('loadedmetadata', onReady);
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('touchstart', onFirstInteraction, { passive: true, once: true });
    window.addEventListener('pointerdown', onFirstInteraction, { passive: true, once: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              attemptPlay();
            }
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(video);
    }

    attemptPlay();

    return () => {
      disposed = true;
      video.removeEventListener('loadedmetadata', onReady);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('touchstart', onFirstInteraction);
      window.removeEventListener('pointerdown', onFirstInteraction);
      observer?.disconnect();
    };
  }, [mediaType, resolvedSrc, shouldAutoPlay, shouldMute]);

  if (mediaType === 'video') {
    const embedUrl = getVideoEmbedUrl(
      resolvedSrc,
      shouldAutoPlay,
      shouldMute || shouldAutoPlay,
      backgroundVideo
    );

    if (embedUrl) {
      if (backgroundVideo) {
        return (
          <div className="relative w-full h-full overflow-hidden bg-[#12100E]">
            {resolvedPoster && (
              <img
                src={resolvedPoster}
                alt={alt}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <iframe
              src={embedUrl}
              title={alt}
              aria-label={alt}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[177.78vh] min-w-full h-[56.25vw] min-h-full pointer-events-none"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            />
          </div>
        );
      }

      return (
        <iframe
          src={embedUrl}
          title={alt}
          className={className}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      );
    }

    if (!resolvedSrc) {
      return (
        <div
          className={`flex flex-col items-center justify-center bg-[#181512] text-[#D8D1C7] p-6 text-center ${className}`}
        >
          <Film className="w-7 h-7 mb-2 opacity-70" />
          <span className="text-sm font-medium">{fallbackTitle || alt}</span>
        </div>
      );
    }

    return (
      <div className="relative w-full h-full overflow-hidden bg-[#12100E]">
        {resolvedPoster && backgroundVideo && (
          <img
            src={resolvedPoster}
            alt={alt}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <video
          ref={videoRef}
          src={resolvedSrc}
          poster={resolvedPoster || undefined}
          controls={controls && !backgroundVideo}
          autoPlay={shouldAutoPlay}
          muted={shouldMute}
          loop={shouldLoop}
          playsInline
          preload="auto"
          className={`relative z-10 ${className}`}
        />
      </div>
    );
  }

  if (!resolvedSrc || imgFailed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EDEAE2] to-[#DDD6C9] text-[#5C554E] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Coffee className="w-7 h-7 mb-2 text-[#7A4924]/70" />
        <span className="text-sm font-medium text-[#2B2622] line-clamp-2 max-w-[220px]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
