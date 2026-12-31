import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, ChevronLeft, ChevronRight, Images, MapPin, Phone, Star, Users, X } from 'lucide-react';
import { bookingsApi, listingsApi } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';
import { cleanPricingRule } from '../lib/stayPrice';
import { BookingBox } from './BookingBox';
import { HappyNight } from './HappyNight';
import { StayInfo, StayReviews } from './StayInfo';

export const STAY_PATH = '/sejour/';
export const stayIdFromPath = (path = window.location.pathname) => {
  const m = /^\/sejour\/(\d+)/.exec(path);
  return m ? Number(m[1]) : null;
};

// Laâyoune, for a stay whose exact place is not set yet
const CITY = { latitude: 27.1536, longitude: -13.2033 };
const FRESH_DAYS = 30; // a price checked on another site longer ago than this is not shown
const H2 = 'text-lg sm:text-xl font-serif font-bold text-brand mb-4';
const photosOf = (list) => (list || []).map((i) => i.url).filter(isImageMedia);

/** Full-screen photos, one at a time */
function Lightbox({ photos, start, onClose }) {
  const { t, isRtl } = useLanguage();
  const [i, setI] = useState(start);
  const step = useCallback((d) => setI((x) => (x + d + photos.length) % photos.length), [photos.length]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') step(isRtl ? -1 : 1);
      if (e.key === 'ArrowLeft') step(isRtl ? 1 : -1);
    };
    window.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [onClose, step, isRtl]);
  const Prev = isRtl ? ChevronRight : ChevronLeft;
  const Next = isRtl ? ChevronLeft : ChevronRight;
  return (
    <div role="dialog" aria-modal="true" aria-label={t('stayPage.photos')} className="fixed inset-0 z-[100] bg-black/95 flex flex-col">
      <div className="flex items-center justify-between p-3 text-white text-sm">
        <span dir="ltr">{i + 1} / {photos.length}</span>
        <button type="button" onClick={onClose} aria-label={t('stayPage.close')} className="p-2 rounded-full hover:bg-white/10 cursor-pointer"><X className="w-6 h-6" /></button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center px-2 relative">
        <img src={resolveMediaUrl(photos[i])} alt="" className="max-w-full max-h-full object-contain" />
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label={t('stayPage.previous')} className="absolute start-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/15 text-white cursor-pointer"><Prev className="w-6 h-6" /></button>
            <button type="button" onClick={() => step(1)} aria-label={t('stayPage.next')} className="absolute end-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/15 text-white cursor-pointer"><Next className="w-6 h-6" /></button>
          </>
        )}
      </div>
    </div>
  );
}

