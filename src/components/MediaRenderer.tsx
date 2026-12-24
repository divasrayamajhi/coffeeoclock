import { useEffect, useState } from 'react';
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
  autoPlay = false,
  muted = false,
  loop = false,
  backgroundVideo = false,
  fallbackTitle,
}: MediaRendererProps) {
  const resolvedSrc = useResolvedMediaUrl(src);
  const resolvedPoster = useResolvedMediaUrl(posterUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc, src]);

  if (mediaType === 'video') {
    const embedUrl = getVideoEmbedUrl(resolvedSrc, autoPlay, muted, backgroundVideo);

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
          src={resolvedSrc}
          poster={resolvedPoster || undefined}
          controls={controls && !backgroundVideo}
          autoPlay={autoPlay || backgroundVideo}
          muted={muted || backgroundVideo}
          loop={loop || backgroundVideo}
          playsInline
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
