import { useEffect, useState } from 'react';
import { Check, Clock, ScrollText, Star } from 'lucide-react';
import { reviewsApi } from '../lib/api';
import { Stars } from './owner/OwnerReviews';
import { useLanguage } from '../lib/i18n';
import { amenityIcon } from './StayAmenities';

const H3 = 'text-xs font-bold text-stone-400 tracking-wider mb-3';

/** Guest reviews with the owner's answers. The average shows from 3 reviews. */
function StayReviews({ listingId }) {
  const { t, lang } = useLanguage();
  const [reviews, setReviews] = useState([]);
  const [meta, setMeta] = useState({ count: 0, average: null });
  useEffect(() => {
    reviewsApi.forListing(listingId).then((res) => { setReviews(res.data || []); setMeta(res.meta || {}); }).catch(() => {});
  }, [listingId]);
  const when = (iso) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', { month: 'long', year: 'numeric' }).format(new Date(iso));

  return (
    <div>
      <h3 className={`${H3} flex flex-wrap items-center gap-2`}>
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
    </div>
  );
}

/** Equipment, house rules and guest reviews of a stay */
export function StayInfo({ property }) {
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

      <StayReviews listingId={property.id} />
    </>
  );
}

export default StayInfo;
