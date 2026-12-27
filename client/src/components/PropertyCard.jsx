import { BedDouble, Bath, Maximize2, Heart, Camera, FileCheck, Play, Star, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLanguage } from '../lib/i18n';
import { listingCover, listingHasVideo, listingVideoSrc, tallCover } from '../lib/listingPhoto';
import { ListingCover } from './ListingCover';
import { CardVideo } from './ListingVideo';

export function PropertyCard({ property, onOpen, isSaved, onToggleSave }) {
  const { t, localizeListing } = useLanguage();
  const localized = localizeListing(property);
  const cover = listingCover(property);
  const videoSrc = listingVideoSrc(property);
  const tall = videoSrc ? '' : tallCover(cover?.src);
  const imageCount = property.images?.length || 1;

  const specs = [
    [BedDouble, property.bedrooms, (n) => t('card.bedCount', n)],
    [Bath, property.bathrooms, (n) => t('card.bathCount', n)],
    [Maximize2, property.surface, (n) => `${n} ${t('card.surfaceUnit')}`],
    [Users, property.purpose === 'STAY' ? property.maxGuests : null, (n) => t('stay.maxGuests', n)],
  ].filter(([, value]) => value !== null && value !== undefined);

  return (
    <motion.article
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="group relative soft rounded-[30px] p-2"
    >
      <div className={`relative rounded-[23px] overflow-hidden bg-mist ${tall ? 'aspect-[4/5] sm:aspect-[3/2]' : 'aspect-[3/2]'}`}>
        {videoSrc
          ? <CardVideo src={videoSrc} poster={cover?.kind === 'photo' ? cover.src : undefined} className="w-full h-full" />
          : <ListingCover cover={cover} tall={tall} className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.03]" />}
        <div className="absolute top-3 start-3 flex flex-wrap gap-1.5 pe-16">
          <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-white text-ink">
            {property.purpose === 'RENT' ? t('card.forRent') : property.purpose === 'STAY' ? t('card.forStay') : t('card.forSale')}
          </span>
          {property.titleStatus === 'titled' && (
            <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-white text-oasis inline-flex items-center gap-1.5">
              <FileCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {t('createListing.titled')}
            </span>
          )}
          {property.isFeatured && (
            <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-saffron text-ink">{t('card.featured')}</span>
          )}
        </div>
        {listingHasVideo(property) && (
          <span className="absolute bottom-3 start-3 px-3 py-1.5 rounded-full bg-white text-ink text-xs font-medium inline-flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5 fill-dome text-dome" aria-hidden="true" />
            {t('card.video')}
          </span>
        )}
        {imageCount > 1 && (
          <span className="absolute bottom-3 end-3 px-2.5 py-1 rounded-full bg-ink/75 text-white text-xs inline-flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            {imageCount}
          </span>
        )}
      </div>

      <div className="px-2.5 pt-4 pb-2">
        <div className="flex items-start justify-between gap-3">
          <p className="font-display font-semibold text-xl text-ink tabular-nums">{localized.displayPrice}</p>
          {property.reviewAvg != null ? (
            <span className="mt-1 inline-flex items-center gap-1 text-sm text-ink shrink-0" aria-label={`${property.reviewAvg} / 5 · ${t('stay.reviewsCount', property.reviewCount)}`}>
              <Star className="w-3.5 h-3.5 fill-ink" aria-hidden="true" />
              <span dir="ltr">{Number(property.reviewAvg).toFixed(2)}</span><span className="text-muted">({property.reviewCount})</span>
            </span>
          ) : property.unitCount > 0 && (
            <span className="mt-1 text-sm text-muted shrink-0">{t('stay.roomsCount', property.unitCount)}</span>
          )}
        </div>
        <h3 className="mt-1 text-base font-medium text-ink line-clamp-1">
          {/* The button covers the whole card, so it opens by click or keyboard */}
          <button
            type="button"
            onClick={() => onOpen(property)}
            className="text-start cursor-pointer after:absolute after:inset-0 after:rounded-3xl"
          >
            {localized.title}
          </button>
        </h3>
        <p className="mt-0.5 text-sm text-muted line-clamp-1">
          {[property.neighborhood, localized.displayCity].filter(Boolean).join(listSeparator(localized.displayCity))}
        </p>
        {specs.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink">
            {specs.map((spec, i) => {
              const [Icon, value, format] = spec;
              return (
              <li key={i} className="inline-flex items-center gap-1.5">
                <Icon className="w-4 h-4 text-muted" aria-hidden="true" />
                {format(value)}
              </li>
              );
            })}
          </ul>
        )}
      </div>

      <button
        type="button"
        onClick={() => onToggleSave(property.id)}
        aria-pressed={isSaved}
        aria-label={`${isSaved ? t('home.unsave') : t('home.save')} : ${localized.title}`}
        className="absolute top-5 end-5 z-10 w-11 h-11 rounded-full bg-white flex items-center justify-center text-ink hover:text-dome transition-colors cursor-pointer"
      >
        <Heart className={`w-5 h-5 ${isSaved ? 'fill-dome text-dome' : ''}`} aria-hidden="true" />
      </button>
    </motion.article>
  );
}

function listSeparator(text) {
  return /[؀-ۿ]/.test(text) ? '، ' : ', ';
}

export default PropertyCard;
