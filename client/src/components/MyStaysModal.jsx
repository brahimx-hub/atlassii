import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, X } from 'lucide-react';
import { reviewsApi } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import { listingCover } from '../lib/listingPhoto';
import { Loading, LoadError, STATUS_STYLE, useFormat } from './owner/shared';
import { Stars } from './owner/OwnerReviews';

/** Stars, a comment and, if something went wrong, a private problem report */
function ReviewForm({ booking, onDone }) {
  const { t } = useLanguage();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [hasIssue, setHasIssue] = useState(false);
  const [issueText, setIssueText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const field = 'w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2.5 text-sm text-[#0d3d45] focus:outline-none focus:ring-2 focus:ring-[#c2412a]/40';

  const send = async (e) => {
    e.preventDefault();
    if (!rating) return setError(t('myStays.errors.BAD_RATING'));
    if (hasIssue && !issueText.trim()) return setError(t('myStays.errors.ISSUE_TEXT_REQUIRED'));
    setSending(true);
    setError('');
    try {
      await reviewsApi.create(booking.id, { rating, comment, hasIssue, issueText });
      onDone({ rating, comment });
    } catch (err) {
      const key = `myStays.errors.${err.code}`;
      setError(err.code && t(key) !== key ? t(key) : err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className="mt-3 pt-3 border-t border-[#d9e3e2] flex flex-col gap-3">
      <strong className="text-sm text-[#0d3d45]">{t('myStays.rateTitle')}</strong>
      <div className="flex gap-1" role="radiogroup" aria-label={t('myStays.rateTitle')}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={t('myStays.rateStars', n)} onClick={() => setRating(n)} className="p-0.5 cursor-pointer">
            <Star className={`w-7 h-7 ${n <= rating ? 'fill-[#c2412a] text-[#c2412a]' : 'text-stone-300'}`} />
          </button>
        ))}
      </div>
      <textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('myStays.rateComment')} aria-label={t('myStays.rateComment')} className={field} />
      <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
        <input type="checkbox" checked={hasIssue} onChange={(e) => setHasIssue(e.target.checked)} className="w-4 h-4 accent-[#c2412a]" />
        {t('myStays.hasIssue')}
      </label>
      {hasIssue && <textarea rows={2} maxLength={1000} value={issueText} onChange={(e) => setIssueText(e.target.value)} placeholder={t('myStays.issuePlaceholder')} aria-label={t('myStays.issuePlaceholder')} className={field} />}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <button type="submit" disabled={sending} className="self-start py-2.5 px-4 rounded-xl bg-[#c2412a] hover:bg-[#a33421] disabled:opacity-60 text-white text-sm font-bold cursor-pointer">
        {sending ? t('stay.sending') : t('myStays.rateSend')}
      </button>
    </form>
  );
}

/** The guest's own stays. A confirmed stay that is over can be reviewed once. */
export function MyStaysModal({ onClose }) {
  const { t, isRtl, localizeListing } = useLanguage();
  const { day, money } = useFormat();
  const [stays, setStays] = useState(null);
  const [error, setError] = useState(false);
  const [thanks, setThanks] = useState(null);

  const load = useCallback(async () => {
    setError(false);
    try {
      setStays((await reviewsApi.myStays()).data || []);
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const reviewed = (id, review) => {
    setStays((list) => list.map((b) => (b.id === id ? { ...b, canReview: false, review } : b)));
    setThanks(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs overflow-y-auto" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 15 }} transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-[#f4f7f6] rounded-3xl shadow-2xl border border-[#d9e3e2] p-5 sm:p-7 my-auto"
        role="dialog" aria-modal="true" aria-label={t('myStays.title')}
      >
        <button onClick={onClose} className={`absolute top-4 ${isRtl ? 'left-4' : 'right-4'} p-2 rounded-full text-stone-500 hover:text-stone-800 hover:bg-stone-200 cursor-pointer`} aria-label={t('ownerBookings.close')}>
          <X className="w-5 h-5" />
        </button>
        <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0d3d45] mb-5 pe-10">{t('myStays.title')}</h2>

        {error && <LoadError onRetry={load} />}
        {!error && !stays && <Loading />}
        {stays && stays.length === 0 && <p className="bg-white border border-[#d9e3e2] rounded-2xl p-10 text-center text-sm text-stone-500">{t('myStays.empty')}</p>}

        <ul className="space-y-4">
          {(stays || []).map((b) => {
            const listing = b.listing ? localizeListing(b.listing) : null;
            const cover = b.listing ? listingCover(b.listing) : null;
            return (
              <li key={b.id} className="bg-white border border-[#d9e3e2] rounded-2xl p-4">
                <div className="flex gap-3 items-start">
                  {cover?.kind === 'photo' && <img src={cover.src} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <strong className="text-sm text-[#0d3d45]">{listing?.title}{b.unit ? ` · ${b.unit.name}` : ''}</strong>
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLE[b.status]}`}>{t(`ownerBookings.status${b.status}`)}</span>
                    </div>
                    <p className="text-xs text-stone-600">{day(b.checkIn, { day: 'numeric', month: 'short', year: 'numeric' })} → {day(b.checkOut, { day: 'numeric', month: 'short', year: 'numeric' })} · {b.guests} {t('ownerBookings.guests')}{b.total > 0 ? ` · ${money(b.total)}` : ''}</p>
                  </div>
                </div>
                {b.review && (
                  <div className="mt-3 pt-3 border-t border-[#d9e3e2] text-sm">
                    <span className="flex items-center gap-2 text-xs font-semibold text-stone-600">{t('myStays.yourRating')} <Stars value={b.review.rating} /></span>
                    {b.review.comment && <p className="mt-1 text-stone-700 whitespace-pre-line" dir="auto">{b.review.comment}</p>}
                    {b.review.ownerReply && (
                      <div className="mt-2 ps-3 border-s-2 border-[#0d3d45]">
                        <strong className="block text-xs text-[#0d3d45]">{t('myStays.ownerReply')}</strong>
                        <p className="text-stone-700 whitespace-pre-line" dir="auto">{b.review.ownerReply}</p>
                      </div>
                    )}
                    {thanks === b.id && <p role="status" className="mt-2 text-sm text-emerald-700">{t('myStays.thanks')}</p>}
                  </div>
                )}
                {b.canReview && <ReviewForm booking={b} onDone={(review) => reviewed(b.id, review)} />}
              </li>
            );
          })}
        </ul>
      </motion.div>
    </div>
  );
}

export default MyStaysModal;