/** One apartment of the residence: its photos, size, price and long-stay price */
function UnitCard({ unit, fallback, onPhotos, onChoose, highlight }) {
  const { t, formatPrice } = useLanguage();
  const own = photosOf(unit.images);
  const photos = own.length ? own : fallback;
  const rule = cleanPricingRule(unit.pricingRule);
  return (
    <article id={`appart-${unit.id}`} className={`soft rounded-[28px] p-2 flex flex-col scroll-mt-28 ${highlight ? 'outline-2 outline-offset-2 outline-dome' : ''}`}>
      <button type="button" onClick={() => photos.length && onPhotos(photos)} className="relative block aspect-[4/3] rounded-[22px] overflow-hidden bg-canvas cursor-pointer" aria-label={`${unit.name} · ${t('stayPage.photos')}`}>
        {photos[0]
          ? <img src={resolveMediaUrl(photos[0])} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
          : <BedDouble className="w-10 h-10 m-auto text-brand/30" aria-hidden="true" />}
        {photos.length > 1 && <span className="absolute bottom-2 end-2 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/60 text-white text-[11px]"><Images className="w-3.5 h-3.5" aria-hidden="true" />{photos.length}</span>}
      </button>
      <div className="p-4 flex flex-col gap-1.5 flex-1">
        <h3 className="font-bold text-brand">{/[a-z\u0600-\u06ff]/i.test(unit.name) ? '' : `${t('stayPage.unitName', '').trim()} `}<bdi>{unit.name}</bdi></h3>
        <p className="text-xs text-stone-600">
          {[t(`stay.unitKind.${unit.kind}`), t('stay.roomGuests', unit.maxGuests), unit.bedrooms ? t('stay.roomBedrooms', unit.bedrooms) : null].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-1 text-base font-bold text-brand">{unit.basePrice > 0 ? formatPrice(unit.basePrice, 'STAY') : t('stay.priceOnRequest')}</p>
        {rule?.longStayNights && <p className="text-xs text-emerald-800">{t('stay.longStay', formatPrice(rule.longStayPrice), rule.longStayNights)}</p>}
        {rule?.callFromNights && <p className="text-xs text-stone-600">{t('stay.callFrom', rule.callFromNights)}</p>}
        <span className="flex-1" />
        <button type="button" onClick={() => onChoose(unit)} className="mt-2 w-full py-3 rounded-full bg-brand hover:bg-brand-soft text-white text-sm font-bold cursor-pointer">{t('stayPage.choose')}</button>
      </div>
    </article>
  );
}

/** The place on a map. Without the exact place, the city is shown and the page says so. */
function StayMap({ listing, title }) {
  const { t } = useLanguage();
  const exact = listing.latitude != null && listing.longitude != null;
  const { latitude: lat, longitude: lng } = exact ? listing : CITY;
  const d = exact ? 0.006 : 0.05;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d * 0.7},${lng + d},${lat + d * 0.7}&layer=mapnik${exact ? `&marker=${lat},${lng}` : ''}`;
  return (
    <section>
      <h2 className={H2}>{t('stayPage.whereTitle')}</h2>
      <div className="soft rounded-[28px] p-2 aspect-[4/3] sm:aspect-[16/9] bg-canvas">
        <iframe title={t('stayPage.mapOf', title)} src={src} loading="lazy" className="w-full h-full border-0 rounded-[22px]" referrerPolicy="no-referrer" />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-stone-700">
        <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-dome" aria-hidden="true" />{exact ? listing.locationText : t('stayPage.areaOnly')}</span>
        {exact && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand underline">{t('stayPage.openMaps')}</a>
        )}
      </div>
    </section>
  );
}

/** Our price next to the same apartment's price on other sites, as the team checked it */
function PriceCompare({ rows, units, fromPrice }) {
  const { t, formatPrice, lang } = useLanguage();
  const fmtDay = (d) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const groups = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      const key = r.room || '';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
    // "101, 102, 103" compares several apartments with the same price at once
    return [...map].map(([room, list]) => {
      const names = room.split(',').map((x) => x.trim()).filter(Boolean);
      const found = units.filter((u) => names.some((n) => n.toLowerCase() === u.name.toLowerCase()) && u.basePrice > 0);
      const ours = names.length ? (found.length ? Math.min(...found.map((u) => u.basePrice)) : 0) : fromPrice;
      return { room, names, ours, list };
    }).filter((g) => g.ours > 0);
  }, [rows, units, fromPrice]);
  if (!groups.length) return null;
  return (
    <section>
      <h2 className={H2}>{t('stayPage.compareTitle')}</h2>
      <div className="soft rounded-[28px] overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{t('stayPage.compareTitle')}</caption>
          <thead>
            <tr className="text-xs text-stone-500 bg-canvas">
              <th scope="col" className="text-start font-medium p-3">{t('stayPage.compareSite')}</th>
              <th scope="col" className="text-end font-medium p-3">{t('stayPage.comparePrice')}</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => [
              <tr key={`${g.room}-head`} className="border-t border-line bg-canvas">
                <th scope="colgroup" colSpan={2} className="text-start px-3 pt-3 pb-1 text-xs font-bold text-brand">{g.names.length ? <>{t(g.names.length > 1 ? 'stayPage.unitsNames' : 'stayPage.unitName', '').trim()} <bdi>{g.names.join(', ')}</bdi></> : t('stayPage.compareAll')}</th>
              </tr>,
              <tr key={`${g.room}-us`}>
                <td className="p-3 font-bold text-brand">Atlassi</td>
                <td className="p-3 text-end font-bold text-brand tabular-nums">{formatPrice(g.ours)}</td>
              </tr>,
              ...g.list.map((r, i) => (
                <tr key={`${g.room}-${i}`} className="border-t border-[#eef3f2]">
                  {/* Other sites' names stay blurred: compared, never advertised */}
                  <td className="p-3 text-stone-700"><span className="sr-only">{t('stayPage.otherSite')}</span><span aria-hidden="true" className="inline-block blur-[1.5px] select-none pointer-events-none">{r.site}</span><span className="block text-[11px] text-stone-500">{t('stayPage.checkedOn', fmtDay(r.checkedOn))}</span></td>
                  <td className="p-3 text-end tabular-nums text-stone-700">
                    {formatPrice(r.price)}
                    {r.price > g.ours && <span className="block text-[11px] font-semibold text-emerald-800">{t('stayPage.youSave', formatPrice(r.price - g.ours))}</span>}
                  </td>
                </tr>
              ))
            ])}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-stone-500">{t('stayPage.compareNote')}</p>
    </section>
  );
}

/** A stay on its own page: photos, apartments, booking, map, price comparison and reviews */
export function StayPage({ id, currentUser, onOpenAuth, onBack, onChoose }) {
  const { t, localizeListing, isRtl } = useLanguage();
  const [listing, setListing] = useState(null);
  const [units, setUnits] = useState([]);
  const [failed, setFailed] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [chosen, setChosen] = useState(null);
  // An apartment picked on the home page (?appart=5) is ready in the booking box
  const [wanted] = useState(() => Number(new URLSearchParams(window.location.search).get('appart')) || null);

  useEffect(() => {
    let live = true;
    window.scrollTo({ top: 0 });
    listingsApi.getById(id)
      .then((res) => {
        if (!live) return;
        if (res.data?.purpose !== 'STAY') return setFailed(true);
        setListing(res.data);
        if (res.data.unitCount > 0) {
          bookingsApi.units(id, '', '').then((u) => {
            if (!live) return;
            setUnits(u.data || []);
            const unit = (u.data || []).find((x) => x.id === wanted);
            if (unit) setChosen({ ...unit, at: 0 });
          }).catch(() => {});
        }
      })
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [id, wanted]);

  useEffect(() => {
    if (!wanted || !units.length) return undefined;
    const timer = setTimeout(() => document.getElementById(`appart-${wanted}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    return () => clearTimeout(timer);
  }, [units, wanted]);

  const localized = listing ? localizeListing(listing) : null;
  useEffect(() => {
    if (localized?.title) document.title = `${localized.title} · Atlassi`;
  }, [localized?.title]);

  const Back = isRtl ? ArrowRight : ArrowLeft;
  const back = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline cursor-pointer">
      <Back className="w-4 h-4" aria-hidden="true" />{t('stayPage.back')}
    </button>
  );

  if (failed) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 flex flex-col items-center gap-4 text-center">
        <p className="text-stone-700">{t('stayPage.notFound')}</p>
        {back}
      </div>
    );
  }
  if (!listing) return <div className="max-w-6xl mx-auto px-4 py-16 text-center text-stone-500" role="status">{t('stayPage.loading')}</div>;

  const photos = photosOf(listing.images);
  const fresh = (listing.priceCompare || []).filter((r) => Date.now() - Date.parse(`${r.checkedOn}T00:00:00Z`) <= FRESH_DAYS * 864e5);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 lg:pt-8 pb-24 lg:pb-20 flex flex-col gap-8">
      {back}

      <header className="flex flex-col gap-1.5">
        <h1 className="text-3xl sm:text-[2.75rem] leading-tight font-serif font-bold text-brand text-balance">{localized.title}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
          {(localized.location || listing.city) && <span className="inline-flex items-center gap-1"><MapPin className="w-4 h-4" aria-hidden="true" />{localized.location || listing.city}</span>}
          {listing.reviewAvg != null && <span className="inline-flex items-center gap-1"><Star className="w-4 h-4 fill-dome text-dome" aria-hidden="true" /><span dir="ltr">{Number(listing.reviewAvg).toFixed(2)}</span> · {t('stay.reviewsCount', listing.reviewCount)}</span>}
          {listing.unitCount > 0 && <span>{t('stay.roomsCount', listing.unitCount)}</span>}
        </p>
      </header>

      {photos.length > 0 && (
        <div className="relative soft-sm sm:p-2.5 sm:rounded-[36px]">
          <div className="flex sm:grid sm:grid-cols-4 sm:grid-rows-2 gap-2 sm:h-[26rem] overflow-x-auto sm:overflow-hidden snap-x snap-mandatory rounded-[26px] [scrollbar-width:none]">
            {photos.slice(0, 5).map((url, i) => (
              <button key={url} type="button" onClick={() => setLightbox({ photos, start: i })}
                className={`shrink-0 w-[85%] sm:w-auto aspect-[4/3] sm:aspect-auto snap-start overflow-hidden rounded-[22px] sm:rounded-lg cursor-pointer ${i === 0 ? 'sm:col-span-2 sm:row-span-2' : ''}`}>
                <img src={resolveMediaUrl(url)} alt="" loading={i ? 'lazy' : 'eager'} className="w-full h-full object-cover hover:scale-[1.02] transition-transform" />
              </button>
            ))}
          </div>
          {photos.length > 1 && (
            <button type="button" onClick={() => setLightbox({ photos, start: 0 })} className="absolute bottom-5 end-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 border border-line text-xs font-bold text-brand cursor-pointer">
              <Images className="w-4 h-4" aria-hidden="true" />{t('stayPage.allPhotos', photos.length)}
            </button>
          )}
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[1fr_22rem] lg:gap-10 flex flex-col gap-8">
        <div className="min-w-0 flex flex-col gap-10">
          {localized.description && <p className="text-[15px] leading-relaxed text-stone-700 whitespace-pre-line">{localized.description}</p>}

          {listing.happyNight && <HappyNight listing={listing} title={localized.title} currentUser={currentUser} />}

          {units.length > 0 && (
            <section>
              <h2 className={H2}>{t('stayPage.unitsTitle', units.length)}</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {units.map((u) => <UnitCard key={u.id} unit={u} fallback={photos} highlight={wanted === u.id} onPhotos={(list) => setLightbox({ photos: list, start: 0 })} onChoose={(unit) => onChoose(listing, unit)} />)}
              </div>
            </section>
          )}

          <div className="flex flex-col gap-8"><StayInfo property={listing} withReviews={false} /></div>

          <StayMap listing={{ ...listing, locationText: localized.location || listing.city }} title={localized.title} />

          <PriceCompare rows={fresh} units={units} fromPrice={listing.price} />

          <section>
            <StayReviews listingId={listing.id} currentUser={currentUser} onOpenAuth={onOpenAuth} canWrite titleClass={`${H2} !mb-0 flex flex-wrap items-center gap-2`} />
          </section>
        </div>

        <aside id="booking" className="min-w-0 scroll-mt-20">
          <div className="lg:sticky lg:top-24 flex flex-col gap-3">
            {/* On a phone the same form opens in its own window, from the bar below */}
            <div className="hidden lg:block"><BookingBox property={listing} currentUser={currentUser} onOpenAuth={onOpenAuth} preferredUnit={chosen} /></div>
            <a href="tel:+212760159454" className="inline-flex items-center justify-center gap-2 py-3 rounded-full soft text-sm font-semibold text-brand">
              <Phone className="w-4 h-4" aria-hidden="true" />{t('stayPage.callUs')} <span dir="ltr">0760159454</span>
            </a>
            {listing.maxGuests > 0 && <p className="inline-flex items-center gap-1.5 text-xs text-stone-500"><Users className="w-3.5 h-3.5" aria-hidden="true" />{t('stay.roomGuests', listing.maxGuests)}</p>}
          </div>
        </aside>
      </div>

      {/* On a phone this bar opens the booking window */}
      <div className="lg:hidden fixed inset-x-3 bottom-[5.75rem] lg:bottom-4 z-30 soft rounded-full ps-5 pe-2 py-2 flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-brand">{listing.price > 0 ? localized.displayPrice : t('stay.priceOnRequest')}</span>
        <button type="button" onClick={() => onChoose(listing, units.find((u) => u.id === wanted) || null)} className="px-5 py-2.5 rounded-full bg-dome text-white text-sm font-bold cursor-pointer">{t('stayPage.bookNow')}</button>
      </div>

      {lightbox && <Lightbox photos={lightbox.photos} start={lightbox.start} onClose={() => setLightbox(null)} />}
    </div>
  );
}

export default StayPage;
