import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { parseSocialLink } from '../../../shared/socialLink';
import { PROVIDER_LABELS } from '../lib/mediaUrl';
import { useLanguage } from '../lib/i18n';
import { ListingCover } from './ListingCover';

// Instagram's player says hello once per page; its sign-in page and refusals stay silent
const HELLO_WAIT = 3000;
const LOAD_WAIT = 15000;

/** Plays a social media post inside the page. onBlocked runs when TikTok refuses to play it here;
 * when Instagram refuses, the cover and a button to the post take its place. */
export function VideoEmbed({ value, cover, onBlocked }) {
  const { t } = useLanguage();
  const frame = useRef(null);
  const [loading, setLoading] = useState(true);
  const [refused, setRefused] = useState(false);
  const greeted = useRef(false);
  const timer = useRef(0);
  const link = parseSocialLink(value);
  const isInstagram = link?.provider === 'instagram';

  useEffect(() => {
    if (!isInstagram) return undefined;
    const listen = (e) => {
      if (e.origin !== 'https://www.instagram.com' || e.source !== frame.current?.contentWindow) return;
      if (!String(e.data).includes('"LOADING"')) return;
      greeted.current = true;
      clearTimeout(timer.current);
      setRefused(false);
    };
    window.addEventListener('message', listen);
    timer.current = setTimeout(() => setRefused(true), LOAD_WAIT);
    return () => {
      window.removeEventListener('message', listen);
      clearTimeout(timer.current);
    };
  }, [isInstagram, value]);

  const handleLoad = () => {
    setLoading(false);
    if (!isInstagram) return;
    clearTimeout(timer.current);
    // Each page that opens in the frame must say hello again
    if (!greeted.current) timer.current = setTimeout(() => setRefused(true), HELLO_WAIT);
    greeted.current = false;
  };

  useEffect(() => {
    if (!onBlocked) return undefined;
    const listen = (e) => {
      if (e.origin === 'https://www.tiktok.com' && e.source === frame.current?.contentWindow && e.data?.type === 'onError') onBlocked();
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onBlocked]);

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
        onLoad={handleLoad}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
        className={`flex-1 min-h-0 w-full border-0 ${link.vertical ? 'max-w-[400px]' : ''}`}
      />
      {refused && (
        <div className="absolute inset-0 bg-brand flex flex-col items-center justify-center gap-6 p-6">
          <ListingCover cover={cover} className="min-h-0 h-40 sm:h-64 max-w-full rounded-2xl !object-contain" />
          <a href={link.url} target="_blank" rel="noopener noreferrer" className="shrink-0 min-h-12 px-6 rounded-full bg-white text-brand font-semibold inline-flex items-center gap-2">
            <ExternalLink className="w-5 h-5" aria-hidden="true" />
            {t('modal.watchOnInstagram')}
          </a>
        </div>
      )}
      {loading && !refused && (
        <div role="status" className="absolute inset-0 bg-brand text-white flex flex-col items-center justify-center gap-6 pointer-events-none">
          <ListingCover className="h-32 motion-safe:animate-pulse" />
          <span className="text-base font-medium">{t('modal.videoLoading')}</span>
        </div>
      )}
    </div>
  );
}

export default VideoEmbed;
