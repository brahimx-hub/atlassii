import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BedDouble, CalendarClock, ClipboardCheck, LogIn, LogOut, Star, Users } from 'lucide-react';
import { ownerApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { Belt, StitchChart, StitchedBar } from '../dash/Leather';
import { CARD, Loading, LoadError, SectionTitle, STATUS_STYLE, useFormat } from './shared';

/** One line of thread, a point per month; the numbers are also in a table */
function RevenueChart({ data }) {
  const { t, lang } = useLanguage();
  const { money, monthName } = useFormat();
  const compact = (n) => new Intl.NumberFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  const rows = data.months.map((m) => ({
    key: m.month, value: m.revenue, tick: monthName(m.month, lang === 'ar' ? 'short' : 'narrow'), title: monthName(m.month),
    text: `${money(m.revenue)} · ${m.stays} ${t('owner.stays').toLowerCase()}`
  }));

  return (
    <section className="lx-tan lx-stitch rounded-2xl p-5 sm:p-6 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm text-[#f7e4cd]">{t('owner.chartTitle')}</h2>
          <p className="text-3xl sm:text-4xl font-display font-semibold tabular-nums mt-1">{money(data.total)}</p>
        </div>
        {data.best && <p className="text-xs text-[#f7e4cd] sm:text-end">{t('owner.bestMonth')}<strong className="block text-sm text-white">{monthName(data.best.month)}</strong></p>}
      </div>
      <StitchChart rows={rows} axis={compact} label={t('owner.chartTitle')} />
      <details className="mt-3 text-xs relative z-10">
        <summary className="cursor-pointer font-semibold py-1">{t('owner.chartTable')}</summary>
        <table className="mt-2 w-full text-start">
          <thead><tr className="text-[#f7e4cd]"><th className="text-start font-medium py-1">{t('owner.month')}</th><th className="text-end font-medium">{t('owner.revenue')}</th><th className="text-end font-medium">{t('owner.staysCol')}</th></tr></thead>
          <tbody>
            {data.months.map((m) => (
              <tr key={m.month} className="border-t border-white/20"><td className="py-1">{monthName(m.month)}</td><td className="text-end tabular-nums">{money(m.revenue)}</td><td className="text-end tabular-nums">{m.stays}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="mt-2 text-xs text-[#f7e4cd]">{t('owner.revenueNote')}</p>
    </section>
  );
}

function Tile({ label, value, hint, icon: Icon }) {
  return (
    <div className={`${CARD} p-4 flex flex-col gap-1`}>
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">{Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}{label}</span>
      <strong className="text-2xl font-bold text-[#2a211c] tabular-nums">{value}</strong>
      {hint && <span className="text-[11px] text-stone-600">{hint}</span>}
    </div>
  );
}

function PeopleList({ title, icon: Icon, items }) {
  const { t } = useLanguage();
  return (
    <div>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 mb-1.5"><Icon className="w-3.5 h-3.5" aria-hidden="true" />{title} <span className="text-[#2a211c] tabular-nums">{items.length}</span></span>
      {items.length === 0
        ? <p className="text-xs text-stone-400">{t('owner.none')}</p>
        : (
          <ul className="space-y-1">
            {items.map((x) => <li key={x.bookingId} className="text-xs text-stone-700"><strong className="text-[#2a211c]">{x.room}</strong> · {x.guestName} · {x.guests} {t('ownerBookings.guests')}</li>)}
          </ul>
        )}
    </div>
  );
}

export function OwnerOverview({ scope, onOpenTab, onPickPlace }) {
  const { t, localizeListing } = useLanguage();
  const { money, day, number } = useFormat();
  const [data, setData] = useState(null);
  const [revenue, setRevenue] = useState(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setError(false);
    try {
      const [o, r] = await Promise.all([ownerApi.overview(scope), ownerApi.revenue(scope)]);
      setData(o.data);
      setRevenue(r.data);
    } catch {
      setError(true);
    }
  }, [scope]);
  useEffect(() => { setData(null); load(); }, [load]);

  const dismiss = async (bookingId) => {
    setBusy(bookingId);
    try {
      await ownerApi.dismissInspection(bookingId);
      setData((d) => ({ ...d, inspections: d.inspections.filter((x) => x.bookingId !== bookingId) }));
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };

  if (error) return <LoadError onRetry={load} />;
  if (!data || !revenue) return <Loading />;

  const change = data.revenue.changePct;
  const occupancyRooms = data.occupancy.rooms;

  return (
    <div className="flex flex-col gap-5">
      {data.inspections.length > 0 && (
        <section aria-label={t('owner.inspectTitle')} className="flex flex-col gap-2">
          {data.inspections.map((x) => (
            <div key={x.bookingId} className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
              <ClipboardCheck className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-40">
                <strong className="block text-sm text-amber-950">{t('owner.inspect', x.room)}</strong>
                <span className="text-xs text-amber-900">{t('owner.inspectSince', day(x.checkOut, { day: 'numeric', month: 'long' }))}</span>
              </div>
              <button type="button" disabled={busy === x.bookingId} onClick={() => dismiss(x.bookingId)} className="px-3 py-1.5 rounded-full bg-white border border-amber-300 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50 cursor-pointer">
                {t('owner.inspectDone')}
              </button>
            </div>
          ))}
        </section>
      )}

      {data.problems.length > 0 && (
        <section className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
          <strong className="flex items-center gap-2 text-sm text-rose-900 mb-2"><AlertTriangle className="w-4 h-4" aria-hidden="true" />{t('owner.problemsTitle')} · {data.problems.length}</strong>
          <ul className="space-y-1.5 mb-2">
            {data.problems.map((p) => <li key={p.reviewId} className="text-xs text-rose-950"><strong>{p.room}</strong> · {p.issueText}</li>)}
          </ul>
          <button type="button" onClick={() => onOpenTab('reviews')} className="text-xs font-semibold text-rose-900 underline cursor-pointer">{t('owner.problemHint')}</button>
        </section>
      )}

      <RevenueChart data={revenue} />
      <Belt label={t('owner.occupancy')} pct={data.occupancy.pct} value={`${number(data.occupancy.pct)} %`} hint={t('owner.nightsBooked', data.occupancy.bookedNights)} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile
          label={t('owner.revenueMonth')}
          value={money(data.revenue.thisMonth)}
          hint={change == null ? t('owner.noCompare') : (
            <span className={`inline-flex items-center gap-0.5 ${change >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>
              {change >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" /> : <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />}
              {t('owner.vsLastMonth', change)}
            </span>
          )}
        />
        <button type="button" onClick={() => onOpenTab('bookings')} className="text-start cursor-pointer">
          <Tile label={t('owner.pendingTitle')} icon={CalendarClock} value={number(data.bookings.pending)} hint={data.bookings.pending ? t('owner.pendingHint') : null} />
        </button>
        <Tile label={t('owner.inHouse')} icon={BedDouble} value={number(data.today.inHouse.length)} hint={`${t('owner.arrivals')} ${number(data.today.arrivals.length)} · ${t('owner.departures')} ${number(data.today.departures.length)}`} />
        <Tile
          label={t('owner.reviewsMonth')}
          icon={Star}
          value={number(data.reviews.thisMonth)}
          hint={data.reviews.average != null ? `${t('owner.avgRating')} ${number(data.reviews.average, 2)} / 5` : null}
        />
      </div>

      {data.places.length > 1 && (
        <section className={`${CARD} p-4 sm:p-5`}>
          <SectionTitle aside={<span className="text-xs text-stone-500">{t('owner.placesHint')}</span>}>{t('owner.placesTitle', data.places.length)}</SectionTitle>
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {data.places.map((x) => (
              <li key={x.listingId}>
                <button type="button" onClick={() => onPickPlace(x.listingId)} className="w-full h-full text-start p-3.5 rounded-xl border border-[#e0d6c9] hover:border-[#2a211c] hover:bg-[#f3ece2] cursor-pointer flex flex-col gap-2">
                  <span className="flex items-start justify-between gap-2">
                    <strong className="text-sm text-[#2a211c] leading-snug">{localizeListing({ title: x.title, i18n: x.i18n }).title}</strong>
                    {x.openProblems > 0 && <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-900"><AlertTriangle className="w-3 h-3" aria-hidden="true" />{x.openProblems}</span>}
                  </span>
                  <span className="text-xl font-bold text-[#2a211c]">{money(x.revenueThisMonth)}</span>
                  <span className="grid grid-cols-3 gap-2 text-[11px] text-stone-600">
                    <span><strong className="block text-sm text-stone-900">{number(x.occupancyPct)} %</strong>{t('owner.occupancy')}</span>
                    <span><strong className="block text-sm text-stone-900">{number(x.pending)}</strong>{t('owner.pendingShort')}</span>
                    <span><strong className="block text-sm text-stone-900">{number(x.inHouse)}</strong>{t('owner.inHouse')}</span>
                  </span>
                  <span className="text-[11px] text-stone-500">{t('stay.roomsCount', x.rooms)}{x.arrivalsToday ? ` · ${t('owner.arrivals')} ${number(x.arrivalsToday)}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`${CARD} p-4 sm:p-5`}>
        <SectionTitle aside={<span className="text-xs text-stone-500">{day(data.today.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>}>{t('owner.today')}</SectionTitle>
        <div className="grid sm:grid-cols-3 gap-4">
          <PeopleList title={t('owner.arrivals')} icon={LogIn} items={data.today.arrivals} />
          <PeopleList title={t('owner.departures')} icon={LogOut} items={data.today.departures} />
          <PeopleList title={t('owner.inHouse')} icon={Users} items={data.today.inHouse} />
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-5">
        <section className={`${CARD} p-4 sm:p-5`}>
          <SectionTitle>{t('owner.roomsTable')}</SectionTitle>
          <div className="flex flex-col gap-3.5">
            {occupancyRooms.map((r) => (
              <StitchedBar key={r.key} label={r.name} share={r.occupancyPct / 100} value={`${number(r.occupancyPct)} %`}
                hint={r.averageNightlyRate == null ? t('owner.nightsBooked', r.bookedNights) : `${t('owner.avgRate')} ${money(r.averageNightlyRate)}`} />
            ))}
          </div>
          <p className="mt-3 text-[11px] text-stone-500">{t('owner.occupancyNote')}</p>
        </section>

        <div className="flex flex-col gap-5">
          <section className={`${CARD} p-4 sm:p-5`}>
            <SectionTitle>{t('owner.guestsTitle')}</SectionTitle>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div><dt className="text-stone-500">{t('owner.stays')}</dt><dd className="text-lg font-bold text-[#2a211c] tabular-nums">{number(data.guests.stays)}</dd></div>
              <div><dt className="text-stone-500">{t('owner.guestsCount')}</dt><dd className="text-lg font-bold text-[#2a211c] tabular-nums">{number(data.guests.guests)}</dd></div>
              <div><dt className="text-stone-500">{t('owner.avgNights')}</dt><dd className="text-lg font-bold text-[#2a211c] tabular-nums">{data.guests.averageNights == null ? '—' : `${number(data.guests.averageNights, 1)} ${t('owner.nightsUnit')}`}</dd></div>
              <div><dt className="text-stone-500">{t('owner.avgGuests')}</dt><dd className="text-lg font-bold text-[#2a211c] tabular-nums">{data.guests.averageGuests == null ? '—' : number(data.guests.averageGuests, 1)}</dd></div>
            </dl>
          </section>
          <section className={`${CARD} p-4 sm:p-5`}>
            <SectionTitle>{t('owner.statusTitle')}</SectionTitle>
            <ul className="flex flex-wrap gap-2">
              {Object.entries(data.bookings.byStatus).map(([status, n]) => (
                <li key={status} className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${STATUS_STYLE[status]}`}>
                  {t(`ownerBookings.status${status}`)} · <span className="tabular-nums">{number(n)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
