import { useEffect, useMemo, useState } from 'react';
import { getSplashFallbackUrls, getSplashUrl } from '../lib/ddragon';

interface SplashImageProps {
  champId: string;
  skinNum?: number;
  alt: string;
  className?: string;
}

export function SplashImage({
  champId,
  skinNum = 0,
  alt,
  className = '',
}: SplashImageProps) {
  const candidates = useMemo(
    () => [getSplashUrl(champId, skinNum), ...getSplashFallbackUrls(champId, skinNum)],
    [champId, skinNum]
  );

  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setIndex(0);
    setLoaded(false);
  }, [champId, skinNum]);

  const currentSrc = candidates[Math.min(index, candidates.length - 1)];

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="eager"
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (index < candidates.length - 1) {
          setIndex((prev) => prev + 1);
        }
      }}
      className={`transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
