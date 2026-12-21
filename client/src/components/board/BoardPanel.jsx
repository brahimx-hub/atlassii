import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, Lock, LockOpen, MessageCircle, Phone, RefreshCw, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { nightsOf, STATUS_STYLE, useFormat } from '../owner/shared';
import { addDays, daysFrom } from './boardDays';

const INPUT = 'w-full min-w-0 border rounded-xl px-3 min-h-11 text-sm';
const LABEL = 'flex flex-col gap-1 text-xs font-semibold text-[#3f5552] min-w-0';

/** The side panel (a sheet at the bottom on a phone): the nights picked, a stay, or an apartment */
export function BoardPanel(props) {
  const { panel, setPanel, room, title, w, Thumb } = props;
  const { t } = useLanguage();
  const box = useRef(null);
  // The keyboard goes to the panel, except while nights are still being picked in the calendar
  useEffect(() => { if (panel.type !== 'nights') box.current?.focus({ preventScroll: true }); }, [panel.type]);
  const Body = { nights: NightsPanel, stay: StayPanel, room: RoomPanel }[panel.type];
  return (
    <section ref={box} tabIndex={-1} role="dialog" aria-label={room.name || title} className="dx-card cb-panel">
      <header className="flex items-center gap-3">
        <Thumb room={room} />
        <span className="flex-1 min-w-0">
          <strong className="block text-base font-semibold truncate">{room.name || title}</strong>
          {room.name && <span className="block text-xs text-[#3f5552] truncate">{title}</span>}
        </span>
        <button type="button" onClick={() => setPanel(null)} aria-label={t('modal.close')} className="cb-close"><X className="w-5 h-5" aria-hidden="true" /></button>
      </header>
      <Body {...props} w={w} />
    </section>
  );
}

/* ─── Nights picked: open, close, price ──────────────────────────────────────── */
function NightsPanel({ panel, setPanel, room, data, setData, owner, client, reload, say, w, cash }) {
  const { day } = useFormat();
  const { from, to } = panel;
  const [note, setNote] = useState('');
  const [price, setPrice] = useState('');
  const [also, setAlso] = useState([]);
  const [busy, setBusy] = useState(false);
  const nights = daysFrom(from, to);
  const last = addDays(data.to, -1);
  const mates = data.rooms.filter((r) => r.listingId === room.listingId && r.unitId && r.key !== room.key);
  const chosen = [room, ...mates.filter((r) => also.includes(r.key))];

  const stayOn = (r, d) => r.bookings.some((b) => b.status === 'CONFIRMED' && b.checkIn <= d && d < b.checkOut);
  const all = chosen.flatMap((r) => nights.filter((d) => !stayOn(r, d)).map((d) => r.closed[d]));
  const byHand = all.some((c) => c?.hand);
  const canClose = all.some((c) => !c?.hand);
  const feedNames = [...new Set(nights.map((d) => room.closed[d]?.feedId).filter(Boolean).map((id) => room.feeds.find((f) => f.id === id)?.name || w.otherSite))];
  const notes = [...new Set(nights.map((d) => room.closed[d]?.note).filter(Boolean))];
  const own = chosen.some((r) => nights.some((d) => r.prices[d]));
  const prices = nights.map((d) => room.prices[d] ?? room.basePrice);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];

  const setDates = (a, b) => { if (a && b && a >= data.today && b <= last) setPanel({ ...panel, from: a <= b ? a : b, to: a <= b ? b : a }); };

  /** The change shows at once; the server's answer follows */
  const send = async (change, patch, done) => {
    setBusy(true);
    const keys = chosen.map((r) => r.key);
    setData((old) => ({
      ...old,
      rooms: old.rooms.map((r) => {
        if (!keys.includes(r.key)) return r;
        const next = { ...r, closed: { ...r.closed }, prices: { ...r.prices } };
        nights.forEach((d) => patch(next, d, stayOn(r, d)));
        return next;
      })
    }));
    try {
      const { data: result } = await client.nights(room.listingId, { unitIds: chosen.map((r) => r.unitId), from, to: addDays(to, 1), ...change });
      say(result.elsewhere ? 'info' : 'success', result.elsewhere ? w.stillElsewhere : result.skipped ? w.skipped : done);
      setPanel(null);
    } catch (err) {
      say('error', w.errors[err.code] || w.failed);
      setBusy(false);
    }
    reload();
  };
  const close = () => send({ closed: true, note }, (r, d, taken) => { if (!taken) r.closed[d] = { ...r.closed[d], hand: true, note: note.trim() }; }, w.closedDone);
  const open = () => send({ closed: false }, (r, d) => {
    if (r.closed[d]?.feedId) r.closed[d] = { feedId: r.closed[d].feedId };
    else delete r.closed[d];
  }, w.openDone);
  const savePrice = (value) => send({ price: value }, (r, d) => { if (value === null) delete r.prices[d]; else r.prices[d] = value; }, w.priceDone);

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>{w.from}<input type="date" value={from} min={data.today} max={last} onChange={(e) => setDates(e.target.value, e.target.value > to ? e.target.value : to)} className={INPUT} /></label>
        <label className={LABEL}>{w.to}<input type="date" value={to} min={from} max={last} onChange={(e) => setDates(from, e.target.value)} className={INPUT} /></label>
      </div>
      <p className="text-sm" aria-live="polite"><strong>{from === to ? day(from, { weekday: 'long', day: 'numeric', month: 'long' }) : `${day(from)} – ${day(to)}`}</strong> · {w.nights(nights.length)}{from === to && <span className="block text-xs text-[#3f5552] mt-0.5">{w.pickEnd}</span>}</p>
      {feedNames.length > 0 && <p className="cb-note">{w.takenOn(feedNames.join(', '))}</p>}
      {notes.length > 0 && <p className="cb-note">{notes.join(' · ')}</p>}

      {canClose && (
        <label className={LABEL}>{w.note}<input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder={w.notePlaceholder} className={INPUT} /></label>
      )}
      <div className="flex flex-wrap gap-2">
        {canClose && <button type="button" disabled={busy} onClick={close} className="dx-btn flex-1 !min-h-11"><Lock className="w-4 h-4" aria-hidden="true" />{w.close}</button>}
        {byHand && <button type="button" disabled={busy} onClick={open} className="dx-btn-soft flex-1 !min-h-11"><LockOpen className="w-4 h-4" aria-hidden="true" />{w.open}</button>}
      </div>

      <div className="border-t border-[#e3ebea] pt-3 flex flex-col gap-2">
        <p className="flex items-baseline justify-between gap-3 text-sm"><span>{w.price}</span><strong className="tabular-nums">{!high ? w.noPrice : low === high ? cash(low) : `${cash(low)} – ${cash(high)}`}</strong></p>
        {owner ? <p className="text-xs text-[#3f5552]">{w.priceByTeam}</p> : (
          <>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (Number(price) >= 1) savePrice(Math.round(Number(price))); }}>
              <input type="number" inputMode="numeric" min="1" max="1000000" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder={String(high || '')} aria-label={w.newPrice} className={INPUT} />
              <button type="submit" disabled={busy} className="dx-btn-call !min-h-11 shrink-0">{w.savePrice}</button>
            </form>
            {own && <button type="button" disabled={busy} onClick={() => savePrice(null)} className="dx-btn-soft self-start">{w.usualPrice}</button>}
          </>
        )}
      </div>

      {mates.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold min-h-8">{w.also}{also.length > 0 && ` (${also.length})`}</summary>
          <div className="flex flex-wrap gap-2 mt-2">
            {mates.map((r) => {
              const on = also.includes(r.key);
              return <button key={r.key} type="button" aria-pressed={on} onClick={() => setAlso(on ? also.filter((k) => k !== r.key) : [...also, r.key])} className={on ? 'dx-btn' : 'dx-btn-soft'}>{on && <Check className="w-3.5 h-3.5" aria-hidden="true" />}{r.name}</button>;
            })}
          </div>
        </details>
      )}
    </>
  );
}

