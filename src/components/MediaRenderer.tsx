import { useCallback, useEffect, useRef, useState } from 'react';
import { Coffee, Film } from 'lucide-react';
import { getVideoEmbedUrl } from '../utils/mediaUtils';
import { useResolvedMediaUrl } from '../utils/mediaStore';
import { getActiveCompressionSettings } from '../utils/mediaOptimizer';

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
  priority?: boolean;
  fallbackTitle?: string;
}

function looksLikeVideoUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  if (!clean) return false;
  if (clean.startsWith('data:video/')) return true;
  if (
    clean.includes('youtube.com/watch') ||
    clean.includes('youtube.com/embed/') ||
    clean.includes('youtube.com/shorts/') ||
    clean.includes('youtu.be/') ||
    clean.includes('vimeo.com/')
  ) {
    return true;
  }
  const withoutQuery = clean.split('?')[0].split('#')[0];
  return /\.(mp4|webm|mov|m4v|ogv|ogg)$/.test(withoutQuery);
}

export function MediaRenderer({
  src,
  alt,
  mediaType = 'image',
  posterUrl,
  className = 'w-full h-full object-cover',
  controls = false,
  autoPlay = true,
  muted = true,
  loop = true,
  backgroundVideo = false,
  priority = false,
  fallbackTitle,
}: MediaRendererProps) {
  const resolvedSrc = useResolvedMediaUrl(src);
  const resolvedPoster = useResolvedMediaUrl(posterUrl);
  const [imgFailed, setImgFailed] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const effectiveMediaType: 'image' | 'video' =
    mediaType === 'video' || looksLikeVideoUrl(resolvedSrc || src) ? 'video' : 'image';

  const shouldAutoPlay = autoPlay || backgroundVideo;
  const shouldMute = muted;
  const shouldLoop = loop || backgroundVideo;

  useEffect(() => {
    setImgFailed(false);
    setVideoPlaying(false);
  }, [resolvedSrc, src]);

  // Synchronous ref callback runs during React commit BEFORE paint so iOS Safari sees
  // muted + playsinline HTML attributes immediately when evaluating autoplay eligibility.
  const attachVideoNode = useCallback(
    (el: HTMLVideoElement | null) => {
      videoRef.current = el;
      if (!el) return;
      el.playsInline = true;
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', 'true');
      el.setAttribute('x5-playsinline', 'true');
      if (shouldLoop) {
        el.loop = true;
        el.setAttribute('loop', '');
      }
      if (shouldAutoPlay) {
        el.autoplay = true;
        el.setAttribute('autoplay', '');
      }
      if (shouldMute) {
        el.muted = true;
        el.defaultMuted = true;
        el.setAttribute('muted', '');
      }
    },
    [shouldAutoPlay, shouldLoop, shouldMute]
  );

  // Sync mute state dynamically when user toggles Hero "Sound Off / Sound On"
  useEffect(() => {
    const video = videoRef.current;
    if (video && effectiveMediaType === 'video') {
      video.muted = shouldMute;
      if (shouldMute) {
        video.defaultMuted = true;
        video.setAttribute('muted', '');
      } else {
        video.defaultMuted = false;
        video.removeAttribute('muted');
      }
    }

    // Also command YouTube iframe mute/unmute without forcing iframe reload
    const iframe = iframeRef.current;
    if (iframe?.contentWindow && effectiveMediaType === 'video') {
      try {
        iframe.contentWindow.postMessage(
          JSON.stringify({
            event: 'command',
            func: shouldMute ? 'mute' : 'unMute',
            args: [],
          }),
          '*'
        );
      } catch {
        // ignore cross-origin postMessage errors
      }
    }
  }, [shouldMute, effectiveMediaType]);

  // Bulletproof HTML5 <video> autoplay across iOS Safari, Android Chrome, and Desktop
  useEffect(() => {
    const video = videoRef.current;
    if (!video || effectiveMediaType !== 'video' || !resolvedSrc || !shouldAutoPlay) return;

    let disposed = false;
    let unlocked = false;

    const removeInteractionUnlockers = () => {
      if (unlocked) return;
      unlocked = true;
      window.removeEventListener('touchstart', onUserUnlock);
      window.removeEventListener('touchend', onUserUnlock);
      window.removeEventListener('pointerdown', onUserUnlock);
      window.removeEventListener('scroll', onUserUnlock);
    };

    const attemptPlay = () => {
      if (disposed || !video) return;
      if (!video.paused && !video.ended) {
        setVideoPlaying(true);
        removeInteractionUnlockers();
        return;
      }

      // Ensure inline + muted attributes remain intact before play()
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', 'true');
      if (shouldMute) {
        video.muted = true;
        video.defaultMuted = true;
        video.setAttribute('muted', '');
      }

      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (disposed) return;
            setVideoPlaying(true);
            removeInteractionUnlockers();
          })
          .catch(() => {
            if (disposed || !video) return;
            // If browser blocked unmuted autoplay, force mute and retry immediately
            if (!video.muted) {
              video.muted = true;
              video.defaultMuted = true;
              video.setAttribute('muted', '');
              video
                .play()
                .then(() => {
                  if (disposed) return;
                  setVideoPlaying(true);
                  removeInteractionUnlockers();
                })
                .catch(() => {
                  // Keep unlock listeners active until user taps/scrolls
                });
            }
          });
      }
    };

    const onPlaying = () => {
      setVideoPlaying(true);
      removeInteractionUnlockers();
    };
    const onReady = () => attemptPlay();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        attemptPlay();
      }
    };
    const onUserUnlock = () => {
      attemptPlay();
    };

    video.addEventListener('playing', onPlaying);
    video.addEventListener('loadedmetadata', onReady);
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    video.addEventListener('canplaythrough', onReady);
    document.addEventListener('visibilitychange', onVisibility);
    // Keep unlockers attached until playback actually starts (fixes iOS Low Power Mode & slow 4G)
    window.addEventListener('touchstart', onUserUnlock, { passive: true });
    window.addEventListener('touchend', onUserUnlock, { passive: true });
    window.addEventListener('pointerdown', onUserUnlock, { passive: true });
    window.addEventListener('scroll', onUserUnlock, { passive: true });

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
        { threshold: 0.01 }
      );
      observer.observe(video);
    }

    attemptPlay();

    return () => {
      disposed = true;
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('loadedmetadata', onReady);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('canplaythrough', onReady);
      document.removeEventListener('visibilitychange', onVisibility);
      removeInteractionUnlockers();
      observer?.disconnect();
    };
  }, [effectiveMediaType, resolvedSrc, shouldAutoPlay, shouldMute]);

  // Trigger YouTube/Vimeo iframe play command on load & mobile visibility/touch
  const triggerIframePlay = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      // YouTube JS API commands
      win.postMessage(JSON.stringify({ event: 'command', func: 'mute', args: [] }), '*');
      win.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
      // Vimeo postMessage API commands
      win.postMessage(JSON.stringify({ method: 'setVolume', value: 0 }), '*');
      win.postMessage(JSON.stringify({ method: 'play' }), '*');
    } catch {
      // ignore cross-origin postMessage restrictions
    }
  }, []);

  if (effectiveMediaType === 'video') {
    // Always initialize embeds muted when autoplaying so mobile Safari & Chrome never block playback
    const embedUrl = getVideoEmbedUrl(
      resolvedSrc,
      shouldAutoPlay,
      shouldAutoPlay ? true : shouldMute,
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
              ref={iframeRef}
              src={embedUrl}
              title={alt}
              aria-label={alt}
              onLoad={triggerIframePlay}
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[177.78vh] min-w-full h-[56.25vw] min-h-full pointer-events-none"
              allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            />
          </div>
        );
      }

      return (
        <iframe
          ref={iframeRef}
          src={embedUrl}
          title={alt}
          onLoad={triggerIframePlay}
          referrerPolicy="strict-origin-when-cross-origin"
          className={className}
          allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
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
        {resolvedPoster && !videoPlaying && (
          <img
            src={resolvedPoster}
            alt={alt}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        )}
        <video
          ref={attachVideoNode}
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

  const lazyEnabled = !priority && getActiveCompressionSettings().lazyLoadImages !== false;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={className}
      loading={lazyEnabled ? 'lazy' : 'eager'}
      decoding="async"
    />
  );
}
