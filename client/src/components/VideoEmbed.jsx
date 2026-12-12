import { ExternalLink, Play } from 'lucide-react';
import { parseSocialLink } from '../../../shared/socialLink';
import { PROVIDER_LABELS } from '../lib/mediaUrl';
import { useLanguage } from '../lib/i18n';

/** Plays a social media post inside the page, with a link to the original. */
export function VideoEmbed({ value }) {
  const { t } = useLanguage();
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
    <div className="w-full h-full bg-brand flex flex-col items-center">
      <iframe
        key={link.embedUrl}
        src={link.embedUrl}
        title={label}
        loading="lazy"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
        className={`flex-1 min-h-0 w-full border-0 ${link.vertical ? 'max-w-[400px]' : ''}`}
      />
      <a href={link.url} target="_blank" rel="noopener noreferrer" className="shrink-0 py-3 inline-flex items-center gap-2 text-sm font-medium text-white hover:underline">
        {label}
        <ExternalLink className="w-4 h-4" aria-hidden="true" />
      </a>
    </div>
  );
}

export default VideoEmbed;