/* ─── A stay or a request ────────────────────────────────────────────────────── */
function StayPanel({ panel, setPanel, room, client, reload, say, w, money }) {
  const { t } = useLanguage();
  const { day } = useFormat();
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const b = room.bookings.find((x) => x.id === panel.id);
  if (!b) return <p className="text-sm">{w.gone}</p>;

  const answer = async (status) => {
    setBusy(true);
    try {
      await client.status(b.id, status);
      say('success', t(`ownerBookings.status${status}`));
      if (status !== 'CONFIRMED') setPanel(null);
    } catch (err) {
      say('error', w.errors[err.code] || (err.code === 'DATES_TAKEN' ? t('ownerBookings.datesTaken') : w.failed));
    }
    setBusy(false);
    reload();
  };
  const phone = b.phone.replace(/[^\d+]/g, '');
  const whatsapp = phone.replace(/^\+|^00/, '').replace(/^0(?=\d{9}$)/, '212');
  const date = (d) => day(d, { weekday: 'short', day: 'numeric', month: 'long' });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-lg">{b.guestName}</strong>
        <span className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${STATUS_STYLE[b.status]}`}>{t(`ownerBookings.status${b.status}`)}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-sm">
        {[[t('ownerBookings.arrival'), date(b.checkIn)], [t('ownerBookings.departure'), date(b.checkOut)], [w.stay, w.nights(nightsOf(b))], [w.guests, b.guests], [w.total, b.total ? money(b.total) : w.noPrice]].map(([name, value]) => (
          <div key={name}><dt className="text-xs text-[#3f5552]">{name}</dt><dd className="font-semibold">{value}</dd></div>
        ))}
      </dl>
      {b.message && <p className="cb-note">{b.message}</p>}
      {phone && (
        <div className="grid grid-cols-2 gap-2">
          <a href={`tel:${phone}`} className="dx-btn-soft !min-h-11"><Phone className="w-4 h-4" aria-hidden="true" /><bdi dir="ltr">{b.phone}</bdi></a>
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="dx-btn-soft !min-h-11"><MessageCircle className="w-4 h-4" aria-hidden="true" />WhatsApp</a>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {b.status === 'PENDING' && <button type="button" disabled={busy} onClick={() => answer('CONFIRMED')} className="dx-btn flex-1 !min-h-11"><Check className="w-4 h-4" aria-hidden="true" />{t('ownerBookings.confirm')}</button>}
        <button type="button" disabled={busy} onClick={() => (sure ? answer(b.status === 'PENDING' ? 'DECLINED' : 'CANCELLED') : setSure(true))} className="dx-btn-danger flex-1 !min-h-11">
          {sure ? w.sure : t(b.status === 'PENDING' ? 'ownerBookings.decline' : 'ownerBookings.cancel')}
        </button>
      </div>
    </>
  );
}

/* ─── An apartment and its calendars on other sites ──────────────────────────── */
function RoomPanel({ room, client, reload, say, w, cash }) {
  const { locale } = useFormat();
  const [info, setInfo] = useState(null);
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState('');
  const [removing, setRemoving] = useState(null);
  const [copied, setCopied] = useState(false);
  const load = () => client.calendars(room.listingId, room.unitId).then((r) => setInfo(r.data)).catch(() => say('error', w.failed));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (id, action, done) => {
    setBusy(id);
    try {
      const { data } = await action();
      say('success', done(data));
      if (id === 'add') { setUrl(''); setName(''); }
    } catch (err) {
      say('error', w.errors[err.code] || w.failed);
    }
    setBusy('');
    setRemoving(null);
    load();
    reload();
  };
  const when = (iso) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  const link = info && `${window.location.origin}${info.path}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { say('error', w.copyByHand); }
  };

  return (
    <>
      <p className="flex items-baseline justify-between gap-3 text-sm"><span>{w.price}</span><strong>{room.basePrice ? cash(room.basePrice) : w.noPrice}</strong></p>
      {room.pricingRule?.longStayNights && <p className="flex items-baseline justify-between gap-3 text-sm"><span>{w.longStay(room.pricingRule.longStayNights)}</span><strong>{cash(room.pricingRule.longStayPrice)}</strong></p>}

      <div className="border-t border-[#e3ebea] pt-3 flex flex-col gap-3">
        <div>
          <h3 className="font-semibold text-sm flex items-center gap-1.5"><Link2 className="w-4 h-4" aria-hidden="true" />{w.sites}</h3>
          <p className="text-xs text-[#3f5552] mt-1 leading-relaxed">{w.sitesText}</p>
        </div>
        {info?.feeds.map((f) => (
          <div key={f.id} className="rounded-xl border border-[#d9e3e2] p-3 flex items-center gap-2">
            <span className="flex-1 min-w-0 text-sm">
              <strong className="block truncate">{f.name || w.otherSite}</strong>
              <span className={`block text-xs ${f.error ? 'text-[#a02a18]' : 'text-[#3f5552]'}`}>{f.error ? w.feedError : w.lastRead(when(f.syncedAt))}</span>
            </span>
            {removing === f.id
              ? <button type="button" disabled={Boolean(busy)} onClick={() => run(f.id, () => client.removeCalendar(room.listingId, f.id), () => w.removed)} className="dx-btn-danger">{w.sure}</button>
              : (
                <>
                  <button type="button" disabled={Boolean(busy)} onClick={() => run(f.id, () => client.syncCalendar(room.listingId, f.id), (d) => w.read(d.nights))} aria-label={w.readNow} className="cb-close"><RefreshCw className={`w-4 h-4 ${busy === f.id ? 'animate-spin' : ''}`} aria-hidden="true" /></button>
                  <button type="button" disabled={Boolean(busy)} onClick={() => setRemoving(f.id)} aria-label={w.remove} className="cb-close"><Trash2 className="w-4 h-4" aria-hidden="true" /></button>
                </>
              )}
          </div>
        ))}
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run('add', () => client.addCalendar(room.listingId, { unitId: room.unitId, url, name }), (d) => w.read(d.nights)); }}>
          <label className={LABEL}>{w.step1}<input type="url" required dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" autoComplete="off" className={INPUT} /></label>
          <label className={LABEL}>{w.siteName}<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={INPUT} /></label>
          <button type="submit" disabled={Boolean(busy)} className="dx-btn !min-h-11">{busy === 'add' ? w.reading : w.connect}</button>
        </form>
        <div className={LABEL}>
          {w.step2}
          <span className="flex gap-2">
            <input readOnly dir="ltr" value={link || ''} aria-label={w.step2} onFocus={(e) => e.target.select()} className={INPUT} />
            <button type="button" disabled={!link} onClick={copy} className="dx-btn-soft !min-h-11 shrink-0">{copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}{copied ? w.copied : w.copy}</button>
          </span>
        </div>
        <p className="text-xs text-[#3f5552] leading-relaxed">{w.delay}</p>
      </div>
    </>
  );
}
