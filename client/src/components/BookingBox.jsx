import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Users } from 'lucide-react';
import { bookingsApi } from '../lib/api';
import { useLanguage } from '../lib/i18n';

const DAY = 86400000;
// Dates as the visitor's calendar shows them, YYYY-MM-DD
const localDay = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const nightsBetween = (from, to) => (from && to ? Math.round((Date.parse(to) - Date.parse(from)) / DAY) : 0);

export const SEARCH_KEY = 'atlassi-stay-search';
const savedSearch = () => {
  try { return JSON.parse(sessionStorage.getItem(SEARCH_KEY)) || {}; } catch { return {}; }
};

const FIELD = 'w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2.5 text-sm text-[#0d3d45] focus:outline-none focus:ring-2 focus:ring-[#c2412a]/40';

/** Asks for a stay: dates, guests and a phone number. The team confirms it by hand. */
export function BookingBox({ property, currentUser, onOpenAuth }) {
  const { t, lang, formatPrice, localizeListing } = useLanguage();
  const localized = localizeListing(property);
  const today = localDay();
  const [initial] = useState(savedSearch);
  const startOk = initial.checkIn >= today && initial.checkOut > initial.checkIn;
  const [checkIn, setCheckIn] = useState(startOk ? initial.checkIn : '');
  const [checkOut, setCheckOut] = useState(startOk ? initial.checkOut : '');
  const [guests, setGuests] = useState(String(Math.min(Number(initial.guests) || 1, property.maxGuests || 10)));
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [message, setMessage] = useState('');
  const [booked, setBooked] = useState([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);

  useEffect(() => {
    bookingsApi.booked(property.id).then((res) => setBooked(res.data || [])).catch(() => {});
  }, [property.id]);

  const nights = nightsBetween(checkIn, checkOut);
  const clash = useMemo(
    () => nights > 0 && booked.some((b) => checkIn < b.checkOut && b.checkIn < checkOut),
    [booked, checkIn, checkOut, nights]
  );
  const maxGuests = property.maxGuests || 10;

  const pickArrival = (value) => {
    setCheckIn(value);
    if (value && (!checkOut || checkOut <= value)) setCheckOut(addDays(value, 1));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!currentUser) return onOpenAuth();
    if (nights < 1) return setError(t('stay.errors.BAD_DATES'));
    if (clash) return setError(t('stay.errors.DATES_TAKEN'));
    setSending(true);
    setError('');
    try {
      const res = await bookingsApi.create(property.id, { checkIn, checkOut, guests: Number(guests), phone, message, lang });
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
        <p className="text-stone-600 leading-relaxed">{t('stay.sentBody', t('stay.nights', sent.nights), formatPrice(sent.total))}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="bg-white p-5 rounded-2xl border border-[#d9e3e2] shadow-xs flex flex-col gap-4">
      <div>
        <span className="text-[10px] font-semibold text-stone-400 tracking-wider block">{t('stay.priceLabel')}</span>
        <strong className="text-2xl font-mono font-bold text-[#0d3d45]">{localized.displayPrice}</strong>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-semibold text-stone-600">
          {t('stay.checkIn')}
          <input type="date" required min={today} value={checkIn} onChange={(e) => pickArrival(e.target.value)} className={`${FIELD} mt-1`} />
        </label>
        <label className="text-xs font-semibold text-stone-600">
          {t('stay.checkOut')}
          <input type="date" required min={checkIn ? addDays(checkIn, 1) : addDays(today, 1)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className={`${FIELD} mt-1`} />
        </label>
      </div>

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

      {nights > 0 && !clash && (
        <p className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#ddebeb] text-sm text-[#0d3d45]">
          <span>{t('stay.nights', nights)} × {formatPrice(property.price)}</span>
          <strong className="font-mono">{formatPrice(nights * property.price)}</strong>
        </p>
      )}

      {(error || clash) && <p role="alert" className="text-sm text-rose-700">{error || t('stay.errors.DATES_TAKEN')}</p>}

      <button type="submit" disabled={sending} className="w-full py-3 px-4 rounded-xl bg-[#c2412a] hover:bg-[#a33421] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer">
        {sending ? t('stay.sending') : currentUser ? t('stay.request') : t('stay.signInToBook')}
      </button>
      <p className="text-[11px] text-stone-500 text-center leading-relaxed">{t('stay.noPayment')}</p>

      {booked.length > 0 && (
        <div className="text-xs text-stone-600">
          <span className="font-semibold inline-flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />{t('stay.bookedTitle')}</span>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {booked.map((b) => (
              <li key={b.checkIn} dir="ltr" className="px-2 py-1 rounded-lg bg-stone-100 font-mono">{b.checkIn.slice(5)} → {b.checkOut.slice(5)}</li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}

export default BookingBox;
