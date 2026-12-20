import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BedDouble, CalendarClock, ClipboardCheck, LogIn, LogOut, Star, Users } from 'lucide-react';
import { ownerApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { CARD, Loading, LoadError, SectionTitle, STATUS_STYLE, useFormat } from './shared';

/** One bar per month: a single series in the site's teal, a tooltip on hover or focus, and a table for screen readers */
function RevenueChart({ data }) {
  const { t } = useLanguage();
  const { money, monthName, number } = useFormat();
  const [active, setActive] = useState(null);
  const max = Math.max(...data.months.map((m) => m.revenue), 1);
  const shown = active ?? data.months.findIndex((m) => m.month === data.best?.month);

  return (
    <div className={`${CARD} p-4 sm:p-5`}>
      <SectionTitle aside={data.best && <span className="text-xs text-stone-600">{t('owner.bestMonth')} · <strong className="text-[#0d3d45]">{monthName(data.best.month)}</strong></span>}>
        {t('owner.chartTitle')}
      </SectionTitle>
      <div className="h-6 text-xs text-stone-700" aria-live="polite">
        {shown >= 0 && data.months[shown] && (
          <span><strong className="text-[#0d3d45]">{monthName(data.months[shown].month)}</strong> · {money(data.months[shown].revenue)} · {data.months[shown].stays} {t('owner.stays').toLowerCase()}</span>
        )}
      </div>
      <div className="relative h-40 flex items-end gap-1 sm:gap-2 border-b border-stone-300" onMouseLeave={() => setActive(null)}>
        {/* recessive gridline at the top value */}
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-stone-200" aria-hidden="true" />
        <span className="absolute -top-0.5 end-0 -translate-y-full text-[10px] text-stone-500" dir="ltr">{number(max)}</span>
        {data.months.map((m, i) => (
          <button
            key={m.month}
            type="button"
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            aria-label={`${monthName(m.month)} : ${money(m.revenue)}`}
            className="group relative flex-1 h-full flex items-end cursor-default focus:outline-none"
          >
            <span
              className={`w-full max-w-7 mx-auto rounded-t-[4px] transition-colors ${i === shown ? 'bg-[#0d3d45]' : 'bg-[#0d3d45]/55 group-hover:bg-[#0d3d45]'} group-focus-visible:ring-2 group-focus-visible:ring-[#c2412a]`}
              style={{ height: m.revenue ? `${Math.max(2, (m.revenue / max) * 100)}%` : '2px' }}
            />
          </button>
        ))}
      </div>
      <div className="flex gap-1 sm:gap-2 mt-1.5" aria-hidden="true">
        {data.months.map((m) => <span key={m.month} className="flex-1 text-center text-[10px] text-stone-500 truncate">{monthName(m.month, 'narrow')}</span>)}
      </div>
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer text-[#0d3d45] font-semibold">{t('owner.chartTable')}</summary>
        <table className="mt-2 w-full text-start">
          <thead><tr className="text-stone-500"><th className="text-start font-medium py-1">{t('owner.month')}</th><th className="text-end font-medium">{t('owner.revenue')}</th><th className="text-end font-medium">{t('owner.staysCol')}</th></tr></thead>
          <tbody>
            {data.months.map((m) => (
              <tr key={m.month} className="border-t border-stone-100"><td className="py-1">{monthName(m.month)}</td><td className="text-end tabular-nums">{money(m.revenue)}</td><td className="text-end tabular-nums">{m.stays}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="mt-3 text-[11px] text-stone-500">{t('owner.revenueNote')} {t('owner.revenueTotal')} : <strong className="text-stone-700">{money(data.total)}</strong></p>
    </div>
  );
}

function Tile({ label, value, hint, icon: Icon }) {
  return (
    <div className={`${CARD} p-4 flex flex-col gap-1`}>
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">{Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}{label}</span>
      <strong className="text-2xl font-bold text-[#0d3d45] tabular-nums">{value}</strong>
      {hint && <span className="text-[11px] text-stone-600">{hint}</span>}
    </div>
  );
}

function PeopleList({ title, icon: Icon, items }) {
  const { t } = useLanguage();
  return (
    <div>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 mb-1.5"><Icon className="w-3.5 h-3.5" aria-hidden="true" />{title} <span className="text-[#0d3d45] tabular-nums">{items.length}</span></span>
      {items.length === 0
        ? <p className="text-xs text-stone-400">{t('owner.none')}</p>
        : (
          <ul className="space-y-1">
            {items.map((x) => <li key={x.bookingId} className="text-xs text-stone-700"><strong className="text-[#0d3d45]">{x.room}</strong> · {x.guestName} · {x.guests} {t('ownerBookings.guests')}</li>)}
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
        <Tile label={t('owner.occupancy')} icon={BedDouble} value={`${number(data.occupancy.pct)} %`} hint={t('owner.nightsBooked', data.occupancy.bookedNights)} />
        <Tile
          label={t('owner.reviewsMonth')}
          icon={Star}
          value={number(data.reviews.thisMonth)}
          hint={data.reviews.average != null ? `${t('owner.avgRating')} ${number(data.reviews.average, 2)} / 5` : null}
        />
      </div>
      <p className="-mt-2 text-[11px] text-stone-500">{t('owner.revenueNote')}</p>

      {data.places.length > 1 && (
        <section className={`${CARD} p-4 sm:p-5`}>
          <SectionTitle aside={<span className="text-xs text-stone-500">{t('owner.placesHint')}</span>}>{t('owner.placesTitle', data.places.length)}</SectionTitle>
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {data.places.map((x) => (
              <li key={x.listingId}>
                <button type="button" onClick={() => onPickPlace(x.listingId)} className="w-full h-full text-start p-3.5 rounded-xl border border-[#d9e3e2] hover:border-[#0d3d45] hover:bg-[#f4f7f6] cursor-pointer flex flex-col gap-2">
                  <span className="flex items-start justify-between gap-2">
                    <strong className="text-sm text-[#0d3d45] leading-snug">{localizeListing({ title: x.title, i18n: x.i18n }).title}</strong>
                    {x.openProblems > 0 && <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-900"><AlertTriangle className="w-3 h-3" aria-hidden="true" />{x.openProblems}</span>}
                  </span>
                  <span className="text-xl font-bold text-[#0d3d45]">{money(x.revenueThisMonth)}</span>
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

      <RevenueChart data={revenue} />

      <div className="grid lg:grid-cols-2 gap-5">
        <section className={`${CARD} p-4 sm:p-5`}>
          <SectionTitle>{t('owner.roomsTable')}</SectionTitle>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-stone-500"><th className="text-start font-medium pb-2">{t('owner.room')}</th><th className="text-end font-medium pb-2">{t('owner.occupancy')}</th><th className="text-end font-medium pb-2">{t('owner.avgRate')}</th></tr>
            </thead>
            <tbody>
              {occupancyRooms.map((r) => (
                <tr key={r.key} className="border-t border-stone-100">
                  <td className="py-2">
                    <strong className="text-[#0d3d45]">{r.name}</strong>
                    <span className="block text-[11px] text-stone-500">{t('owner.nightsBooked', r.bookedNights)}</span>
                  </td>
                  <td className="py-2 text-end">
                    <span className="inline-flex items-center gap-2">
                      <span className="hidden sm:block w-16 h-1.5 rounded-full bg-stone-100 overflow-hidden" aria-hidden="true">
                        <span className="block h-full rounded-full bg-[#0d3d45]" style={{ width: `${Math.min(100, r.occupancyPct)}%` }} />
                      </span>
                      <span className="tabular-nums">{number(r.occupancyPct)} %</span>
                    </span>
                  </td>
                  <td className="py-2 text-end tabular-nums">{r.averageNightlyRate == null ? '—' : money(r.averageNightlyRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-stone-500">{t('owner.occupancyNote')}</p>
        </section>

        <div className="flex flex-col gap-5">
          <section className={`${CARD} p-4 sm:p-5`}>
            <SectionTitle>{t('owner.guestsTitle')}</SectionTitle>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div><dt className="text-stone-500">{t('owner.stays')}</dt><dd className="text-lg font-bold text-[#0d3d45] tabular-nums">{number(data.guests.stays)}</dd></div>
              <div><dt className="text-stone-500">{t('owner.guestsCount')}</dt><dd className="text-lg font-bold text-[#0d3d45] tabular-nums">{number(data.guests.guests)}</dd></div>
              <div><dt className="text-stone-500">{t('owner.avgNights')}</dt><dd className="text-lg font-bold text-[#0d3d45] tabular-nums">{data.guests.averageNights == null ? '—' : `${number(data.guests.averageNights, 1)} ${t('owner.nightsUnit')}`}</dd></div>
              <div><dt className="text-stone-500">{t('owner.avgGuests')}</dt><dd className="text-lg font-bold text-[#0d3d45] tabular-nums">{data.guests.averageGuests == null ? '—' : number(data.guests.averageGuests, 1)}</dd></div>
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
