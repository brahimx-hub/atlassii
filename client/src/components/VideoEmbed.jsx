import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { parseSocialLink } from '../../../shared/socialLink';
import { PROVIDER_LABELS } from '../lib/mediaUrl';
import { useLanguage } from '../lib/i18n';
import { ListingCover } from './ListingCover';

/** Plays a social media post inside the page. onBlocked runs when TikTok refuses to play it here. */
export function VideoEmbed({ value, onBlocked }) {
  const { t } = useLanguage();
  const frame = useRef(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!onBlocked) return undefined;
    const listen = (e) => {
      if (e.origin === 'https://www.tiktok.com' && e.source === frame.current?.contentWindow && e.data?.type === 'onError') onBlocked();
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onBlocked]);

  const link = parseSocialLink(value);
  if (!link) return null;
  const label = t('modal.watchOn', PROVIDER_LABELS[link.provider]);

  if (!link.embedUrl) {
    return (
      <a href={link.url} target="_blank" rel="noopener noreferrer" className="w-full h-full bg-brand text-white flex flex-col items-center justify-center gap-4">
        <span className="w-16 h-16 rounded-full bg-white text-brand flex items-center justify-center">
          <Play className="w-7 h-7 fill-current" aria-hidden="true" />
        </span>
        <span className="font-semibold">{label}</span>
      </a>
    );
  }

  return (
    <div className="relative w-full h-full bg-brand flex flex-col items-center">
      <iframe
        ref={frame}
        key={link.embedUrl}
        src={link.embedUrl}
        title={label}
        onLoad={() => setLoading(false)}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
        className={`flex-1 min-h-0 w-full border-0 ${link.vertical ? 'max-w-[400px]' : ''}`}
      />
      {loading && (
        <div role="status" className="absolute inset-0 bg-brand text-white flex flex-col items-center justify-center gap-6 pointer-events-none">
          <ListingCover className="h-32 motion-safe:animate-pulse" />
          <span className="text-base font-medium">{t('modal.videoLoading')}</span>
        </div>
      )}
    </div>
  );
}

export default VideoEmbed;
