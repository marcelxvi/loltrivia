import { useEffect, useMemo, useRef, useState } from 'react';
import { getSplashFallbackUrls, getSplashUrl } from '../lib/ddragon';

interface SplashImageProps {
  champId: string;
  skinNum?: number;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
}

export function SplashImage({
  champId,
  skinNum = 0,
  alt,
  className = '',
  loading = 'eager',
  fetchPriority = 'auto',
}: SplashImageProps) {
  const candidates = useMemo(
    () => [getSplashUrl(champId, skinNum), ...getSplashFallbackUrls(champId, skinNum)],
    [champId, skinNum]
  );

  const imgRef = useRef<HTMLImageElement | null>(null);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setIndex(0);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [champId, skinNum]);

  const currentSrc = candidates[Math.min(index, candidates.length - 1)];

  return (
    <img
      ref={imgRef}
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (index < candidates.length - 1) {
          setIndex((prev) => prev + 1);
        }
      }}
      className={`transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
