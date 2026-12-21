import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { boardApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../../lib/mediaUrl';
import { FIELD, Loading, LoadError, useFormat } from '../owner/shared';
import { Toast } from '../Toast';
import { BoardPanel } from './BoardPanel';
import { BOARD_WORDS } from './boardWords';
import { addDays, daysBetween, runsOf } from './boardDays';
import './board.css';

const WIDE = window.matchMedia('(min-width: 64rem)');
const useWide = () => useSyncExternalStore((cb) => { WIDE.addEventListener('change', cb); return () => WIDE.removeEventListener('change', cb); }, () => WIDE.matches);
const STEP = 7; // columns are drawn a week at a time while scrolling

const Thumb = ({ room }) => (
  <span className="cb-thumb">
    {isImageMedia(room.cover) && <img src={resolveMediaUrl(room.cover)} alt="" loading="lazy" />}
    <i data-state={!room.active ? 'off' : room.feeds.some((f) => f.error) ? 'warn' : 'on'} />
  </span>
);

/** One apartment: a cell per night, and a bar per stay or closed period */
const Row = memo(function Row({ room, title, days, first, last, today, sel, tabDay, w, locale, money, dayLabel, statusName, onRoom, onStay }) {
  const offset = (d) => daysBetween(days[0], d);
  const { bars, covered } = useMemo(() => {
    const stays = [...room.bookings].sort((a, b) => (a.status === b.status ? 0 : a.status === 'CONFIRMED' ? -1 : 1));
    const placed = [];
    for (const b of stays) {
      const over = placed.filter((p) => p.checkIn < b.checkOut && b.checkIn < p.checkOut);
      placed.push({ ...b, lane: over.some((p) => p.lane === 0) ? 1 : 0 });
    }
    // Two requests for the same nights share the height of the row
    const split = (b) => placed.some((p) => p.id !== b.id && p.lane !== b.lane && p.checkIn < b.checkOut && b.checkIn < p.checkOut);
    const nights = new Set();
    for (const b of placed) for (let d = b.checkIn; d < b.checkOut; d = addDays(d, 1)) nights.add(d);
    const free = Object.entries(room.closed).filter(([d]) => !nights.has(d));
    const closed = [
      ...runsOf(free.filter(([, c]) => c.feedId).map(([d, c]) => [d, room.feeds.find((f) => f.id === c.feedId)?.name || w.otherSite])).map((r) => ({ ...r, kind: 'feed' })),
      ...runsOf(free.filter(([, c]) => !c.feedId).map(([d, c]) => [d, c.note || w.closed])).map((r) => ({ ...r, kind: 'hand' }))
    ];
    return { bars: [...closed, ...placed.map((b) => ({ kind: b.status, from: b.checkIn, to: b.checkOut, stay: b, half: split(b) ? b.lane + 1 : 0 }))], covered: nights };
  }, [room, w]);

  const plain = (n) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n);
  return (
    <div className="cb-row" role="row">
      <button type="button" className="cb-side" role="rowheader" onClick={() => onRoom(room.key)}>
        <Thumb room={room} />
        <span className="min-w-0"><strong>{room.name || title}</strong>{room.name && <small>{title}</small>}</span>
      </button>
      {days.slice(first, last).map((d, i) => {
        const style = { '--i': first + i };
        const night = room.closed[d];
        if (d < today) return <span key={d} role="gridcell" className="cb-cell" data-past="" style={style} />;
        if (covered.has(d)) return <span key={d} role="gridcell" className="cb-cell" style={style} />;
        const price = room.prices[d] ?? room.basePrice;
        const on = sel && sel.from <= d && d <= sel.to;
        return (
          <button key={d} type="button" role="gridcell" className="cb-cell" style={style} data-k={room.key} data-d={d} tabIndex={d === tabDay ? 0 : -1}
            data-closed={night ? '' : undefined} data-own={room.prices[d] ? '' : undefined} data-on={on ? (sel.from === sel.to ? 'one' : d === sel.from ? 'start' : d === sel.to ? 'end' : 'mid') : undefined}
            aria-selected={Boolean(on)} aria-label={`${room.name || title}, ${dayLabel(d)}, ${night ? w.closed : price ? money(price) : w.noPrice}`}>
            {price ? <>{plain(price)} <small>{w.dh}</small></> : '—'}
          </button>
        );
      })}
      {bars.filter((b) => offset(b.to) > first && offset(b.from) < last).map((b) => {
        const start = Math.max(offset(b.from), 0);
        const style = { '--i': start, '--n': offset(b.to) - start };
        if (!b.stay) return <span key={`${b.kind}${b.from}`} className="cb-bar" data-kind={b.kind} style={style}><span>{b.label}</span></span>;
        return (
          <button key={b.stay.id} type="button" className="cb-bar" data-kind={b.kind} data-half={b.half || undefined} data-past={b.to <= today ? '' : undefined} style={style} onClick={() => onStay(room.key, b.stay.id)}
            aria-label={`${b.stay.guestName}, ${dayLabel(b.from)} – ${dayLabel(b.to)}, ${statusName(b.kind)}`}>
            <span><b>{b.stay.guestName.split(' ')[0]}</b>{b.stay.total > 0 && ` ${money(b.stay.total)}`}{style['--n'] > 2 && <em> · {statusName(b.kind)}</em>}</span>
          </button>
        );
      })}
    </div>
  );
});

