import { useEffect, useRef, useState } from 'react';
import { VolumeX } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

/** A video of the home on its card: plays silently while the card is on screen, stops when it leaves. */
export function CardVideo({ src, poster, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
    if (calm) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.6 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [src]);

  return (
    <video
      ref={ref}
      src={poster ? src : `${src}#t=0.1`}
      poster={poster}
      muted
      loop
      playsInline
      preload={poster ? 'none' : 'metadata'}
      tabIndex={-1}
      aria-hidden="true"
      className={`object-cover pointer-events-none ${className}`}
    />
  );
}

/** The video on the home's page: starts by itself without sound (browsers require that), one tap turns the sound on. */
export function ListingVideo({ src, poster }) {
  const { t } = useLanguage();
  const ref = useRef(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    ref.current.play().catch(() => {});
  }, [src]);

  const turnSoundOn = () => {
    ref.current.muted = false;
    ref.current.play().catch(() => {});
  };

  return (
    <div className="relative w-full h-full">
      <video
        ref={ref}
        src={src}
        poster={poster}
        autoPlay
        muted={muted}
        loop
        playsInline
        controls
        controlsList="nodownload"
        preload="auto"
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        className="w-full h-full object-contain"
      />
      {muted && (
        <button
          type="button"
          onClick={turnSoundOn}
          className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-full bg-white text-ink text-sm font-medium inline-flex items-center gap-2 cursor-pointer shadow-md"
        >
          <VolumeX className="w-4 h-4" aria-hidden="true" />
          {t('modal.soundOn')}
        </button>
      )}
    </div>
  );
}
