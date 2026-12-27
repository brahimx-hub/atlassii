import { ArrowLeft, ArrowRight, BedDouble, Heart, Users } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';
import { listingCover } from '../lib/listingPhoto';
import { ListingCover } from './ListingCover';

/** One apartment of the residence, on the home page. It is saved as "18-5": residence 18, apartment 5. */
export function UnitCard({ unit, residence, onOpen, isSaved, onToggleSave }) {
  const { t, formatPrice, isRtl } = useLanguage();
  const own = (unit.images || []).find((i) => isImageMedia(i.url));
  const cover = own ? { kind: 'photo', src: resolveMediaUrl(own.url) } : listingCover(residence);
  const Go = isRtl ? ArrowLeft : ArrowRight;
  return (
    <article className="group relative soft rounded-[26px] sm:rounded-[30px] p-1.5 sm:p-2 flex flex-col">
      <div className="overflow-hidden rounded-[21px] sm:rounded-[23px] aspect-square sm:aspect-[4/3] bg-mist">
        <ListingCover cover={cover} className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
      </div>
      <div className="px-2 sm:px-2.5 pt-3 pb-2 flex-1 flex flex-col">
        <h3 className="font-display font-semibold text-base sm:text-lg leading-snug text-brand line-clamp-2">
          <button type="button" onClick={onOpen} aria-label={t('look.openUnit', unit.name)} className="text-start cursor-pointer after:absolute after:inset-0 after:rounded-[30px]"><bdi>{unit.name}</bdi></button>
        </h3>
        <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
          {unit.bedrooms > 0 && <span className="inline-flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" aria-hidden="true" />{t('stay.roomBedrooms', unit.bedrooms)}</span>}
          <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" aria-hidden="true" />{t('stay.roomGuests', unit.maxGuests)}</span>
        </p>
        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <p className="font-semibold text-sm text-ink tabular-nums">{unit.basePrice > 0 ? formatPrice(unit.basePrice, 'STAY') : t('stay.priceOnRequest')}</p>
          <span className="w-10 h-10 shrink-0 rounded-full bg-mist hidden sm:grid place-items-center text-brand group-hover:bg-dome group-hover:text-white transition-colors" aria-hidden="true"><Go className="w-4 h-4" /></span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onToggleSave(`${residence.id}-${unit.id}`)}
        aria-pressed={isSaved}
        aria-label={`${isSaved ? t('home.unsave') : t('home.save')} : ${unit.name}`}
        className="absolute top-3 end-3 sm:top-4 sm:end-4 z-10 w-11 h-11 rounded-full bg-[#fdfbf7] shadow-md flex items-center justify-center text-brand hover:text-dome transition-colors cursor-pointer"
      >
        <Heart className={`w-5 h-5 ${isSaved ? 'fill-dome text-dome' : ''}`} aria-hidden="true" />
      </button>
    </article>
  );
}

export default UnitCard;
