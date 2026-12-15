import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BedDouble, Heart, List, Map as MapIcon, Phone, Plus, Search, Share2, TrendingDown, X } from 'lucide-react';
import { bookingsApi } from '../lib/api';
import { SEARCH_KEY } from './BookingBox';
import { useLanguage } from '../lib/i18n';
import { listingCover } from '../lib/listingPhoto';
import { ListingCover } from './ListingCover';
import { PropertyCard } from './PropertyCard';

const StayMap = lazy(() => import('./StayMap'));

const WRAP = 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8';
const H2 = 'font-display font-semibold text-3xl sm:text-4xl leading-tight tracking-tight text-balance';

/** What changed since the last visit, or the latest homes when there is nothing to compare. */
export function UpdatesSection({ changes, isReturning, latest, onOpen }) {
  const { t, localizeListing, formatPrice } = useLanguage();
  const hasChanges = changes.length > 0;
  const rows = hasChanges ? changes.slice(0, 3) : latest.slice(0, 3).map((listing) => ({ listing, drop: 0 }));
  if (rows.length === 0) return null;

  const key = hasChanges ? 'updates' : isReturning ? 'quiet' : 'latest';

  return (
    <section className="bg-canvas py-16 lg:py-20">
      <div className={`${WRAP} grid lg:grid-cols-[1fr_1.9fr] gap-8 lg:gap-16`}>
        <div>
          <h2 className="font-display font-semibold text-2xl sm:text-3xl leading-tight text-balance">{t(`home.${key}Title`)}</h2>
          <p className="mt-4 text-muted leading-relaxed max-w-sm">{t(`home.${key}Desc`)}</p>
        </div>
        <ul className="divide-y divide-line border-b border-line">
          {rows.map(({ listing, drop }) => {
            const item = localizeListing(listing);
            return (
              <li key={listing.id} className="flex items-center gap-4 sm:gap-5 py-4 first:pt-0">
                <ListingCover cover={listingCover(listing)} className="w-20 h-16 sm:w-28 sm:h-20 rounded-2xl shrink-0 bg-mist" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink flex items-center gap-2">
                    {drop > 0 && <TrendingDown className="w-4 h-4 text-dome shrink-0" aria-hidden="true" />}
                    <span className="line-clamp-2">{drop > 0 ? t('home.priceDrop', formatPrice(drop)) : item.title}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted line-clamp-2">
                    {drop > 0 ? `${item.title} · ${item.displayPrice}` : [item.displayPrice, listing.neighborhood].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpen(listing)}
                  aria-label={`${t('home.see')} : ${item.title}`}
                  className="shrink-0 px-4 sm:px-5 py-2.5 rounded-full bg-white border border-line hover:border-brand text-sm font-medium transition-colors cursor-pointer"
                >
                  {t('home.see')}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function FamilySection({ saved, onShare, onBrowse, onOpen }) {
  const { t, localizeListing } = useLanguage();
  const shown = saved.slice(0, 3);

  return (
    <section className="bg-brand text-white py-20 lg:py-28">
      <div className={`${WRAP} grid lg:grid-cols-[1fr_1.25fr] gap-12 lg:gap-16 items-center`}>
        <div>
          <h2 className={H2}>{t('home.familyTitle')}</h2>
          <p className="mt-5 text-lg leading-relaxed text-mist max-w-md">{t('home.familyDesc')}</p>
          <button
            type="button"
            onClick={saved.length ? onShare : onBrowse}
            className="mt-8 px-6 py-3.5 rounded-full bg-dome hover:bg-dome-dark text-sm font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            {saved.length > 0 && <Share2 className="w-4 h-4" aria-hidden="true" />}
            {saved.length ? t('home.familyShare') : t('home.familyStart')}
          </button>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-3xl border border-white/25 px-8 py-16 flex flex-col items-center text-center gap-4">
            <Heart className="w-8 h-8 text-saffron" aria-hidden="true" />
            <p className="text-lg max-w-xs text-balance">{t('home.familyEmpty')}</p>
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

export function NeighborhoodsSection({ neighborhoods, onSelect }) {
  const { t } = useLanguage();
  if (neighborhoods.length === 0) return null;
  const shown = neighborhoods.slice(0, 4);
  // Widen tiles so one, two, three or four areas all fill the row
  const isWide = (i) => shown.length < 3 || (shown.length === 3 && i === 0);

  return (
    <section id="quartiers" className="bg-white py-20 lg:py-24">
      <div className={WRAP}>
        <h2 className={H2}>{t('home.areasTitle')}</h2>
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
          {shown.map(({ name, count, cover }, i) => (
            <button
              key={name}
              type="button"
              onClick={() => onSelect(name)}
              className={`group relative h-64 lg:h-96 rounded-3xl overflow-hidden text-start bg-brand cursor-pointer ${isWide(i) ? 'sm:col-span-2' : ''}`}
            >
              <ListingCover cover={cover} className="absolute inset-0 w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
              <span className="absolute inset-0 bg-gradient-to-t from-brand/95 via-brand/25 to-transparent" />
              <span className="absolute bottom-0 inset-x-0 p-6 text-white">
                <span className="block font-display font-semibold text-xl">{name}</span>
                <span className="block mt-1 text-sm">{t('home.areaCount', count)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function RequestSection({ onCreate }) {
  const { t } = useLanguage();
  return (
    <section id="custom-request" className="bg-mist py-16 lg:py-20">
      <div className={`${WRAP} flex flex-col lg:flex-row lg:items-center justify-between gap-8`}>
        <div className="max-w-2xl">
          <h2 className={H2}>{t('home.requestTitle')}</h2>
          <p className="mt-4 text-lg text-muted leading-relaxed">{t('home.requestDesc')}</p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="self-start lg:self-auto shrink-0 px-6 py-3.5 rounded-full bg-brand hover:bg-brand-soft text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {t('home.requestCta')}
        </button>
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
                <dt className="font-display font-medium text-lg">{t(`philosophy.${p}Title`)}</dt>
                <dd className="mt-2 text-muted leading-relaxed max-w-[62ch]">{t(`philosophy.${p}Desc`)}</dd>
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

export function SellSection({ onPost }) {
  const { t } = useLanguage();
  return (
    <section className="bg-sand py-16">
      <div className={`${WRAP} flex flex-col sm:flex-row sm:items-center justify-between gap-8`}>
        <div>
          <h2 className={H2}>{t('home.sellTitle')}</h2>
          <p className="mt-3 text-lg text-ink">{t('home.sellDesc')}</p>
        </div>
        <button
          type="button"
          onClick={onPost}
          className="self-start sm:self-auto shrink-0 px-6 py-3.5 rounded-full bg-brand hover:bg-brand-soft text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('nav.postProperty')}
        </button>
      </div>
    </section>
  );
}

const todayLocal = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
const SEARCH_FIELD = 'w-full mt-1 bg-white border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-dome/40';
const CHIP = 'px-3.5 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer';

/** Places to stay by the night: search by dates, filter, sort, and see them on a map */
export function StaysSection({ stays, savedIds, onOpen, onToggleSave, onAdd, search }) {
  const { t, formatPrice, translateType } = useLanguage();
  const today = todayLocal();
  const [checkIn, setCheckIn] = useState(search?.checkIn || '');
  const [checkOut, setCheckOut] = useState(search?.checkOut || '');
  const [guests, setGuests] = useState(search?.guests || 1);
  const [type, setType] = useState('ALL');
  const [sort, setSort] = useState('BEST');
  const [view, setView] = useState('LIST');
  const [busy, setBusy] = useState({ key: '', ids: [] });
  const [maxPrice, setMaxPrice] = useState(null); // null = no limit

  const prices = stays.map((s) => s.price).filter((p) => p > 0);
  const top = prices.length ? Math.ceil(Math.max(...prices) / 50) * 50 : 0;
  const types = useMemo(() => [...new Set(stays.map((s) => s.type))], [stays]);
  const datesSet = Boolean(checkIn) && checkOut > checkIn;
  const datesKey = datesSet ? `${checkIn}_${checkOut}` : '';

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

  const filtered = datesSet || type !== 'ALL' || maxPrice != null || guests > 1 || sort !== 'BEST';
  const clear = () => { setCheckIn(''); setCheckOut(''); setGuests(1); setType('ALL'); setMaxPrice(null); setSort('BEST'); };
  const pickArrival = (value) => {
    setCheckIn(value);
    if (value && (!checkOut || checkOut <= value)) setCheckOut(nextDay(value));
  };
  const unpinned = shown.filter((s) => s.latitude == null || s.longitude == null).length;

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

        {stays.length === 0 ? (
          <p className="mt-10 p-10 rounded-3xl bg-white text-center text-muted">{t('stay.empty')}</p>
        ) : (
          <>
            {/* Search bar */}
            <form role="search" aria-label={t('stay.searchTitle')} onSubmit={(e) => { e.preventDefault(); document.getElementById('stay-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="mt-10 p-3 sm:p-4 rounded-3xl bg-saffron grid grid-cols-2 lg:grid-cols-[1fr_1fr_0.8fr_auto] gap-2 sm:gap-3 items-end">
              <label className="text-xs font-semibold text-brand">
                {t('stay.checkIn')}
                <input type="date" min={today} value={checkIn} onChange={(e) => pickArrival(e.target.value)} className={SEARCH_FIELD} />
              </label>
              <label className="text-xs font-semibold text-brand">
                {t('stay.checkOut')}
                <input type="date" min={checkIn ? nextDay(checkIn) : nextDay(today)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className={SEARCH_FIELD} />
              </label>
              <label className="text-xs font-semibold text-brand col-span-2 lg:col-span-1">
                {t('stay.guests')}
                <select value={guests} onChange={(e) => setGuests(Number(e.target.value))} className={`${SEARCH_FIELD} cursor-pointer`}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{t('stay.guestCount', n)}</option>)}
                </select>
              </label>
              <button type="submit" className="col-span-2 lg:col-span-1 h-[46px] px-6 rounded-xl bg-brand hover:bg-brand-soft text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                <Search className="w-4 h-4" aria-hidden="true" />
                {t('stay.search')}
              </button>
            </form>

            {/* Filters, sort and view */}
            <div id="stay-results" className="mt-5 flex flex-wrap items-end gap-3 scroll-mt-24">
              <label className="text-xs font-semibold text-muted">
                {t('stay.typeLabel')}
                <select value={type} onChange={(e) => setType(e.target.value)} className={`${SEARCH_FIELD} cursor-pointer`}>
                  <option value="ALL">{t('stay.anyType')}</option>
                  {types.map((ty) => <option key={ty} value={ty}>{translateType(ty)}</option>)}
                </select>
              </label>
              {top > 0 && (
                <label className="text-xs font-semibold text-muted min-w-52 flex-1 sm:flex-none">
                  {t('stay.maxPriceLabel', formatPrice(maxPrice ?? top, 'STAY'))}
                  <input type="range" min={Math.min(50, top)} max={top} step={50} value={maxPrice ?? top} onChange={(e) => setMaxPrice(Number(e.target.value) >= top ? null : Number(e.target.value))} className="w-full mt-3 accent-dome cursor-pointer" />
                </label>
              )}
              <label className="text-xs font-semibold text-muted">
                {t('stay.sortLabel')}
                <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${SEARCH_FIELD} cursor-pointer`}>
                  <option value="BEST">{t('stay.sortBest')}</option>
                  <option value="CHEAP">{t('stay.sortCheap')}</option>
                  <option value="DEAR">{t('stay.sortDear')}</option>
                </select>
              </label>
              <div role="group" className="ms-auto flex gap-1 p-1 rounded-full bg-white border border-line">
                {[['LIST', List, t('stay.listView')], ['MAP', MapIcon, t('stay.mapView')]].map(([id, Icon, label]) => (
                  <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`${CHIP} ${view === id ? 'bg-brand text-white' : 'text-ink hover:bg-mist'}`}>
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <p aria-live="polite" className="mt-5 text-sm text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
              <strong className="text-ink">{t('stay.results', shown.length)}</strong>
              {datesSet && <span>{t('stay.freeOn')}</span>}
              {view === 'MAP' && unpinned > 0 && <span>· {t('stay.notOnMap', unpinned)}</span>}
              {filtered && (
                <button type="button" onClick={clear} className="inline-flex items-center gap-1 font-semibold text-dome hover:underline cursor-pointer">
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('stay.clear')}
                </button>
              )}
            </p>

            {shown.length === 0 ? (
              <p className="mt-6 p-10 rounded-3xl bg-white text-center text-muted">{t('stay.noResults')}</p>
            ) : view === 'MAP' ? (
              <div className="mt-6">
                <Suspense fallback={<div className="h-[60vh] min-h-80 rounded-3xl bg-mist" />}>
                  <StayMap stays={shown} onOpen={onOpen} priceOf={priceTag(formatPrice)} label={t('stay.mapLabel')} />
                </Suspense>
              </div>
            ) : (
              <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12">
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

// One function per price format, so the map does not redraw on every render
const priceTags = new WeakMap();
function priceTag(formatPrice) {
  if (!priceTags.has(formatPrice)) priceTags.set(formatPrice, (stay) => formatPrice(stay.price));
  return priceTags.get(formatPrice);
}
