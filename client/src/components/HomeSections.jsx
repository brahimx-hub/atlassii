import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, MapPin, Phone, Plus, Share2, X } from 'lucide-react';
import { bookingsApi } from '../lib/api';
import { SEARCH_KEY } from './BookingBox';
import { useLanguage } from '../lib/i18n';
import { listingCover } from '../lib/listingPhoto';
import { ListingCover } from './ListingCover';
import { PropertyCard } from './PropertyCard';
import { Reveal } from './Reveal';
import { STAY_AMENITIES } from './StayAmenities';
import { UnitCard } from './UnitCard';

const WRAP = 'max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8';
const H2 = 'font-display font-semibold text-brand text-3xl sm:text-[2.5rem] leading-tight text-balance';

/** The painted patio, where the saved places are gathered and sent to the family */
export function FamilyPanel({ saved, onShare, onBrowse, onOpen }) {
  const { t, localizeListing } = useLanguage();
  return (
    <section className="soft rounded-[36px] p-2.5 h-full">
      <div className="relative isolate overflow-hidden rounded-[28px] h-full min-h-[400px] p-6 sm:p-9 flex flex-col items-start">
        <img src="/media/design/painted-patio.webp" alt="" loading="lazy" className="absolute inset-0 -z-20 w-full h-full object-cover object-[60%_50%] rtl:-scale-x-100" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r rtl:bg-gradient-to-l from-canvas via-canvas/90 to-canvas/30 sm:via-canvas/85 sm:to-canvas/10" />
        <h2 className={`${H2} max-w-[14ch]`}>{t('reserve.familyTitle')}</h2>
        <p className="mt-4 leading-relaxed text-ink max-w-[34ch]">{t('reserve.familyDesc')}</p>
        <div className="mt-auto pt-6 w-full flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={saved.length ? onShare : onBrowse}
            className="px-6 h-12 rounded-full bg-brand hover:bg-brand-soft text-white text-sm font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            {saved.length > 0 ? <Share2 className="w-4 h-4" aria-hidden="true" /> : <Heart className="w-4 h-4" aria-hidden="true" />}
            {saved.length ? t('home.familyShare') : t('reserve.familyStart')}
          </button>
          {saved.slice(0, 3).map(({ id, listing, unit }) => (
            <button key={id} type="button" onClick={() => onOpen(listing, unit)} aria-label={unit?.name || localizeListing(listing).title} className="cursor-pointer">
              <ListingCover cover={(unit && listingCover(unit)) || listingCover(listing)} className="w-12 h-12 rounded-full border-[3px] border-white shadow-lg" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** What every apartment has: only equipment ticked on all of them */
export function AmenityTiles({ units }) {
  const { t } = useLanguage();
  const shared = units.length ? STAY_AMENITIES.filter(([key]) => units.every((u) => (u.amenities || []).includes(key))).slice(0, 8) : [];
  if (!shared.length) return null;
  return (
    <Reveal>
      <h2 className="font-display font-semibold text-2xl text-brand">{t('look.amenitiesTitle')}</h2>
      <ul className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-4">
        {shared.map((entry, i) => {
          const [key, Icon] = entry;
          return (
            <li key={key} className="soft rounded-[24px] px-1 py-4 flex flex-col items-center gap-2 text-center">
              <Icon className={`w-7 h-7 ${i % 3 === 1 ? 'text-dome fill-dome/15' : 'text-brand-soft fill-saffron/40'}`} strokeWidth={1.6} aria-hidden="true" />
              <span className="text-[11px] sm:text-xs font-medium leading-tight text-ink">{t(`stay.amenity.${key}`)}</span>
            </li>
          );
        })}
      </ul>
    </Reveal>
  );
}

/** The way to the residence, over a painted coast */
export function MapPanel({ stay }) {
  const { t, isRtl } = useLanguage();
  if (stay?.latitude == null || stay?.longitude == null) return null;
  const Go = isRtl ? ArrowLeft : ArrowRight;
  return (
    <section className="soft rounded-[36px] p-2.5 flex-1">
      <div className="relative isolate overflow-hidden rounded-[28px] h-full min-h-[220px] p-6 flex flex-col items-start">
        <img src="/media/design/painted-map.webp" alt="" loading="lazy" className="absolute inset-0 -z-20 w-full h-full object-cover rtl:-scale-x-100" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r rtl:bg-gradient-to-l from-brand/75 via-brand/35 to-transparent" />
        <h2 className="font-display font-semibold text-2xl text-white">{t('look.mapTitle')}</h2>
        <p className="mt-1.5 text-sm text-white max-w-[24ch]">{t('look.mapBody')}</p>
        <a href={`https://www.google.com/maps/search/?api=1&query=${stay.latitude},${stay.longitude}`} target="_blank" rel="noopener noreferrer" className="mt-auto px-5 h-11 rounded-full bg-[#fdfbf7] text-brand text-sm font-semibold inline-flex items-center gap-2.5 hover:text-dome transition-colors">
          {t('look.mapOpen')}<Go className="w-4 h-4" aria-hidden="true" />
        </a>
        <span className="absolute end-[20%] top-[42%] flex flex-col items-center gap-1" aria-hidden="true">
          <span className="px-3 py-1 rounded-full bg-[#fdfbf7] text-xs font-semibold text-brand shadow">{t('look.place')}</span>
          <MapPin className="w-9 h-9 text-white fill-dome drop-shadow" />
        </span>
      </div>
    </section>
  );
}

export function AboutSection() {
  const { t } = useLanguage();
  return (
    <section id="about" className="py-16 lg:py-24 scroll-mt-16">
      <div className={`${WRAP} grid lg:grid-cols-[1fr_1.35fr] gap-12 lg:gap-20 items-center`}>
        <Reveal><figure>
          {/* The frame repeats the doorway of the logo */}
          <img
            src="/media/founder/founder-hero.jpg"
            alt={t('home.founder')}
            loading="lazy"
            className="w-full max-w-md mx-auto aspect-[4/5] object-cover object-[center_15%] rounded-[50%_50%_36px_36px/40%_40%_36px_36px] bg-mist border-[10px] border-[#fffdf9] shadow-[0_18px_40px_-16px_rgb(120_96_60/0.4)]"
          />
          <figcaption className="mt-4 text-center text-sm text-muted">{t('home.founder')}</figcaption>
        </figure></Reveal>
        <Reveal delay={120}>
          <h2 className={H2}>{t('home.aboutTitle')}</h2>
          <dl className="mt-7 space-y-3.5">
            {['p1', 'p2', 'p3'].map((p) => (
              <div key={p} className="soft rounded-[26px] px-6 py-5">
                <dt className="font-display font-medium text-lg">{t(`reserve.${p}Title`)}</dt>
                <dd className="mt-2 text-muted leading-relaxed max-w-[62ch]">{t(`reserve.${p}Desc`)}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="https://wa.me/212760159454"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3.5 rounded-full bg-oasis hover:bg-brand text-white text-sm font-semibold inline-flex items-center gap-2.5 transition-colors"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              WhatsApp <span dir="ltr">07 60 15 94 54</span>
            </a>
            <a
              href="https://www.instagram.com/atlasi.realty/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3.5 rounded-full soft hover:text-dome text-sm font-semibold transition-colors"
            >
              Instagram
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** Places to stay by the night, filtered by the search sent from the top box */
export function StaysSection({ stays, savedIds, onOpen, onToggleSave, onAdd, onUnits, search, loading = false, error = null }) {
  const { t } = useLanguage();
  const [current, setCurrent] = useState(search || {});
  const [busy, setBusy] = useState({ key: '', ids: [] });
  const { checkIn = '', checkOut = '', guests = 1, type = 'ALL', maxPrice = null, sort = 'BEST' } = current;
  const datesKey = checkIn && checkOut > checkIn ? `${checkIn}_${checkOut}` : '';

  // The booking box starts with these dates and guests
  useEffect(() => {
    sessionStorage.setItem(SEARCH_KEY, JSON.stringify({ checkIn, checkOut, guests }));
  }, [checkIn, checkOut, guests]);

  // Ask which stays are already booked on these nights
  useEffect(() => {
    if (!datesKey) return undefined;
    let live = true;
    const [from, to] = datesKey.split('_');
    bookingsApi.busy(from, to)
      .then((res) => { if (live) setBusy({ key: datesKey, ids: res.data || [] }); })
      .catch(() => { if (live) setBusy({ key: datesKey, ids: [] }); });
    return () => { live = false; };
  }, [datesKey]);

  // With one residence on the site, its apartments are the cards; with dates, only the free ones come back
  const residence = stays.length === 1 && stays[0].unitCount > 0 ? stays[0] : null;
  const [units, setUnits] = useState(null);
  const residenceId = residence?.id;
  useEffect(() => {
    if (!residenceId) return undefined;
    let live = true;
    const [from, to] = datesKey ? datesKey.split('_') : ['', ''];
    bookingsApi.units(residenceId, from, to)
      .then((res) => { if (!live) return; setUnits(res.data || []); if (!from) onUnits(res.data || []); })
      .catch(() => { if (live) setUnits([]); });
    return () => { live = false; };
  }, [residenceId, datesKey, onUnits]);

  const busyIds = useMemo(() => (busy.key === datesKey ? busy.ids : []), [busy, datesKey]);
  const shown = useMemo(() => {
    const list = stays.filter((s) =>
      (type === 'ALL' || s.type === type)
      && (maxPrice == null || s.price <= maxPrice)
      && (!s.maxGuests || s.maxGuests >= guests)
      && !(datesKey && busyIds.includes(s.id)));
    if (sort === 'CHEAP') list.sort((a, b) => a.price - b.price);
    if (sort === 'DEAR') list.sort((a, b) => b.price - a.price);
    return list;
  }, [stays, type, maxPrice, guests, datesKey, busyIds, sort]);

  const shownUnits = useMemo(() => {
    const list = (units || []).filter((u) => (maxPrice == null || u.basePrice <= maxPrice) && u.maxGuests >= guests && (type === 'ALL' || type === residence?.type));
    if (sort === 'CHEAP') list.sort((a, b) => a.basePrice - b.basePrice);
    if (sort === 'DEAR') list.sort((a, b) => b.basePrice - a.basePrice);
    return list;
  }, [units, maxPrice, guests, type, residence?.type, sort]);
  // If the apartments cannot be read, the residence itself is shown
  const byUnit = Boolean(residence) && (units === null || units.length > 0 || Boolean(datesKey));
  const count = byUnit ? shownUnits.length : shown.length;

  const filtered = Boolean(datesKey) || type !== 'ALL' || maxPrice != null || guests > 1 || sort !== 'BEST';

  return (
    <section id="stays" className="pt-12 lg:pt-16 pb-8 scroll-mt-14 lg:scroll-mt-0">
      <div className={WRAP}>
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className={H2}>{t(residence ? 'look.unitsTitle' : 'stay.sectionTitle')}</h2>
            <p className="mt-2 text-muted leading-relaxed">{t('stay.sectionBody')}</p>
          </div>
          <button type="button" onClick={onAdd} className="px-5 py-3 rounded-full soft hover:text-dome text-sm font-semibold hidden sm:inline-flex items-center gap-2 transition-colors cursor-pointer">
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('stay.addYours')}
          </button>
        </Reveal>

        {(loading && stays.length === 0) || (residence && units === null) ? (
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12" aria-hidden="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/2] bg-mist rounded-3xl" />
                <div className="h-6 bg-mist rounded-full w-1/2 mt-5" />
                <div className="h-4 bg-mist rounded-full w-3/4 mt-3" />
              </div>
            ))}
          </div>
        ) : error && stays.length === 0 ? (
          <p className="mt-10 p-10 soft rounded-[32px] text-center text-ink">{error}</p>
        ) : stays.length === 0 ? (
          <p className="mt-10 p-10 soft rounded-[32px] text-center text-muted">{t('stay.empty')}</p>
        ) : (
          <>
            {filtered && (
              <p aria-live="polite" className="mt-10 text-sm text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-ink">{t('stay.results', count)}</strong>
                {datesKey && <span>{t('stay.freeOn')}</span>}
                <button type="button" onClick={() => setCurrent({})} className="inline-flex items-center gap-1 font-semibold text-dome hover:underline cursor-pointer">
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('stay.clear')}
                </button>
              </p>
            )}

            {count === 0 ? (
              <p className="mt-6 p-10 soft rounded-[32px] text-center text-muted">{t('stay.noResults')}</p>
            ) : (
              <div className={`${filtered ? 'mt-6' : 'mt-7'} grid ${byUnit ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'} lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5`}>
                {byUnit ? shownUnits.map((unit, i) => (
                  <Reveal key={unit.id} delay={(i % 4) * 90} className="grid"><UnitCard unit={unit} residence={residence} onOpen={() => onOpen(residence, unit)} isSaved={savedIds.includes(`${residence.id}-${unit.id}`)} onToggleSave={onToggleSave} /></Reveal>
                )) : shown.map((stay, i) => (
                  <Reveal key={stay.id} delay={(i % 4) * 90} className="grid"><PropertyCard property={stay} onOpen={onOpen} isSaved={savedIds.includes(stay.id)} onToggleSave={onToggleSave} /></Reveal>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
