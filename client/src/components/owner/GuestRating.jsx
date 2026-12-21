import { useEffect, useState } from 'react';
import { AlertTriangle, Star, UserRound, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { useFormat } from './shared';

const GUEST_PROBLEMS = ['DIRTY', 'NOISE', 'DAMAGE', 'RULES', 'EXTRA_GUESTS', 'RUDE', 'LATE_CHECKOUT'];

/** What every owner who hosted this guest thought. Tapping it opens the guest's profile with every review. */
export function GuestScore({ score, guestId }) {
  const { t } = useLanguage();
  const { number } = useFormat();
  const [open, setOpen] = useState(false);
  const bad = score && (score.average < 3 || score.low > 0);
  const problems = Object.entries(score?.problems || {}).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <span className="flex flex-wrap items-center gap-2">
        {score ? (
          <span className={`inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] ${bad ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
            {bad ? <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> : <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />}
            <strong>{t('guestRate.score', number(score.average, 1), score.count)}</strong>
            {problems.map(([p, n]) => <span key={p} className="px-1.5 rounded-full bg-white/80">{t(`guestRate.problems.${p}`)}{n > 1 ? ` ×${n}` : ''}</span>)}
          </span>
        ) : <span className="text-[11px] text-stone-500">{t('guestRate.newGuest')}</span>}
        {guestId && (
          <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 min-h-8 px-2 text-[11px] font-bold text-[#0d3d45] underline underline-offset-2 cursor-pointer">
            <UserRound className="w-3.5 h-3.5" aria-hidden="true" />{t('guestRate.profile')}
          </button>
        )}
      </span>
      {open && <GuestProfile guestId={guestId} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The guest as owners know them: since when, how many stays, and what every owner wrote */
function GuestProfile({ guestId, onClose }) {
  const { t, lang } = useLanguage();
  const { locale, number } = useFormat();
  const [state, setState] = useState({ data: null, error: false });

  useEffect(() => {
    let live = true;
    api(`/me/owner/guests/${guestId}`).then((res) => live && setState({ data: res.data, error: false })).catch(() => live && setState({ data: null, error: true }));
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => { live = false; window.removeEventListener('keydown', esc); };
  }, [guestId, onClose]);

  const g = state.data;
  const monthYear = (iso) => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(iso));
  const bad = g?.score && (g.score.average < 3 || g.score.low > 0);

  return (
    <div className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="guest-profile" onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="guest-profile" className="text-sm font-semibold text-stone-500">{t('guestRate.profileTitle')}</h2>
          <button type="button" onClick={onClose} aria-label={t('guestRate.close')} className="w-10 h-10 grid place-items-center rounded-full hover:bg-stone-100 cursor-pointer"><X className="w-5 h-5" aria-hidden="true" /></button>
        </div>
        {state.error && <p role="alert" className="text-sm text-rose-700">{t('guestRate.loadError')}</p>}
        {!g && !state.error && <div className="h-40 grid place-items-center"><span className="w-6 h-6 rounded-full border-2 border-[#0d3d45] border-t-transparent animate-spin" /></div>}
        {g && (
          <>
            <div className="flex items-center gap-4">
              <span className={`w-16 h-16 rounded-full grid place-items-center text-2xl font-bold text-white shrink-0 ${bad ? 'bg-[#c2412a]' : 'bg-[#0d3d45]'}`}>{g.name?.[0]?.toUpperCase() || '?'}</span>
              <div className="min-w-0">
                <p className="text-xl font-bold text-[#10211f] truncate">{g.name}</p>
                <p className="text-xs text-stone-600">{t('guestRate.memberSince', monthYear(g.memberSince))}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Fact big={g.score ? `★ ${number(g.score.average, 1)}` : '—'} small={t('guestRate.factReviews', g.score?.count || 0)} tone={g.score ? (bad ? 'bad' : 'ok') : undefined} />
              <Fact big={number(g.stays)} small={t('guestRate.factStays')} />
              <Fact big={number(g.score?.low || 0)} small={t('guestRate.factBad')} tone={g.score?.low ? 'bad' : undefined} />
            </div>
            <h3 className="text-base font-bold text-[#10211f] mt-1">{t('guestRate.reviewsTitle')}</h3>
            {g.reviews.length === 0 && <p className="text-sm text-stone-600">{t('guestRate.noReviews')}</p>}
            <ul className="flex flex-col gap-3">
              {g.reviews.map((r) => (
                <li key={r.id} className={`rounded-2xl border p-4 flex flex-col gap-2 ${r.rating <= 2 ? 'border-rose-200 bg-rose-50/40' : 'border-[#e3ebea]'}`}>
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-[#eef5f4] grid place-items-center text-sm font-bold text-[#0d3d45] shrink-0">{(r.mine ? t('guestRate.mine') : r.by)?.[0]?.toUpperCase() || '?'}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#10211f]">{r.mine ? t('guestRate.mine') : r.by}</p>
                      <p className="text-[11px] text-stone-500 leading-snug">{r.place?.i18n?.[lang]?.title || r.place?.title || ''} · {monthYear(r.createdAt)}</p>
                    </div>
                    <Stars value={r.rating} />
                  </div>
                  {r.problems.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {r.problems.map((p) => <span key={p} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px]"><AlertTriangle className="w-3 h-3" aria-hidden="true" />{t(`guestRate.problems.${p}`)}</span>)}
                    </div>
                  )}
                  {r.comment && <p dir="auto" className="text-sm text-stone-800 leading-relaxed whitespace-pre-line">{r.comment}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

const Fact = ({ big, small, tone }) => (
  <div className={`rounded-2xl p-3 ${tone === 'bad' ? 'bg-rose-50 text-rose-900' : tone === 'ok' ? 'bg-emerald-50 text-emerald-900' : 'bg-[#f3f7f6] text-[#10211f]'}`}>
    <p className="text-lg font-bold">{big}</p>
    <p className="text-[11px] opacity-80">{small}</p>
  </div>
);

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
