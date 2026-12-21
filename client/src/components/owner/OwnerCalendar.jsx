import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ownerApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { CARD, FIELD, Loading, LoadError, nightsOf, STATUS_STYLE, useFormat } from './shared';

const addMonths = (ym, n) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
const thisMonth = () => new Date().toISOString().slice(0, 7);

/** Every room the owner can look at: the units of a residence, or a whole place without units */
export function roomChoices(places, scope) {
  return places
    .filter((p) => !scope.listingId || p.id === scope.listingId)
    .flatMap((p) => (p.units.length
      ? p.units.filter((u) => !scope.unitId || u.id === scope.unitId).map((u) => ({ key: `u${u.id}`, unitId: u.id, label: `${p.title} · ${u.name}` }))
      : [{ key: `l${p.id}`, listingId: p.id, label: p.title }]));
}

/** A month of one room: confirmed nights in leather brown, pending ones in amber */
export function OwnerCalendar({ places, scope }) {
  const { t, isRtl } = useLanguage();
  const { day, monthName } = useFormat();
  const rooms = useMemo(() => roomChoices(places, scope), [places, scope]);
  const [roomKey, setRoomKey] = useState(rooms[0]?.key);
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const room = rooms.find((r) => r.key === roomKey) || rooms[0];

  useEffect(() => { if (!rooms.some((r) => r.key === roomKey)) setRoomKey(rooms[0]?.key); }, [rooms, roomKey]);

  const load = useCallback(async () => {
    if (!room) return;
    setError(false);
    setData(null);
    try {
      setData((await ownerApi.calendar({ unitId: room.unitId, listingId: room.listingId, month })).data);
    } catch {
      setError(true);
    }
  }, [room, month]);
  useEffect(() => { load(); }, [load]);

  const days = useMemo(() => {
    const first = new Date(`${month}-01T00:00:00Z`);
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
    return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  }, [month]);
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => day(`2024-01-0${i + 1}`, { weekday: 'narrow' })), [day]);
  const stayOn = (d) => data?.bookings.find((b) => b.checkIn <= d && d < b.checkOut);
  const today = new Date().toISOString().slice(0, 10);

  if (!room) return <p className={`${CARD} p-8 text-center text-sm text-stone-500`}>{t('owner.noPlaces')}</p>;
  const Prev = isRtl ? ChevronRight : ChevronLeft;
  const Next = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex-1 min-w-48">
          <span className="sr-only">{t('owner.room')}</span>
          <select value={room.key} onChange={(e) => setRoomKey(e.target.value)} className={`${FIELD} w-full cursor-pointer`}>
            {rooms.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label={t('owner.prevMonth')} className="p-2 rounded-full hover:bg-white cursor-pointer"><Prev className="w-5 h-5" /></button>
          <strong className="min-w-36 text-center text-sm text-[#2a211c] capitalize">{monthName(month)}</strong>
          <button type="button" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label={t('owner.nextMonth')} className="p-2 rounded-full hover:bg-white cursor-pointer"><Next className="w-5 h-5" /></button>
        </div>
      </div>

      {error && <LoadError onRetry={load} />}
      {!error && !data && <Loading />}
      {data && (
        <>
          <div className={`${CARD} p-3 sm:p-4`}>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-stone-500 mb-1" aria-hidden="true">
              {weekdays.map((w, i) => <span key={i}>{w}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((d, i) => {
                if (!d) return <span key={`x${i}`} />;
                const stay = stayOn(d);
                const starts = stay && stay.checkIn === d;
                const tone = !stay ? 'bg-[#f3ece2] text-stone-600' : stay.status === 'CONFIRMED' ? 'bg-[#8c4824] text-white' : 'bg-amber-200 text-amber-950';
                return (
                  <div key={d} title={stay ? `${stay.guestName} · ${t(`ownerBookings.status${stay.status}`)}` : undefined}
                    className={`min-h-12 sm:min-h-16 rounded-lg p-1 text-start flex flex-col ${tone} ${d === today ? 'ring-2 ring-[#9a4f28]' : ''}`}>
                    <span className="text-[11px] font-bold tabular-nums">{Number(d.slice(8))}</span>
                    {starts && <span className="text-[10px] leading-tight truncate">{stay.guestName.split(' ')[0]}</span>}
                  </div>
                );
              })}
            </div>
            <div className="flex gap-4 mt-3 text-[11px] text-stone-600">
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#8c4824]" aria-hidden="true" />{t('owner.legendConfirmed')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-200" aria-hidden="true" />{t('owner.legendPending')}</span>
            </div>
          </div>

          {data.bookings.length === 0
            ? <p className="text-sm text-stone-500">{t('owner.monthEmpty')}</p>
            : (
              <ul className="flex flex-col gap-2">
                {data.bookings.map((b) => (
                  <li key={b.id} className={`${CARD} p-3 flex flex-wrap items-center gap-2 text-xs`}>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLE[b.status]}`}>{t(`ownerBookings.status${b.status}`)}</span>
                    <strong className="text-[#2a211c]">{b.guestName}</strong>
                    <span className="text-stone-600">{day(b.checkIn)} → {day(b.checkOut)} · {nightsOf(b)} {t('ownerBookings.nights')} · {b.guests} {t('ownerBookings.guests')}</span>
                    {room.listingId && b.room && b.room !== room.label && <span className="text-stone-500">· {b.room}</span>}
                  </li>
                ))}
              </ul>
            )}
        </>
      )}
    </div>
  );
}
