import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { X, Check, RefreshCw, CalendarCheck, Phone, Mail } from 'lucide-react';
import { bookingsApi } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import { listingCover } from '../lib/listingPhoto';

const DAY = 86400000;
const nightsOf = (b) => Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / DAY);

const STATUS_STYLE = {
  PENDING: 'bg-amber-50 text-amber-900 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DECLINED: 'bg-rose-50 text-rose-800 border-rose-200',
  CANCELLED: 'bg-stone-100 text-stone-600 border-stone-200'
};

/** The owner of a place sees the booking requests for it, and answers them himself. */
export function OwnerBookingsModal({ onClose, onShowToast }) {
  const { t, isRtl } = useLanguage();
  const locale = isRtl ? 'ar-MA' : 'fr-FR';
  const day = (iso) => new Date(iso).toLocaleDateString(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  const money = (n) => `${new Intl.NumberFormat(locale).format(n || 0)} MAD`;

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notes, setNotes] = useState({});
  const [errors, setErrors] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await bookingsApi.getReceived();
      setBookings(data || []);
      setLoadError('');
    } catch (err) {
      setLoadError(/auth|401/i.test(String(err?.message)) ? t('ownerBookings.sessionExpired') : t('ownerBookings.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const update = async (booking, status) => {
    setErrors((e) => ({ ...e, [booking.id]: '' }));
    setBusyId(booking.id);
    try {
      await bookingsApi.updateStatus(booking.id, status, notes[booking.id]);
      await load();
      if (status !== booking.status) onShowToast?.(t(`ownerBookings.status${status}`));
    } catch (err) {
      const message = err?.code === 'DATES_TAKEN' ? t('ownerBookings.datesTaken') : t('ownerBookings.failed');
      setErrors((e) => ({ ...e, [booking.id]: message }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-[#f4f7f6] rounded-3xl shadow-2xl border border-[#d9e3e2] p-5 sm:p-7 my-auto"
        role="dialog"
        aria-label={t('ownerBookings.title')}
      >
        <button
          onClick={onClose}
          className={`absolute top-4 ${isRtl ? 'left-4' : 'right-4'} p-2 rounded-full text-stone-500 hover:text-stone-800 hover:bg-stone-200 transition-colors cursor-pointer`}
          aria-label={t('ownerBookings.close')}
        >
          <X className="w-5 h-5" />
        </button>

        <span className="text-[11px] font-bold tracking-wider text-[#c2412a] block mb-1">
          {t('ownerBookings.menu')}
        </span>
        <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0d3d45] mb-2 pe-10">
          {t('ownerBookings.title')}
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-5">
          {t('ownerBookings.intro')}
        </p>

        {loading && (
          <div className="flex items-center justify-center gap-3 py-14 text-stone-500 text-sm">
            <RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" />
            {t('ownerBookings.loading')}
          </div>
        )}

        {loadError && !loading && (
          <p role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
            {loadError}
          </p>
        )}

        {!loading && !loadError && bookings.length === 0 && (
          <div className="bg-white border border-[#d9e3e2] rounded-2xl p-10 text-center text-stone-500">
            <CalendarCheck className="w-10 h-10 mx-auto mb-3 stroke-1 text-[#c2412a]" />
            <p className="text-sm font-medium text-stone-700">{t('ownerBookings.empty')}</p>
            <p className="text-xs mt-1">{t('ownerBookings.emptyHint')}</p>
          </div>
        )}

        <div className="space-y-4">
          {bookings.map((b) => {
            const cover = listingCover(b.listing || {});
            const busy = busyId === b.id;
            return (
              <div key={b.id} className="bg-white border border-[#d9e3e2] rounded-2xl p-4 sm:p-5">
                <div className="flex gap-3 sm:gap-4 items-start">
                  {cover?.kind === 'photo' && (
                    <img src={cover.src} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-lg font-bold text-[#c2412a]" dir="ltr">{money(b.total)}</span>
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLE[b.status] || STATUS_STYLE.PENDING}`}>
                        {t(`ownerBookings.status${b.status}`)}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-stone-800 mb-2 truncate">
                      {b.listing?.title} {b.listing?.city ? `— ${b.listing.city}` : ''}{b.unit ? ` · ${b.unit.name}` : ''}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-700 mb-2">
                      <span><strong>{t('ownerBookings.arrival')}</strong> {day(b.checkIn)}</span>
                      <span><strong>{t('ownerBookings.departure')}</strong> {day(b.checkOut)}</span>
                      <span dir="ltr">{nightsOf(b)} {t('ownerBookings.nights')} · {b.guests} {t('ownerBookings.guests')}</span>
                    </div>
                    {b.message && (
                      <p className="bg-[#f9fbfa] border-s-2 border-[#c2412a] rounded-e-xl p-2.5 my-2 text-xs text-stone-700 italic leading-relaxed">
                        {b.message}
                      </p>
                    )}

                    <div className="text-xs text-stone-700 mb-3 space-y-1">
                      <p className="font-semibold text-stone-800">{t('ownerBookings.guest')} · {b.guest?.name}</p>
                      {(b.phone || b.guest?.phone) && (
                        <a href={`tel:${b.phone || b.guest.phone}`} className="flex items-center gap-1.5 text-[#0d3d45] hover:underline" dir="ltr">
                          <Phone className="w-3.5 h-3.5" /> {b.phone || b.guest.phone}
                        </a>
                      )}
                      {b.guest?.email && (
                        <a href={`mailto:${b.guest.email}`} className="flex items-center gap-1.5 text-[#0d3d45] hover:underline" dir="ltr">
                          <Mail className="w-3.5 h-3.5" /> {b.guest.email}
                        </a>
                      )}
                    </div>

                    <textarea
                      value={notes[b.id] !== undefined ? notes[b.id] : (b.ownerNote || '')}
                      onChange={(e) => setNotes((n) => ({ ...n, [b.id]: e.target.value }))}
                      placeholder={t('ownerBookings.notePlaceholder')}
                      rows={2}
                      className="w-full bg-[#f9fbfa] border border-[#d9e3e2] rounded-xl p-2.5 text-xs text-stone-800 focus:outline-none focus:border-[#c2412a] mb-3"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      {b.status !== 'CONFIRMED' && (
                        <button
                          type="button" disabled={busy} onClick={() => update(b, 'CONFIRMED')}
                          className="px-3 py-1.5 rounded-full bg-[#0d3d45] text-white text-xs font-semibold hover:bg-stone-800 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5" /> {t('ownerBookings.confirm')}
                        </button>
                      )}
                      {b.status === 'PENDING' && (
                        <button
                          type="button" disabled={busy} onClick={() => update(b, 'DECLINED')}
                          className="px-3 py-1.5 rounded-full bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                        >
                          {t('ownerBookings.decline')}
                        </button>
                      )}
                      {b.status === 'CONFIRMED' && (
                        <button
                          type="button" disabled={busy} onClick={() => update(b, 'CANCELLED')}
                          className="px-3 py-1.5 rounded-full bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                        >
                          {t('ownerBookings.cancel')}
                        </button>
                      )}
                      {b.status !== 'PENDING' && (
                        <button
                          type="button" disabled={busy} onClick={() => update(b, 'PENDING')}
                          className="px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-stone-700 text-xs font-medium hover:bg-stone-200 disabled:opacity-50 cursor-pointer"
                        >
                          {t('ownerBookings.reopen')}
                        </button>
                      )}
                      <button
                        type="button" disabled={busy} onClick={() => update(b, b.status)}
                        className="px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-stone-700 text-xs font-medium hover:bg-stone-200 disabled:opacity-50 cursor-pointer"
                      >
                        {t('ownerBookings.saveNote')}
                      </button>
                    </div>
                    {errors[b.id] && <p role="alert" className="mt-2 text-xs text-rose-700">{errors[b.id]}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

export default OwnerBookingsModal;
