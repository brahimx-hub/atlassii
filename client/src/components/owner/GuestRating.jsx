import { useState } from 'react';
import { AlertTriangle, Star } from 'lucide-react';
import { api } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { useFormat } from './shared';

const GUEST_PROBLEMS = ['DIRTY', 'NOISE', 'DAMAGE', 'RULES', 'EXTRA_GUESTS', 'RUDE', 'LATE_CHECKOUT'];

/** What every owner who hosted this guest thought: stars, and the problems they met */
export function GuestScore({ score }) {
  const { t } = useLanguage();
  const { number } = useFormat();
  if (!score) return <span className="text-[11px] text-stone-500">{t('guestRate.newGuest')}</span>;
  const bad = score.average < 3 || score.low > 0;
  const problems = Object.entries(score.problems || {}).sort((a, b) => b[1] - a[1]);
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] ${bad ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
      {bad ? <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> : <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />}
      <strong>{t('guestRate.score', number(score.average, 1), score.count)}</strong>
      {problems.map(([p, n]) => <span key={p} className="px-1.5 rounded-full bg-white/80">{t(`guestRate.problems.${p}`)}{n > 1 ? ` ×${n}` : ''}</span>)}
    </span>
  );
}

/** The owner's review of a guest, after the stay has started */
export function GuestRating({ booking, onSaved }) {
  const { t } = useLanguage();
  const saved = booking.guestReview;
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(saved?.rating || 0);
  const [problems, setProblems] = useState(saved?.problems || []);
  const [comment, setComment] = useState(saved?.comment || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca' }).format(new Date());
  if (booking.status !== 'CONFIRMED' || String(booking.checkIn).slice(0, 10) > today) return null;

  const save = async (e) => {
    e.preventDefault();
    if (!rating) return setError(t('guestRate.pickStars'));
    setBusy(true);
    setError('');
    try {
      await api(`/bookings/${booking.id}/guest-review`, { method: 'POST', body: JSON.stringify({ rating, problems, comment }) });
      setOpen(false);
      onSaved?.();
    } catch {
      setError(t('ownerBookings.failed'));
    }
    return setBusy(false);
  };

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-[#e3ebea] text-xs">
        {saved && <span className="inline-flex items-center gap-1 text-stone-700">{t('guestRate.yours')} <Stars value={saved.rating} /></span>}
        <button type="button" onClick={() => setOpen(true)} className={saved ? 'dx-btn-soft' : 'dx-btn-call'}>
          <Star className="w-3.5 h-3.5" aria-hidden="true" />{saved ? t('guestRate.edit') : t('guestRate.rate')}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="mt-3 pt-3 border-t border-[#e3ebea] flex flex-col gap-3">
      <fieldset>
        <legend className="text-xs font-semibold text-stone-800 mb-1.5">{t('guestRate.question', booking.guest?.name?.split(' ')[0] || '')}</legend>
        <div className="flex gap-1" role="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t('guestRate.stars', n)} onClick={() => setRating(n)}
              className="w-11 h-11 grid place-items-center rounded-full hover:bg-amber-50 cursor-pointer">
              <Star className={`w-7 h-7 ${n <= rating ? 'fill-[#f2b544] text-[#e0a030]' : 'text-stone-300'}`} aria-hidden="true" />
            </button>
          ))}
        </div>
        {rating > 0 && <p className="text-xs text-stone-600 mt-1">{t(`guestRate.level.${rating}`)}</p>}
      </fieldset>
      <fieldset>
        <legend className="text-xs font-semibold text-stone-800 mb-1.5">{t('guestRate.problemsTitle')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {GUEST_PROBLEMS.map((p) => {
            const on = problems.includes(p);
            return (
              <button key={p} type="button" aria-pressed={on} onClick={() => setProblems(on ? problems.filter((x) => x !== p) : [...problems, p])}
                className={`px-3 min-h-9 rounded-full border text-xs font-semibold cursor-pointer ${on ? 'bg-rose-700 border-rose-700 text-white' : 'bg-white border-[#cfdcdb] text-stone-700'}`}>
                {t(`guestRate.problems.${p}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="text-xs font-semibold text-stone-800">
        {t('guestRate.comment')}
        <textarea rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('guestRate.commentHint')}
          className="mt-1 w-full bg-[#f6faf9] border border-[#d9e3e2] rounded-xl p-2.5 text-xs font-normal" />
      </label>
      <p className="text-[11px] text-stone-500">{t('guestRate.privacy')}</p>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="dx-btn">{t('guestRate.save')}</button>
        <button type="button" onClick={() => setOpen(false)} className="dx-btn-soft">{t('guestRate.cancel')}</button>
      </div>
    </form>
  );
}

const Stars = ({ value }) => (
  <span className="inline-flex" aria-label={`${value}/5`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-3.5 h-3.5 ${n <= value ? 'fill-[#f2b544] text-[#e0a030]' : 'text-stone-300'}`} aria-hidden="true" />)}
  </span>
);
