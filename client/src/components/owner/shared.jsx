import { RefreshCw } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export const DAY = 86400000;
export const nightsOf = (b) => Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / DAY);

export const STATUS_STYLE = {
  PENDING: 'bg-amber-50 text-amber-900 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DECLINED: 'bg-rose-50 text-rose-800 border-rose-200',
  CANCELLED: 'bg-stone-100 text-stone-600 border-stone-200'
};

export const CARD = 'bg-white border border-[#d9e3e2] rounded-2xl';
export const FIELD = 'bg-white border border-[#d9e3e2] rounded-xl px-3 py-2 text-sm text-[#0d3d45] focus:outline-none focus:ring-2 focus:ring-[#c2412a]/30';

/** Dates and money in the reader's language */
export function useFormat() {
  const { lang } = useLanguage();
  const locale = lang === 'ar' ? 'ar-MA' : 'fr-FR';
  const day = (iso, opts = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts }).format(new Date(`${String(iso).slice(0, 10)}T00:00:00Z`));
  const monthName = (ym, style = 'long') => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: style, year: style === 'long' ? 'numeric' : undefined }).format(new Date(`${ym}-01T00:00:00Z`));
  const money = (n) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n || 0)} ${lang === 'ar' ? 'درهم' : 'MAD'}`;
  const number = (n, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n || 0);
  return { locale, day, monthName, money, number };
}

export function Loading() {
  const { t } = useLanguage();
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-stone-500 text-sm" role="status">
      <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" aria-hidden="true" />
      {t('ownerBookings.loading')}
    </div>
  );
}

export function LoadError({ onRetry }) {
  const { t } = useLanguage();
  return (
    <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex flex-wrap items-center gap-3">
      {t('owner.loadError')}
      <button type="button" onClick={onRetry} className="px-3 py-1 rounded-full bg-white border border-rose-200 text-xs font-semibold cursor-pointer">{t('owner.retry')}</button>
    </div>
  );
}

export function SectionTitle({ children, aside }) {
  return (
    <div className="flex items-end justify-between gap-3 mb-3">
      <h2 className="text-sm font-bold text-[#0d3d45]">{children}</h2>
      {aside}
    </div>
  );
}
