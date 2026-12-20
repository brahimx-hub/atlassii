import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Download, Mail, Phone, Search } from 'lucide-react';
import { bookingsApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { CARD, FIELD, Loading, LoadError, nightsOf, STATUS_STYLE, useFormat } from './shared';

const STATUSES = ['PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED'];

/** Builds a spreadsheet file (semicolons and a BOM, so Excel in French opens it cleanly) */
function downloadCsv(rows, name) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = `\ufeff${rows.map((r) => r.map(cell).join(';')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Every booking on the owner's places: filter, search, sort, export, and answer them */
export function OwnerBookings({ scope, onShowToast }) {
  const { t } = useLanguage();
  const { day, money } = useFormat();
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState(false);
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('arrival');
  const [notes, setNotes] = useState({});
  const [errors, setErrors] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setError(false);
    try {
      setBookings((await bookingsApi.getReceived()).data || []);
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const inScope = useMemo(() => (bookings || []).filter((b) => (!scope.listingId || b.listingId === scope.listingId) && (!scope.unitId || b.unitId === scope.unitId)), [bookings, scope]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = inScope.filter((b) => (status === 'ALL' || b.status === status)
      && (!needle || [b.guest?.name, b.guest?.email, b.phone, b.guest?.phone, b.unit?.name].some((v) => String(v || '').toLowerCase().includes(needle))));
    const by = {
      arrival: (a, b) => new Date(a.checkIn) - new Date(b.checkIn),
      arrivalDesc: (a, b) => new Date(b.checkIn) - new Date(a.checkIn),
      created: (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    }[sort];
    return [...list].sort(by);
  }, [inScope, status, q, sort]);

  const update = async (booking, next) => {
    setErrors((e) => ({ ...e, [booking.id]: '' }));
    setBusyId(booking.id);
    try {
      await bookingsApi.updateStatus(booking.id, next, notes[booking.id]);
      await load();
      if (next !== booking.status) onShowToast?.({ type: 'success', message: t(`ownerBookings.status${next}`) });
    } catch (err) {
      setErrors((e) => ({ ...e, [booking.id]: err?.code === 'DATES_TAKEN' ? t('ownerBookings.datesTaken') : t('ownerBookings.failed') }));
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => downloadCsv([
    ['N°', 'Statut', 'Établissement', 'Chambre', 'Arrivée', 'Départ', 'Nuits', 'Personnes', 'Total (MAD)', 'Client', 'Téléphone', 'E-mail', 'Note'],
    ...shown.map((b) => [b.id, t(`ownerBookings.status${b.status}`), b.listing?.title, b.unit?.name, String(b.checkIn).slice(0, 10), String(b.checkOut).slice(0, 10), nightsOf(b), b.guests, b.total, b.guest?.name, b.phone || b.guest?.phone, b.guest?.email, b.ownerNote])
  ], `reservations-${new Date().toISOString().slice(0, 10)}.csv`);

  if (error) return <LoadError onRetry={load} />;
  if (!bookings) return <Loading />;

  const count = (s) => inScope.filter((b) => s === 'ALL' || b.status === s).length;
  const btn = 'px-3 py-1.5 rounded-full text-xs font-semibold disabled:opacity-50 cursor-pointer';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Statut">
        {['ALL', ...STATUSES].map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ${status === s ? 'bg-[#0d3d45] text-white border-[#0d3d45]' : 'bg-white text-stone-700 border-[#d9e3e2] hover:border-[#0d3d45]/40'}`}>
            {s === 'ALL' ? t('owner.filterAll') : t(`ownerBookings.status${s}`)} <span className="tabular-nums opacity-75">{count(s)}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className="relative flex-1 min-w-48">
          <span className="sr-only">{t('owner.search')}</span>
          <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-stone-400" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('owner.search')} className={`${FIELD} w-full ps-9`} />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${FIELD} cursor-pointer`} aria-label="Tri">
          <option value="arrival">{t('owner.sortArrival')}</option>
          <option value="arrivalDesc">{t('owner.sortArrivalDesc')}</option>
          <option value="created">{t('owner.sortNew')}</option>
        </select>
        <button type="button" onClick={exportCsv} disabled={!shown.length} className={`${FIELD} inline-flex items-center gap-1.5 font-semibold cursor-pointer disabled:opacity-50`}>
          <Download className="w-4 h-4" aria-hidden="true" />{t('owner.exportCsv')}
        </button>
      </div>
      <p className="text-xs text-stone-500" aria-live="polite">{t('owner.results', shown.length)}</p>

      {shown.length === 0 && (
        <div className={`${CARD} p-10 text-center text-sm text-stone-500`}>{bookings.length ? t('owner.none') : t('ownerBookings.empty')}</div>
      )}

      {shown.map((b) => {
        const busy = busyId === b.id;
        return (
          <article key={b.id} className={`${CARD} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-lg font-bold text-[#c2412a] tabular-nums">{money(b.total)}</span>
              <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLE[b.status] || STATUS_STYLE.PENDING}`}>{t(`ownerBookings.status${b.status}`)}</span>
            </div>
            <p className="text-xs font-semibold text-stone-800 mb-2">{b.listing?.title}{b.unit ? ` · ${b.unit.name}` : ''}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-700 mb-2">
              <span><strong>{t('ownerBookings.arrival')}</strong> {day(b.checkIn, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span><strong>{t('ownerBookings.departure')}</strong> {day(b.checkOut, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span>{nightsOf(b)} {t('ownerBookings.nights')} · {b.guests} {t('ownerBookings.guests')}</span>
            </div>
            {b.message && <p className="bg-[#f9fbfa] border-s-2 border-[#c2412a] rounded-e-xl p-2.5 my-2 text-xs text-stone-700 italic">{b.message}</p>}
            <div className="text-xs text-stone-700 mb-3 flex flex-wrap gap-x-4 gap-y-1">
              <span className="font-semibold text-stone-800">{b.guest?.name}</span>
              {(b.phone || b.guest?.phone) && <a href={`tel:${b.phone || b.guest.phone}`} className="inline-flex items-center gap-1 text-[#0d3d45] hover:underline" dir="ltr"><Phone className="w-3.5 h-3.5" />{b.phone || b.guest.phone}</a>}
              {b.guest?.email && <a href={`mailto:${b.guest.email}`} className="inline-flex items-center gap-1 text-[#0d3d45] hover:underline" dir="ltr"><Mail className="w-3.5 h-3.5" />{b.guest.email}</a>}
            </div>
            <textarea
              value={notes[b.id] !== undefined ? notes[b.id] : (b.ownerNote || '')}
              onChange={(e) => setNotes((n) => ({ ...n, [b.id]: e.target.value }))}
              placeholder={t('ownerBookings.notePlaceholder')}
              aria-label={t('ownerBookings.note')}
              rows={2}
              className="w-full bg-[#f9fbfa] border border-[#d9e3e2] rounded-xl p-2.5 text-xs text-stone-800 focus:outline-none focus:border-[#c2412a] mb-3"
            />
            <div className="flex flex-wrap items-center gap-2">
              {b.status !== 'CONFIRMED' && <button type="button" disabled={busy} onClick={() => update(b, 'CONFIRMED')} className={`${btn} bg-[#0d3d45] text-white hover:bg-stone-800 inline-flex items-center gap-1.5`}><Check className="w-3.5 h-3.5" />{t('ownerBookings.confirm')}</button>}
              {b.status === 'PENDING' && <button type="button" disabled={busy} onClick={() => update(b, 'DECLINED')} className={`${btn} bg-white border border-rose-200 text-rose-700 hover:bg-rose-50`}>{t('ownerBookings.decline')}</button>}
              {b.status === 'CONFIRMED' && <button type="button" disabled={busy} onClick={() => update(b, 'CANCELLED')} className={`${btn} bg-white border border-rose-200 text-rose-700 hover:bg-rose-50`}>{t('ownerBookings.cancel')}</button>}
              {b.status !== 'PENDING' && <button type="button" disabled={busy} onClick={() => update(b, 'PENDING')} className={`${btn} bg-stone-100 border border-stone-200 text-stone-700 hover:bg-stone-200`}>{t('ownerBookings.reopen')}</button>}
              <button type="button" disabled={busy} onClick={() => update(b, b.status)} className={`${btn} bg-stone-100 border border-stone-200 text-stone-700 hover:bg-stone-200`}>{t('ownerBookings.saveNote')}</button>
            </div>
            {errors[b.id] && <p role="alert" className="mt-2 text-xs text-rose-700">{errors[b.id]}</p>}
          </article>
        );
      })}
    </div>
  );
}