/**
 * Every apartment on one calendar, a line each: prices, stays, and nights closed here or on another site.
 * The team sees every stay and sets the prices; an owner (`owner`) sees their own and opens or closes nights.
 */
export function CalendarBoard({ owner = false, token, scope }) {
  const { t, lang, isRtl, localizeListing } = useLanguage();
  const { locale, day, monthName, money } = useFormat();
  const w = BOARD_WORDS[lang] || BOARD_WORDS.fr;
  const wide = useWide();
  const col = wide ? 84 : 66;
  const side = wide ? 236 : 104;
  const client = useMemo(() => boardApi(owner, token), [owner, token]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');
  const [panel, setPanel] = useState(null); // { type: 'nights' | 'stay' | 'room', key, … }
  const [toast, setToast] = useState(null);
  const [first, setFirst] = useState(0); // first column in sight, by weeks
  const [month, setMonth] = useState('');
  const scroller = useRef(null);
  const drag = useRef(null);
  const placed = useRef(false);

  const load = useCallback(async () => {
    try {
      setData((await client.load()).data);
      setError(false);
    } catch {
      setError(true);
    }
  }, [client]);
  useEffect(() => {
    let live = true;
    client.load().then((res) => live && setData(res.data)).catch(() => live && setError(true));
    return () => { live = false; };
  }, [client]);
  // Back on the page after a call or another app: the newest bookings
  useEffect(() => {
    const onShow = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [load]);

  const say = useCallback((type, message) => setToast({ type, message, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const days = useMemo(() => (data ? Array.from({ length: daysBetween(data.from, data.to) }, (_, i) => addDays(data.from, i)) : []), [data?.from, data?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const months = useMemo(() => [...new Set(days.map((d) => d.slice(0, 7)))], [days]);
  const titleOf = useCallback((room) => localizeListing(room.place).title, [localizeListing]);
  const rooms = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.rooms || []).filter((r) => (!scope?.unitId || r.unitId === scope.unitId) && (!scope?.listingId || r.listingId === scope.listingId)
      && (!needle || `${r.name || ''} ${titleOf(r)}`.toLowerCase().includes(needle)));
  }, [data, scope, q, titleOf]);

  const goTo = useCallback((d, behavior = 'smooth') => {
    const el = scroller.current;
    if (!el) return;
    const x = Math.max(daysBetween(days[0], d), 0) * col;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Right to left, the scroll goes below zero
    el.scrollTo({ left: getComputedStyle(el).direction === 'rtl' ? -x : x, behavior: calm ? 'instant' : behavior });
  }, [days, col]);
  const onScroll = useCallback(() => {
    const at = Math.min(Math.round(Math.abs(scroller.current.scrollLeft) / col), days.length - 1);
    setFirst(Math.floor(at / STEP) * STEP);
    setMonth(days[at].slice(0, 7));
  }, [col, days]);
  const page = (n) => {
    const el = scroller.current;
    const at = Math.round(Math.abs(el.scrollLeft) / col);
    const step = Math.max(Math.floor((el.clientWidth - side) / col) - 1, 1);
    goTo(days[Math.min(Math.max(at + n * step, 0), days.length - 1)]);
  };
  // Opens on today, with yesterday still in sight on a computer
  const today = data?.today;
  useEffect(() => {
    if (!today || placed.current === `${col}${isRtl}`) return undefined;
    // After the page has turned to the new language's direction
    const timer = setTimeout(() => {
      placed.current = `${col}${isRtl}`;
      goTo(addDays(today, wide ? -1 : 0), 'instant');
      onScroll();
    });
    return () => clearTimeout(timer);
  });

  const onRoom = useCallback((key) => setPanel({ type: 'room', key }), []);
  const onStay = useCallback((key, id) => setPanel({ type: 'stay', key, id }), []);
  const statusName = useCallback((s) => t(`ownerBookings.status${s}`), [t]);

  // A tap picks a night, a second tap further on picks the last one; with a mouse, the nights can also be dragged
  const cellOf = (e) => e.target.closest?.('button[data-d]')?.dataset;
  const pick = (key, d) => setPanel((p) => {
    if (p?.type !== 'nights' || p.key !== key || p.from !== p.to) return { type: 'nights', key, from: d, to: d };
    if (d === p.from) return null;
    return { ...p, from: d < p.from ? d : p.from, to: d < p.from ? p.from : d };
  });
  const onPointerDown = (e) => {
    const c = cellOf(e);
    drag.current = c && e.pointerType === 'mouse' && e.button === 0 ? { key: c.k, day: c.d, moved: false } : null;
  };
  const onPointerOver = (e) => {
    const from = drag.current;
    if (!from || !(e.buttons & 1)) return;
    const c = cellOf(e);
    if (!c || c.k !== from.key || (c.d === from.day && !from.moved)) return;
    from.moved = true;
    setPanel({ type: 'nights', key: c.k, from: c.d < from.day ? c.d : from.day, to: c.d < from.day ? from.day : c.d });
  };
  const onClick = (e) => {
    const c = cellOf(e);
    if (c && !drag.current?.moved) pick(c.k, c.d);
    drag.current = null;
  };
  const onKeyDown = (e) => {
    const c = cellOf(e);
    const move = { ArrowLeft: isRtl ? 1 : -1, ArrowRight: isRtl ? -1 : 1 }[e.key];
    const line = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!c || (!move && !line)) return;
    e.preventDefault();
    const cells = [...scroller.current.querySelectorAll('button[data-d]')];
    const target = move
      ? cells.filter((x) => x.dataset.k === c.k && (move > 0 ? x.dataset.d > c.d : x.dataset.d < c.d)).at(move > 0 ? 0 : -1)
      : cells.find((x) => x.dataset.d === c.d && x.dataset.k === rooms[rooms.findIndex((r) => r.key === c.k) + line]?.key);
    target?.focus();
  };

  // On a phone the sheet covers the bottom of the page: the line being edited moves above it
  const panelKey = panel?.key;
  useEffect(() => {
    if (!panelKey || wide) return;
    const row = scroller.current?.querySelector(`[data-row="${panelKey}"]`);
    const top = row?.getBoundingClientRect().top;
    if (top != null && (top > window.innerHeight * 0.4 || top < 60)) window.scrollBy({ top: top - window.innerHeight * 0.25, behavior: 'smooth' });
  }, [panelKey, wide]);
  useEffect(() => {
    if (!panel) return undefined;
    const onKey = (e) => e.key === 'Escape' && setPanel(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel]);

  const dayLabel = useCallback((d) => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`)), [locale]);
  const cash = useCallback((n) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n)} ${w.dh}`, [locale, w]);

  if (!data) return error ? <LoadError onRetry={load} /> : <Loading />;

  const from = Math.max(first - STEP, 0);
  const until = Math.min(first + STEP * 2 + Math.ceil(Math.max(window.innerWidth, 1) / col), days.length);
  const tabDay = days[first] > data.today ? days[first] : data.today;
  const open = panel && data.rooms.find((r) => r.key === panel.key);
  const Prev = isRtl ? ChevronRight : ChevronLeft;
  const Next = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="flex flex-col gap-3" data-board-open={Boolean(open)}>
      <div className="flex flex-wrap items-center gap-2">
        <select value={month} onChange={(e) => goTo(e.target.value === data.today.slice(0, 7) ? data.today : `${e.target.value}-01`)} aria-label={t('owner.month')} className={`${FIELD} cursor-pointer font-semibold first-letter:uppercase`}>
          {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
        <button type="button" className="dx-btn-soft !min-h-10" onClick={() => goTo(data.today)}>{t('owner.today')}</button>
        {data.rooms.length > 5 && (
          <label className="relative flex-1 min-w-40 max-w-xs">
            <span className="sr-only">{w.search}</span>
            <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-stone-500" aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={w.search} className={`${FIELD} w-full ps-9`} />
          </label>
        )}
      </div>
      {error && <LoadError onRetry={load} />}

      <div className="cb-wrap">
        <div className="dx-card cb-card" style={{ '--col': `${col}px`, '--side': `${side}px` }}>
          <button type="button" className="cb-page" data-dir="prev" onClick={() => page(-1)} aria-label={w.earlier}><Prev className="w-5 h-5" /></button>
          <button type="button" className="cb-page" data-dir="next" onClick={() => page(1)} aria-label={w.later}><Next className="w-5 h-5" /></button>
          <div ref={scroller} className="cb-scroll" onScroll={onScroll} onPointerDown={onPointerDown} onPointerOver={onPointerOver} onClick={onClick} onKeyDown={onKeyDown}>
            <div className="cb-canvas" role="grid" aria-label={t('owner.tabs.calendar')} style={{ '--days': days.length }}>
              <div className="cb-head" role="row">
                <div className="cb-corner" role="columnheader">{w.count(rooms.length)}</div>
                {months.map((m) => {
                  const start = Math.max(daysBetween(days[0], `${m}-01`), 0);
                  const count = days.filter((d) => d.startsWith(m)).length;
                  return start < until && start + count > from ? <div key={m} className="cb-month" style={{ '--i': start, '--n': count }}><span>{monthName(m)}</span></div> : null;
                })}
                {days.slice(from, until).map((d, i) => (
                  <div key={d} role="columnheader" className="cb-day" style={{ '--i': from + i }} aria-current={d === data.today ? 'date' : undefined}>
                    <span>{day(d, { weekday: 'narrow' })}<b>{Number(d.slice(8))}</b></span>
                  </div>
                ))}
              </div>
              {rooms.map((r) => (
                <div key={r.key} data-row={r.key} role="presentation">
                  <Row room={r} title={titleOf(r)} days={days} first={from} last={until} today={data.today} sel={panel?.type === 'nights' && panel.key === r.key ? panel : null}
                    tabDay={tabDay} w={w} locale={locale} money={cash} dayLabel={dayLabel} statusName={statusName} onRoom={onRoom} onStay={onStay} />
                </div>
              ))}
              {!rooms.length && <p className="cb-none">{w.none}</p>}
            </div>
          </div>
        </div>
        {open && (
          <BoardPanel key={`${panel.type}${panel.key}${panel.id || ''}`} panel={panel} setPanel={setPanel} room={open} data={data} setData={setData} title={titleOf(open)}
            owner={owner} client={client} reload={load} say={say} w={w} cash={cash} money={money} Thumb={Thumb} />
        )}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#3f5552]">
        {[['CONFIRMED', t('owner.legendConfirmed')], ['PENDING', t('owner.legendPending')], ['hand', w.closed], ['feed', w.otherSite]].map(([kind, name]) => (
          <li key={kind} className="inline-flex items-center gap-1.5"><i className="cb-key" data-kind={kind} aria-hidden="true" />{name}</li>
        ))}
      </ul>
      {!open && <p className="text-xs text-[#3f5552]">{w.hint}</p>}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default CalendarBoard;
