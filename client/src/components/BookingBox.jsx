import { useEffect, useMemo, useState } from 'react';
import { BedDouble, CheckCircle2, Phone, Users } from 'lucide-react';
import { bookingsApi } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import { cleanPricingRule, needsCall, nightlyPriceFor, nightsBetween, nightsByPrice, priceForStay } from '../lib/stayPrice';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';
import { StayCalendar } from './StayCalendar';

// Dates as the visitor's calendar shows them, YYYY-MM-DD
const localDay = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const SEARCH_KEY = 'atlassi-stay-search';
const savedSearch = () => {
  try { return JSON.parse(sessionStorage.getItem(SEARCH_KEY)) || {}; } catch { return {}; }
};

const FIELD = 'w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2.5 text-sm text-[#0d3d45] focus:outline-none focus:ring-2 focus:ring-[#c2412a]/40';

/**
 * Asks for a stay: dates, guests and a phone number. The team confirms it by hand.
 * A residence with rooms is booked room by room: the guest picks one of the rooms free on those dates.
 */
export function BookingBox({ property, currentUser, onOpenAuth, preferredUnit = null }) {
  const { t, lang, formatPrice, localizeListing } = useLanguage();
  const localized = localizeListing(property);
  const today = localDay();
  const [initial] = useState(savedSearch);
  const startOk = initial.checkIn >= today && initial.checkOut > initial.checkIn;
  const [checkIn, setCheckIn] = useState(startOk ? initial.checkIn : '');
  const [checkOut, setCheckOut] = useState(startOk ? initial.checkOut : '');
  const [guests, setGuests] = useState(String(Math.min(Number(initial.guests) || 1, property.maxGuests || 10)));
  const isResidence = property.unitCount > 0;
  const [rooms, setRooms] = useState([]); // every room, or only the free ones once dates are chosen
  const [roomsLoading, setRoomsLoading] = useState(isResidence);
  const [unitId, setUnitId] = useState(null);
  // The stay page's "choose this one" button picks a room here
  useEffect(() => { if (preferredUnit?.id) setUnitId(preferredUnit.id); }, [preferredUnit]);
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [message, setMessage] = useState('');
  // The nights taken and the days with their own price, of the room they were asked for
  const [taken, setTaken] = useState({ unitId: undefined, booked: [], prices: {} });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);

  const nights = nightsBetween(checkIn, checkOut);

  // The nights already taken: of the whole place, or of the room picked in a residence
  useEffect(() => {
    if (isResidence && !unitId) return undefined;
    let live = true;
    bookingsApi.booked(property.id, unitId).then((res) => {
      if (!live) return;
      setTaken({ unitId, booked: res.data || [], prices: res.prices || {} });
    }).catch(() => {});
    return () => { live = false; };
  }, [property.id, isResidence, unitId]);

  // The rooms; with full dates, only those free on every night
  useEffect(() => {
    if (!isResidence) return;
    let live = true;
    setRoomsLoading(true);
    const withDates = nights > 0;
    bookingsApi.units(property.id, withDates ? checkIn : '', withDates ? checkOut : '')
      .then((res) => {
        if (!live) return;
        const list = res.data || [];
        setRooms(list);
        setUnitId((id) => (list.some((u) => u.id === id) ? id : null));
      })
      .catch(() => {})
      .finally(() => live && setRoomsLoading(false));
    return () => { live = false; };
  }, [property.id, isResidence, checkIn, checkOut, nights]);

  const room = rooms.find((u) => u.id === unitId) || null;
  const current = taken.unitId === unitId && (!isResidence || unitId);
  const booked = useMemo(() => (current ? taken.booked : []), [current, taken]);
  const dayPrices = current ? taken.prices : {};
  const priced = isResidence ? room : { basePrice: property.price };
  const nightly = nightlyPriceFor(priced, nights);
  const callOnly = nights > 0 && needsCall(priced, nights);
  const clash = useMemo(
    () => nights > 0 && booked.some((b) => checkIn < b.checkOut && b.checkIn < checkOut),
    [booked, checkIn, checkOut, nights]
  );
  const maxGuests = (isResidence ? room?.maxGuests : property.maxGuests) || property.maxGuests || 10;
  useEffect(() => { setGuests((g) => String(Math.min(Number(g) || 1, maxGuests))); }, [maxGuests]);

  const total = priced && nights > 0 ? priceForStay(priced, checkIn, nights, dayPrices) : 0;
  const pickDates = ({ checkIn: from, checkOut: to }) => {
    setCheckIn(from);
    setCheckOut(to);
    setError('');
  };
  const dayLabel = (day) => (day
    ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))
    : '—');

  const submit = async (e) => {
    e.preventDefault();
    if (!currentUser) return onOpenAuth();
    if (nights < 1) return setError(t('stay.errors.BAD_DATES'));
    if (isResidence && !room) return setError(t('stay.errors.UNIT_REQUIRED'));
    if (clash) return setError(t('stay.errors.DATES_TAKEN'));
    if (callOnly) return;
    setSending(true);
    setError('');
    try {
      const res = await bookingsApi.create(property.id, { checkIn, checkOut, guests: Number(guests), phone, message, lang, ...(room && { unitId: room.id }) });
      setSent(res.data);
    } catch (err) {
      setError(err.code && t(`stay.errors.${err.code}`) !== `stay.errors.${err.code}` ? t(`stay.errors.${err.code}`) : err.message);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="bg-white p-5 rounded-2xl border border-emerald-200 flex flex-col gap-3 text-sm">
        <CheckCircle2 className="w-8 h-8 text-emerald-600" aria-hidden="true" />
        <strong className="text-base text-[#0d3d45]">{t('stay.sentTitle')}</strong>
        {room && <span className="text-stone-600">{room.name}</span>}
        <p className="text-stone-600 leading-relaxed">{sent.total > 0 ? t('stay.sentBody', t('stay.nights', sent.nights), formatPrice(sent.total)) : t('stay.sentBodyNoPrice', t('stay.nights', sent.nights))}</p>
        {property.checkInTime && <p className="text-stone-500 text-xs">{t('stay.checkInFrom', property.checkInTime)}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="bg-white p-5 rounded-2xl border border-[#d9e3e2] shadow-xs flex flex-col gap-4">
      <div>
        <span className="text-[10px] font-semibold text-stone-400 tracking-wider block">{t('stay.priceLabel')}</span>
        <strong className="text-2xl font-mono font-bold text-[#0d3d45]">{room ? formatPrice(room.basePrice, 'STAY') : localized.displayPrice}</strong>
      </div>

      <div className="grid grid-cols-2 rounded-xl border border-[#d9e3e2] overflow-hidden text-xs">
        <div className={`p-2.5 ${checkIn && !checkOut ? '' : 'bg-[#f4f8f8]'}`}>
          <span className="block font-semibold text-stone-500">{t('stay.checkIn')}</span>
          <strong className="text-sm text-[#0d3d45]">{dayLabel(checkIn)}</strong>
        </div>
        <div className={`p-2.5 border-s border-[#d9e3e2] ${checkIn && !checkOut ? 'bg-[#f4f8f8]' : ''}`}>
          <span className="block font-semibold text-stone-500">{t('stay.checkOut')}</span>
          <strong className="text-sm text-[#0d3d45]">{dayLabel(checkOut)}</strong>
        </div>
      </div>

      <StayCalendar booked={booked} today={today} checkIn={checkIn} checkOut={checkOut} onChange={pickDates} />

      {isResidence && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-semibold text-stone-600 mb-1">{nights > 0 ? t('stay.roomChoose') : t('stay.roomsTitle')}</legend>
          {nights < 1 && <p className="text-[11px] text-stone-500">{t('stay.roomsPickDates')}</p>}
          {!roomsLoading && rooms.length === 0 && nights > 0 && (
            <p role="status" className="p-3 rounded-xl bg-[#f4f8f8] text-sm text-[#0d3d45]">{t('stay.roomsNoneFree')}</p>
          )}
          {rooms.map((u) => {
            const on = u.id === unitId;
            const photo = u.images?.find((i) => isImageMedia(i.url))?.url || property.images?.[0]?.url;
            return (
              <label key={u.id} className={`flex items-center gap-3 p-2 rounded-xl border cursor-pointer transition-colors ${on ? 'border-[#c2412a] bg-[#fdf4f1]' : 'border-[#d9e3e2] hover:border-[#0d3d45]/40'}`}>
                <input type="radio" name={`room-${property.id}`} value={u.id} checked={on} onChange={() => { setUnitId(u.id); setError(''); }} className="sr-only" />
                {photo
                  ? <img src={resolveMediaUrl(photo)} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" loading="lazy" />
                  : <span className="w-14 h-14 rounded-lg bg-[#f4f8f8] grid place-items-center shrink-0"><BedDouble className="w-5 h-5 text-[#0d3d45]" aria-hidden="true" /></span>}
                <span className="flex-1 min-w-0 flex flex-col">
                  <strong className="text-sm text-[#0d3d45] truncate">{u.name}</strong>
                  <span className="text-[11px] text-stone-500 leading-snug">
                    {[t(`stay.unitKind.${u.kind}`), t('stay.roomGuests', u.maxGuests), u.bedrooms ? t('stay.roomBedrooms', u.bedrooms) : null].filter(Boolean).join(' · ')}
                  </span>
                  <span className="text-xs font-mono font-bold text-[#0d3d45] mt-0.5">{formatPrice(u.basePrice, 'STAY')}</span>
                  {cleanPricingRule(u.pricingRule)?.longStayNights && (
                    <span className="text-[11px] text-emerald-800">{t('stay.longStay', formatPrice(u.pricingRule.longStayPrice), u.pricingRule.longStayNights)}</span>
                  )}
                </span>
                <span aria-hidden="true" className={`w-4 h-4 rounded-full border-2 shrink-0 ${on ? 'border-[#c2412a] bg-[#c2412a] shadow-[inset_0_0_0_2px_white]' : 'border-stone-300'}`} />
              </label>
            );
          })}
        </fieldset>
      )}

      <label className="text-xs font-semibold text-stone-600">
        <span className="inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5" aria-hidden="true" />{t('stay.guests')}</span>
        <select value={guests} onChange={(e) => setGuests(e.target.value)} className={`${FIELD} mt-1 cursor-pointer`}>
          {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{t('stay.guestCount', n)}</option>)}
        </select>
      </label>

      <label className="text-xs font-semibold text-stone-600">
        {t('stay.phone')}
        <input type="tel" required inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="06 00 00 00 00" dir="ltr" className={`${FIELD} mt-1 text-start`} />
      </label>

      <label className="text-xs font-semibold text-stone-600">
        {t('stay.message')}
        <textarea rows={2} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} className={`${FIELD} mt-1`} />
      </label>

      {nights > 0 && !clash && !callOnly && (!isResidence || room) && !(total > 0) && (
        <p className="p-3 rounded-xl bg-[#f4f8f8] text-sm text-[#0d3d45]">{t('stay.nights', nights)} • {t('stay.priceOnRequest')}</p>
      )}
      {callOnly && !clash && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex flex-col gap-2">
          <p>{t('stay.callToBook', nights)}</p>
          <div className="flex flex-wrap gap-2">
            <a href="tel:+212760159454" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0d3d45] text-white text-xs font-bold"><Phone className="w-3.5 h-3.5" aria-hidden="true" /><span dir="ltr">0760159454</span></a>
            <a href={`https://wa.me/212760159454?text=${encodeURIComponent(`${property.title}${room ? ` · ${room.name}` : ''} · ${checkIn} → ${checkOut}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-3 py-1.5 rounded-full bg-white border border-amber-300 text-xs font-bold text-amber-950">WhatsApp</a>
          </div>
        </div>
      )}
      {nights > 0 && !clash && !callOnly && total > 0 && (
        <dl className="p-3 rounded-xl bg-[#f4f8f8] text-sm text-[#0d3d45] flex flex-col gap-1.5">
          {nightsByPrice(priced, checkIn, nights, dayPrices).map((g) => (
            <div key={g.price} className="flex items-center justify-between gap-3">
              <dt>{formatPrice(g.price)} × {t('stay.nights', g.nights)}{g.price === nightly && nightly < priced.basePrice ? <span className="block text-[11px] text-emerald-800">{t('stay.longStayApplied')}</span> : null}</dt>
              <dd className="font-mono">{formatPrice(g.price * g.nights)}</dd>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[#d9e3e2] font-bold">
            <dt>{t('stay.total')}</dt>
            <dd className="font-mono">{formatPrice(total)}</dd>
          </div>
        </dl>
      )}

      {(error || clash) && <p role="alert" className="text-sm text-rose-700">{error || t('stay.errors.DATES_TAKEN')}</p>}

      <button type="submit" disabled={sending || callOnly} className="w-full py-3 px-4 rounded-xl bg-[#c2412a] hover:bg-[#a33421] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer">
        {sending ? t('stay.sending') : currentUser ? t('stay.request') : t('stay.signInToBook')}
      </button>
      <p className="text-[11px] text-stone-500 text-center leading-relaxed">{t('stay.noPayment')}</p>

    </form>
  );
}

export default BookingBox;
