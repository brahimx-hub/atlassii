import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const addDay = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/**
 * A month calendar for picking a stay. Booked nights are greyed out;
 * the guest taps the arrival day, then the departure day.
 */
export function StayCalendar({ booked = [], today, checkIn, checkOut, onChange }) {
  const { t, lang } = useLanguage();
  const start = checkIn || today;
  const [view, setView] = useState({ y: +start.slice(0, 4), m: +start.slice(5, 7) - 1 });
  const isBusy = (day) => booked.some((b) => b.checkIn <= day && day < b.checkOut);
  const nightsFree = (from, to) => { for (let d = from; d < to; d = addDay(d, 1)) if (isBusy(d)) return false; return true; };
  const lastDay = addDay(today, 366);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(view.y, view.m, 1));
    const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
    const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
    return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => ymd(view.y, view.m, i + 1))];
  }, [view]);

  const monthName = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(view.y, view.m, 1)));
  const atStart = view.y * 12 + view.m <= +today.slice(0, 4) * 12 + (+today.slice(5, 7) - 1);
  const atEnd = view.y * 12 + view.m >= +lastDay.slice(0, 4) * 12 + (+lastDay.slice(5, 7) - 1);
  const move = (n) => setView(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (m + n + 12) % 12 }));
  const choosingOut = checkIn && !checkOut;

  const pick = (day) => {
    if (choosingOut && day > checkIn && nightsFree(checkIn, day)) return onChange({ checkIn, checkOut: day });
    if (!isBusy(day)) onChange({ checkIn: day, checkOut: '' });
  };

  const Prev = lang === 'ar' ? ChevronRight : ChevronLeft;
  const Next = lang === 'ar' ? ChevronLeft : ChevronRight;

  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-2">
        <button type="button" onClick={() => move(-1)} disabled={atStart} aria-label={t('stay.calPrev')} className="p-1.5 rounded-full hover:bg-stone-100 disabled:opacity-30 cursor-pointer"><Prev className="w-4 h-4" /></button>
        <strong className="text-sm text-[#0d3d45] capitalize">{monthName}</strong>
        <button type="button" onClick={() => move(1)} disabled={atEnd} aria-label={t('stay.calNext')} className="p-1.5 rounded-full hover:bg-stone-100 disabled:opacity-30 cursor-pointer"><Next className="w-4 h-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-stone-400 mb-1">
        {t('stay.weekdays').map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-xs" role="grid">
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const past = day < today || day > lastDay;
          const busy = isBusy(day);
          // While choosing departure, a booked day still works as the morning you leave
          const canEnd = choosingOut && day > checkIn && nightsFree(checkIn, day);
          const disabled = past || (busy && !canEnd);
          const edge = day === checkIn || day === checkOut;
          const inside = checkIn && checkOut && day > checkIn && day < checkOut;
          return (
            <button
              type="button"
              key={day}
              disabled={disabled}
              onClick={() => pick(day)}
              aria-pressed={edge}
              aria-label={`${day}${busy ? ` — ${t('stay.calBusy')}` : ''}`}
              className={`h-9 w-full font-medium transition-colors ${inside ? '' : 'mx-auto max-w-9 rounded-full'} ${
                edge ? 'bg-[#0d3d45] text-white'
                  : inside ? 'bg-[#ddebeb] text-[#0d3d45]'
                  : busy ? 'text-stone-300 line-through cursor-not-allowed'
                  : past ? 'text-stone-300 cursor-not-allowed'
                  : 'text-[#0d3d45] hover:bg-stone-100 cursor-pointer'
              }`}
            >
              {+day.slice(8)}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between mt-2 text-[11px] text-stone-500">
        <span>{choosingOut ? t('stay.calPickOut') : t('stay.calPickIn')}</span>
        {checkIn && <button type="button" onClick={() => onChange({ checkIn: '', checkOut: '' })} className="underline cursor-pointer">{t('stay.calClear')}</button>}
      </div>
    </div>
  );
}

export default StayCalendar;
