import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BedDouble, Users, X } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';
import { cleanPricingRule } from '../lib/stayPrice';
import { BookingBox } from './BookingBox';

const photosOf = (list) => (list || []).map((i) => i.url).filter(isImageMedia);

/** The photos side by side, moved with the finger or the round buttons */
function Photos({ photos }) {
  const { t, isRtl } = useLanguage();
  const strip = useRef(null);
  const [at, setAt] = useState(0);
  const go = (n) => strip.current?.children[n]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  const Prev = isRtl ? ArrowRight : ArrowLeft;
  const Next = isRtl ? ArrowLeft : ArrowRight;
  const round = 'absolute bottom-3 w-10 h-10 rounded-full bg-[#fdfbf7]/95 text-brand shadow-md hidden md:grid place-items-center disabled:opacity-40 cursor-pointer';
  if (!photos.length) return <div className="h-full bg-mist grid place-items-center"><BedDouble className="w-10 h-10 text-brand/30" aria-hidden="true" /></div>;
  return (
    <div className="relative h-full">
      <div ref={strip} onScroll={(e) => setAt(Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth))}
        className="h-full flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none]">
        {photos.map((url, i) => <img key={url} src={resolveMediaUrl(url)} alt="" loading={i ? 'lazy' : 'eager'} className="w-full h-full shrink-0 snap-start object-cover" />)}
      </div>
      {photos.length > 1 && (
        <>
          <span dir="ltr" className="absolute bottom-3 start-3 md:start-1/2 md:-translate-x-1/2 md:rtl:translate-x-1/2 md:bottom-5 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs tabular-nums">{at + 1} / {photos.length}</span>
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label={t('stayPage.previous')} className={`${round} start-3`}><Prev className="w-4 h-4" aria-hidden="true" /></button>
          <button type="button" onClick={() => go(at + 1)} disabled={at === photos.length - 1} aria-label={t('stayPage.next')} className={`${round} end-3`}><Next className="w-4 h-4" aria-hidden="true" /></button>
        </>
      )}
    </div>
  );
}

/**
 * The booking window: the apartment on one side, the form on the other.
 * It slides up from the bottom on a phone. `covered` is true while the sign-in window is over it.
 */
export function BookingWindow({ property, unit = null, currentUser, covered = false, onOpenAuth, onClose, onDetails, onTrips }) {
  const { t, formatPrice, localizeListing } = useLanguage();
  const box = useRef(null);
  const own = photosOf(unit?.images);
  const photos = own.length ? own : photosOf(property.images);
  const rule = cleanPricingRule(unit?.pricingRule);
  const localized = localizeListing(property);
  const price = unit ? unit.basePrice : property.price;

  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; before?.focus?.({ preventScroll: true }); };
  }, []);

  useEffect(() => {
    if (covered) return undefined;
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      // Tab stays inside the window
      const stops = [...box.current.querySelectorAll('a[href], button:not(:disabled), input, select, textarea')].filter((el) => el.offsetParent);
      const edge = e.shiftKey ? stops[0] : stops.at(-1);
      if (document.activeElement === edge || !box.current.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? stops.at(-1) : stops[0])?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [covered, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-stone-950/65 flex items-end md:items-center justify-center md:p-6"
    >
      <motion.div
        ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="booking-window-title"
        initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative will-change-transform w-full md:max-w-[920px] h-[93dvh] md:h-[min(720px,90dvh)] bg-canvas rounded-t-[30px] md:rounded-[34px] overflow-hidden shadow-2xl outline-none"
      >
        <button type="button" onClick={onClose} aria-label={t('stayPage.close')} className="absolute top-3 end-3 z-20 w-11 h-11 rounded-full bg-[#fdfbf7] text-brand shadow-md grid place-items-center hover:text-dome transition-colors cursor-pointer">
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        <div className="h-full overflow-y-auto overscroll-contain md:overflow-hidden md:grid md:grid-cols-[1fr_1.05fr]">
          <div className="md:min-h-0 md:flex md:flex-col">
            <div className="h-[22dvh] min-h-36 md:h-auto md:flex-1 md:min-h-0"><Photos photos={photos} /></div>
            <div className="px-5 sm:px-7 pt-4 md:py-5">
              <h2 id="booking-window-title" className="font-display font-semibold text-2xl text-brand leading-tight text-balance"><bdi>{unit?.name || localized.title}</bdi></h2>
              {unit && (
                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  {unit.bedrooms > 0 && <span className="inline-flex items-center gap-1.5"><BedDouble className="w-4 h-4" aria-hidden="true" />{t('stay.roomBedrooms', unit.bedrooms)}</span>}
                  <span className="inline-flex items-center gap-1.5"><Users className="w-4 h-4" aria-hidden="true" />{t('stay.roomGuests', unit.maxGuests)}</span>
                </p>
              )}
              <p className="mt-2 text-lg font-bold text-ink tabular-nums">{price > 0 ? formatPrice(price, 'STAY') : t('stay.priceOnRequest')}</p>
              {rule?.longStayNights && <p className="text-sm text-emerald-800">{t('stay.longStay', formatPrice(rule.longStayPrice), rule.longStayNights)}</p>}
              {onDetails && <button type="button" onClick={onDetails} className="mt-1.5 py-1 text-sm font-semibold text-brand underline underline-offset-4 hover:text-dome cursor-pointer">{t('look.bookDetails')}</button>}
            </div>
          </div>
          <div className="md:min-h-0 md:overflow-y-auto md:border-s border-line">
            <BookingBox property={property} unit={unit} currentUser={currentUser} onOpenAuth={onOpenAuth} windowed onDone={onClose} onTrips={onTrips} />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default BookingWindow;
