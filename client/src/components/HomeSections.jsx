import { useEffect, useMemo, useState } from 'react';
import { BedDouble, Heart, Phone, Plus, Share2, X } from 'lucide-react';
import { bookingsApi } from '../lib/api';
import { SEARCH_KEY } from './BookingBox';
import { useLanguage } from '../lib/i18n';
import { listingCover } from '../lib/listingPhoto';
import { ListingCover } from './ListingCover';
import { PropertyCard } from './PropertyCard';

const WRAP = 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8';
const H2 = 'font-display font-semibold text-3xl sm:text-4xl leading-tight tracking-tight text-balance';

export function FamilySection({ saved, onShare, onBrowse, onOpen }) {
  const { t, localizeListing } = useLanguage();
  const shown = saved.slice(0, 3);

  return (
    <section className="bg-brand text-white py-20 lg:py-28">
      <div className={`${WRAP} grid lg:grid-cols-[1fr_1.25fr] gap-12 lg:gap-16 items-center`}>
        <div>
          <h2 className={H2}>{t('reserve.familyTitle')}</h2>
          <p className="mt-5 text-lg leading-relaxed text-mist max-w-md">{t('reserve.familyDesc')}</p>
          <button
            type="button"
            onClick={saved.length ? onShare : onBrowse}
            className="mt-8 px-6 py-3.5 rounded-full bg-dome hover:bg-dome-dark text-sm font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            {saved.length > 0 && <Share2 className="w-4 h-4" aria-hidden="true" />}
            {saved.length ? t('home.familyShare') : t('reserve.familyStart')}
          </button>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-3xl border border-white/25 px-8 py-16 flex flex-col items-center text-center gap-4">
            <Heart className="w-8 h-8 text-saffron" aria-hidden="true" />
            <p className="text-lg max-w-xs text-balance">{t('reserve.familyEmpty')}</p>
          </div>
        ) : (
          <div>
            <ul className="space-y-3">
              {shown.map((listing) => {
                const item = localizeListing(listing);
                return (
                  <li key={listing.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(listing)}
                      className="w-full bg-white text-ink rounded-3xl p-3 flex items-center gap-4 text-start hover:bg-canvas transition-colors cursor-pointer"
                    >
                      <ListingCover cover={listingCover(listing)} className="w-24 h-20 rounded-2xl shrink-0 bg-mist" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium line-clamp-1">{item.title}</span>
                        <span className="block text-sm text-muted mt-1">{item.displayPrice}</span>
                      </span>
                      <Heart className="w-5 h-5 me-3 shrink-0 fill-dome text-dome" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {saved.length > shown.length && (
              <p className="mt-4 text-sm text-mist">{t('home.familyMore', saved.length - shown.length)}</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function AboutSection() {
  const { t } = useLanguage();
  return (
    <section id="about" className="bg-white py-20 lg:py-28">
      <div className={`${WRAP} grid lg:grid-cols-[1fr_1.35fr] gap-12 lg:gap-20 items-center`}>
        <figure>
          {/* The frame repeats the doorway of the logo */}
          <img
            src="/media/founder/founder-hero.jpg"
            alt={t('home.founder')}
            loading="lazy"
            className="w-full max-w-md mx-auto aspect-[4/5] object-cover object-[center_15%] rounded-t-full rounded-b-3xl bg-mist"
          />
          <figcaption className="mt-4 text-center text-sm text-muted">{t('home.founder')}</figcaption>
        </figure>
        <div>
          <h2 className={H2}>{t('home.aboutTitle')}</h2>
          <dl className="mt-8 divide-y divide-line">
            {['p1', 'p2', 'p3'].map((p) => (
              <div key={p} className="py-5">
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
              className="px-6 py-3.5 rounded-full border border-line hover:border-brand text-sm font-semibold transition-colors"
            >
              Instagram
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Places to stay by the night, filtered by the search sent from the top box */
export function StaysSection({ stays, savedIds, onOpen, onToggleSave, onAdd, search, loading = false, error = null }) {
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

  const filtered = Boolean(datesKey) || type !== 'ALL' || maxPrice != null || guests > 1 || sort !== 'BEST';

  return (
    <section id="stays" className="bg-canvas py-20 lg:py-24 scroll-mt-16">
      <div className={WRAP}>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-dome inline-flex items-center gap-2">
              <BedDouble className="w-4 h-4" aria-hidden="true" />
              {t('stay.sectionKicker')}
            </p>
            <h2 className={`${H2} mt-2`}>{t('stay.sectionTitle')}</h2>
            <p className="mt-3 text-muted leading-relaxed">{t('stay.sectionBody')}</p>
          </div>
          <button type="button" onClick={onAdd} className="px-5 py-3 rounded-full bg-white border border-line hover:border-brand text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer">
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('stay.addYours')}
          </button>
        </div>

        {loading && stays.length === 0 ? (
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
          <p className="mt-10 p-10 rounded-3xl bg-white text-center text-ink">{error}</p>
        ) : stays.length === 0 ? (
          <p className="mt-10 p-10 rounded-3xl bg-white text-center text-muted">{t('stay.empty')}</p>
        ) : (
          <>
            {filtered && (
              <p aria-live="polite" className="mt-10 text-sm text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-ink">{t('stay.results', shown.length)}</strong>
                {datesKey && <span>{t('stay.freeOn')}</span>}
                <button type="button" onClick={() => setCurrent({})} className="inline-flex items-center gap-1 font-semibold text-dome hover:underline cursor-pointer">
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('stay.clear')}
                </button>
              </p>
            )}

            {shown.length === 0 ? (
              <p className="mt-6 p-10 rounded-3xl bg-white text-center text-muted">{t('stay.noResults')}</p>
            ) : (
              <div className={`${filtered ? 'mt-6' : 'mt-10'} grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12`}>
                {shown.map((stay) => (
                  <PropertyCard key={stay.id} property={stay} onOpen={onOpen} isSaved={savedIds.includes(stay.id)} onToggleSave={onToggleSave} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
