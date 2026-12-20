import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, EyeOff, Star } from 'lucide-react';
import { ownerApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { CARD, FIELD, Loading, LoadError, useFormat } from './shared';

export function Stars({ value, size = 'w-3.5 h-3.5' }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`${size} ${n <= Math.round(value) ? 'fill-[#c2412a] text-[#c2412a]' : 'text-stone-300'}`} />)}
    </span>
  );
}

/** Every review of the owner's places. The owner answers each one once. */
export function OwnerReviews({ scope }) {
  const { t, localizeListing } = useLanguage();
  const { day } = useFormat();
  const [reviews, setReviews] = useState(null);
  const [error, setError] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState({});

  const load = useCallback(async () => {
    setError(false);
    try {
      setReviews((await ownerApi.reviews(scope)).data || []);
    } catch {
      setError(true);
    }
  }, [scope]);
  useEffect(() => { setReviews(null); load(); }, [load]);

  const reply = async (e, r) => {
    e.preventDefault();
    const text = (drafts[r.id] || '').trim();
    if (!text) return;
    setBusy(r.id);
    setFailed((f) => ({ ...f, [r.id]: false }));
    try {
      const { data } = await ownerApi.reply(r.id, text);
      setReviews((list) => list.map((x) => (x.id === r.id ? { ...x, ownerReply: data.ownerReply } : x)));
    } catch {
      setFailed((f) => ({ ...f, [r.id]: true }));
    } finally {
      setBusy(null);
    }
  };

  if (error) return <LoadError onRetry={load} />;
  if (!reviews) return <Loading />;
  if (!reviews.length) return <p className={`${CARD} p-10 text-center text-sm text-stone-500`}>{t('owner.reviewsEmpty')}</p>;

  return (
    <ul className="flex flex-col gap-3">
      {reviews.map((r) => (
        <li key={r.id} className={`${CARD} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Stars value={r.rating} />
            <span className="sr-only">{t('stay.rateStars', r.rating)}</span>
            <strong className="text-sm text-[#0d3d45]">{r.name}</strong>
            <span className="text-xs text-stone-500"><bdi>{localizeListing({ title: r.listingTitle, i18n: r.listingI18n }).title}{r.room ? ` · ${r.room}` : ''}</bdi>{r.checkIn && <> · <bdi>{day(r.checkIn)} → {day(r.checkOut)}</bdi></>}</span>
          </div>
          {r.hidden && <p className="inline-flex items-center gap-1 text-[11px] text-stone-500 mb-1"><EyeOff className="w-3 h-3" aria-hidden="true" />{t('owner.hiddenByTeam')}</p>}
          {r.comment && <p className="text-sm text-stone-700 whitespace-pre-line" dir="auto">{r.comment}</p>}
          {r.hasIssue && (
            <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-950">
              <strong className="flex items-center gap-1.5 mb-0.5"><AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />{t('owner.issue')}</strong>
              <span dir="auto">{r.issueText}</span>
            </div>
          )}
          {r.ownerReply ? (
            <div className="mt-3 ps-3 border-s-2 border-[#0d3d45] text-sm">
              <strong className="block text-xs text-[#0d3d45] mb-0.5">{t('owner.yourReply')}</strong>
              <p className="text-stone-700 whitespace-pre-line" dir="auto">{r.ownerReply}</p>
            </div>
          ) : (
            <form onSubmit={(e) => reply(e, r)} className="mt-3 flex flex-col gap-2">
              <textarea rows={2} maxLength={1000} value={drafts[r.id] || ''} onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                placeholder={t('owner.replyPlaceholder')} aria-label={t('owner.replyPlaceholder')} className={`${FIELD} w-full`} />
              {failed[r.id] && <p role="alert" className="text-xs text-rose-700">{t('owner.replyFailed')}</p>}
              <button type="submit" disabled={busy === r.id || !(drafts[r.id] || '').trim()} className="self-start px-3 py-1.5 rounded-full bg-[#0d3d45] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {t('owner.replySend')}
              </button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
