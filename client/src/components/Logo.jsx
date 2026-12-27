import { useLanguage } from '../lib/i18n';

/** Dome, doorway and spring. `light` is for dark or photo backgrounds, `mark` leaves the name out. */
export function Logo({ light = false, mark = false, className = '' }) {
  const { t } = useLanguage();
  return (
    <span className={`inline-flex items-center gap-2.5 ${light ? 'text-white' : 'text-brand'} ${className}`}>
      <svg viewBox="0 0 64 64" className="w-7 h-7 shrink-0" aria-hidden="true">
        <path d="M4 60V32a28 28 0 0 1 56 0v28H46V34a14 14 0 0 0-28 0v26H4Z" fill="currentColor" />
        <circle cx="32" cy="43" r="7" className={light ? 'fill-saffron' : 'fill-dome'} />
      </svg>
      {!mark && <span className="[font-family:Alexandria,system-ui,sans-serif] font-semibold text-2xl leading-none tracking-tight">{t('brandName')}</span>}
    </span>
  );
}

export default Logo;
