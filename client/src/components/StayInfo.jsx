import { useEffect, useState } from 'react';
import { BadgeCheck, Check, Clock, ScrollText, Star } from 'lucide-react';
import { reviewsApi } from '../lib/api';
import { Stars } from './owner/OwnerReviews';
import { useLanguage } from '../lib/i18n';
import { amenityIcon } from './StayAmenities';

const H3 = 'text-xs font-bold text-stone-400 tracking-wider mb-3';

/** Writing a review from the stay's page: stars and a few words. A real guest's review is marked verified. */
function ReviewWriter({ listingId, currentUser, onOpenAuth, onDone }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  if (sent) return <p role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">{sent.verified ? t('stay.reviewThanksVerified') : t('stay.reviewThanks')}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => (currentUser ? setOpen(true) : onOpenAuth?.())}
        className="self-start px-4 py-2 rounded-full border border-[#0d3d45] text-sm font-bold text-[#0d3d45] hover:bg-[#0d3d45] hover:text-white cursor-pointer">
        {currentUser ? t('stay.writeReview') : t('stay.signInToReview')}
      </button>
    );
  }
  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return setError(t('stay.errors.BAD_RATING'));
    setBusy(true);
    setError('');
    try {
      const res = await reviewsApi.write(listingId, { rating, comment });
      setSent(res.data);
      onDone();
    } catch (err) {
      setError(err.code && t(`stay.errors.${err.code}`) !== `stay.errors.${err.code}` ? t(`stay.errors.${err.code}`) : err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="p-4 rounded-2xl bg-white border border-[#d9e3e2] flex flex-col gap-3">
      <fieldset>
        <legend className="text-sm font-semibold text-[#0d3d45] mb-1.5">{t('stay.yourRating')}</legend>
        <div className="flex gap-1" dir="ltr">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} aria-label={t('stay.rateStars', n)} aria-pressed={rating === n} className="p-1 cursor-pointer">
              <Star className={`w-7 h-7 ${n <= rating ? 'fill-[#c2412a] text-[#c2412a]' : 'text-stone-300'}`} aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>
      <label className="text-sm font-semibold text-[#0d3d45]">
        {t('stay.yourReview')}
        <textarea required minLength={10} maxLength={1000} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} dir="auto"
          className="mt-1 w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2.5 text-sm font-normal text-[#0d3d45] focus:outline-none focus:ring-2 focus:ring-[#c2412a]/40" />
      </label>
      <p className="text-[11px] text-stone-500">{t('stay.reviewRule')}</p>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="px-4 py-2 rounded-full bg-[#c2412a] text-white text-sm font-bold disabled:opacity-60 cursor-pointer">{t('stay.sendReview')}</button>
        <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-full text-sm text-stone-600 cursor-pointer">{t('stay.cancel')}</button>
      </div>
    </form>
  );
}

/** Guest reviews with the owner's answers. The average shows from 3 reviews. */
export function StayReviews({ listingId, currentUser, onOpenAuth, canWrite = false, titleClass = '' }) {
  const { t, lang } = useLanguage();
  const [reviews, setReviews] = useState([]);
  const [meta, setMeta] = useState({ count: 0, average: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    reviewsApi.forListing(listingId).then((res) => { setReviews(res.data || []); setMeta(res.meta || {}); }).catch(() => {});
  }, [listingId, version]);
  const when = (iso) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', { month: 'long', year: 'numeric' }).format(new Date(iso));

  return (
    <div className="flex flex-col gap-3">
      <h3 className={titleClass || `${H3} !mb-0 flex flex-wrap items-center gap-2`}>
        {t('stay.reviewsTitle')}
        {meta.average != null && (
          <span className="inline-flex items-center gap-1 text-[#0d3d45] normal-case tracking-normal">
            <Star className="w-3.5 h-3.5 fill-[#c2412a] text-[#c2412a]" aria-hidden="true" />
            <span dir="ltr">{meta.average.toFixed(2)}</span> · {t('stay.reviewsCount', meta.count)}
          </span>
        )}
      </h3>
      {reviews.length === 0 ? (
        <p className="text-sm text-stone-500">{t('stay.noReviews')}</p>
      ) : (
        <>
          {meta.average == null && <p className="text-xs text-stone-500 mb-3">{t('stay.reviewsCount', meta.count)} · {t('stay.reviewsSoon')}</p>}
          <ul className="grid sm:grid-cols-2 gap-4">
            {reviews.slice(0, 12).map((r) => (
              <li key={r.id} className="p-4 rounded-2xl bg-white border border-[#d9e3e2]">
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="w-9 h-9 rounded-full bg-[#0d3d45] text-white grid place-items-center text-sm font-bold" aria-hidden="true">{r.name.slice(0, 1).toUpperCase()}</span>
                  <div className="flex flex-col">
                    <strong className="text-sm text-[#0d3d45]">{r.name}</strong>
                    <span className="text-[11px] text-stone-500">{when(r.createdAt)}{r.room ? ` · ${r.room}` : ''}</span>
                    {r.verified && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800"><BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />{t('stay.verifiedStay')}</span>}
                  </div>
                </div>
                <Stars value={r.rating} />
                <span className="sr-only">{t('stay.rateStars', r.rating)}</span>
                {r.comment && <p className="mt-2 text-sm text-stone-700 leading-relaxed whitespace-pre-line" dir="auto">{r.comment}</p>}
                {r.ownerReply && (
                  <div className="mt-3 ps-3 border-s-2 border-[#0d3d45]">
                    <strong className="block text-xs text-[#0d3d45]">{t('stay.ownerReply')}</strong>
                    <p className="text-sm text-stone-700 whitespace-pre-line" dir="auto">{r.ownerReply}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {canWrite && <ReviewWriter listingId={listingId} currentUser={currentUser} onOpenAuth={onOpenAuth} onDone={() => setVersion((v) => v + 1)} />}
    </div>
  );
}

/** Equipment, house rules and guest reviews of a stay */
export function StayInfo({ property, withReviews = true }) {
  const { t, translateAmenity } = useLanguage();
  const amenities = property.amenities || [];

  return (
    <>
      {amenities.length > 0 && (
        <div>
          <h3 className={H3}>{t('stay.amenitiesTitle')}</h3>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {amenities.map((key) => {
              const Icon = amenityIcon(key) || Check;
              const label = t(`stay.amenity.${key}`);
              return (
                <li key={key} className="flex items-center gap-2 text-sm text-stone-700">
                  <Icon className="w-5 h-5 text-[#0d3d45] shrink-0" aria-hidden="true" />
                  <span>{label === `stay.amenity.${key}` ? translateAmenity(key) : label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(property.checkInTime || property.checkOutTime || property.houseRules) && (
        <div>
          <h3 className={H3}>{t('stay.rulesTitle')}</h3>
          <div className="flex flex-col gap-2 text-sm text-stone-700">
            {property.checkInTime && <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#0d3d45]" aria-hidden="true" />{t('stay.checkInFrom', property.checkInTime)}</p>}
            {property.checkOutTime && <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#0d3d45]" aria-hidden="true" />{t('stay.checkOutBefore', property.checkOutTime)}</p>}
            {property.houseRules && <p className="flex items-start gap-2 whitespace-pre-line"><ScrollText className="w-4 h-4 mt-0.5 text-[#0d3d45] shrink-0" aria-hidden="true" />{property.houseRules}</p>}
          </div>
        </div>
      )}

      {withReviews && <StayReviews listingId={property.id} />}
    </>
  );
}

export default StayInfo;
