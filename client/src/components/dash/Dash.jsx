import { Fragment, useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, LogIn, LogOut, Menu, X } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { Logo } from '../Logo';
import { Intro, Roll, useIntro } from './Intro';
import './dash.css';

const Glyph = (props) => {
  const Icon = props.icon;
  return <Icon className={props.className || 'w-5 h-5'} aria-hidden="true" />;
};
const Count = ({ value, alert }) => (value > 0 ? <span className="dx-count" data-alert={Boolean(alert)}>{value > 99 ? '99+' : value}</span> : null);
const Glow = ({ id }) => <motion.span layoutId={id} className="dx-glow" transition={{ type: 'spring', stiffness: 380, damping: 32 }} aria-hidden="true" />;
const Util = ({ item, className, children }) => (item.href
  ? <a href={item.href} className={className} aria-label={item.label}>{children}</a>
  : <button type="button" onClick={item.onClick} className={className} aria-label={item.label}>{children}</button>);

const Initial = ({ name }) => (
  <span className="w-10 h-10 shrink-0 grid place-items-center rounded-full bg-[#ddebeb] text-[#0d3d45] font-semibold" aria-hidden="true">{name?.trim()?.[0]?.toUpperCase() || '?'}</span>
);

/**
 * The frame of both dashboards: a slim icon menu on a computer; on a phone, a floating bar
 * with the most used pages and the whole menu behind a button.
 * `utils` are the small links at the end of the menu: [{ label, icon, href | onClick }]
 */
export function DashShell({ items, active, onSelect, label, homeLabel, user, utils, extra, title, subtitle, actions, menuLabel, closeLabel, barItems, children }) {
  const [open, setOpen] = useState(false);
  const [phase, skip] = useIntro();
  const glow = useId();
  const bar = barItems ? barItems.map((id) => items.find((x) => x.id === id)) : items;
  const hidden = items.filter((x) => !bar.includes(x));
  const inHidden = hidden.some((x) => x.id === active);
  const select = (id) => { setOpen(false); onSelect(id); };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  return (
    <div className="dx font-sans antialiased" data-intro={phase || undefined}>
      {phase && <Intro phase={phase} label={label} onSkip={skip} />}
      <div className="max-w-[90rem] mx-auto lg:grid lg:grid-cols-[68px_minmax(0,1fr)] lg:gap-7 lg:px-6">
        <aside className="hidden lg:block sticky top-5 z-30 h-[calc(100dvh-2.5rem)] my-5">
          <div className="dx-rail h-full">
            <a href="/" aria-label={homeLabel} className="mb-2" data-intro-target><Logo light mark /></a>
            <nav aria-label={label} className="contents">
              {items.map(({ id, label: text, icon, count, alert }, i) => (
                <button key={id} type="button" className="dx-ico" style={{ '--i': i }} aria-current={active === id ? 'page' : undefined} aria-label={count ? `${text} (${count})` : text} onClick={() => select(id)}>
                  {active === id && <Glow id={glow} />}
                  <Glyph icon={icon} />
                  <Count value={count} alert={alert} />
                  <span className="dx-tip" aria-hidden="true">{text}</span>
                </button>
              ))}
            </nav>
            <div className="mt-auto w-8 border-t border-white/15" />
            {utils.map((u) => <Util key={u.label} item={u} className="dx-ico"><Glyph icon={u.icon} /><span className="dx-tip" aria-hidden="true">{u.label}</span></Util>)}
          </div>
        </aside>

        <main className="min-w-0 px-4 lg:px-0 pt-5 lg:pt-7 pb-32 lg:pb-10">
          <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-display font-medium leading-tight tracking-tight">{title}</h1>
              {subtitle && <p className="text-sm text-[#3f5552] mt-0.5 first-letter:uppercase">{subtitle}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions}
              {extra && <span className="hidden lg:block">{extra}</span>}
              {hidden.length === 0 && <button type="button" onClick={() => setOpen(true)} aria-label={menuLabel} className="dx-btn-soft lg:!hidden !px-3 !min-h-11"><Menu className="w-5 h-5" aria-hidden="true" /></button>}
            </div>
          </header>
          {children}
        </main>
      </div>

      <nav aria-label={label} className="dx-bar">
        {bar.map(({ id, label: text, short, icon, count, alert }) => (
          <button key={id} type="button" onClick={() => select(id)} aria-current={active === id ? 'page' : undefined}>
            <span className="dx-ico" data-intro-target={active === id || undefined}>{active === id && <Glow id={`${glow}bar`} />}<Glyph icon={icon} />{alert && <Count value={count} alert />}</span>
            <span className="truncate max-w-full px-0.5">{short || text}</span>
          </button>
        ))}
        {hidden.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-current={inHidden ? 'page' : undefined}>
            <span className="dx-ico" data-intro-target={inHidden || undefined}>{inHidden && <Glow id={`${glow}bar`} />}<Menu className="w-5 h-5" aria-hidden="true" /><Count value={hidden.reduce((n, x) => n + (x.alert ? x.count || 0 : 0), 0)} alert /></span>
            <span>{menuLabel}</span>
          </button>
        )}
      </nav>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#082a30]/50 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={menuLabel} className="dx-panel m-3 h-[calc(100dvh-1.5rem)] w-[17.5rem] max-w-[86vw] rounded-[28px] p-4 flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between ps-2 mb-3">
              <Logo light />
              <button type="button" autoFocus onClick={() => setOpen(false)} aria-label={closeLabel} className="dx-ico"><X className="w-5 h-5" aria-hidden="true" /></button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {items.map(({ id, label: text, icon, count, alert }) => (
                <button key={id} type="button" className="dx-link" aria-current={active === id ? 'page' : undefined} onClick={() => select(id)}>
                  <Glyph icon={icon} /><span className="flex-1 truncate">{text}</span><Count value={count} alert={alert} />
                </button>
              ))}
            </div>
            <div className="border-t border-white/15 pt-3 mt-3">
              <div className="flex items-center gap-3 px-2 mb-2">
                <Initial name={user.name} />
                <span className="flex-1 min-w-0 text-sm"><strong className="block truncate font-semibold">{user.name}</strong><span className="block text-xs text-[#c3dadb]">{user.role}</span></span>
              </div>
              {extra && <div className="inline-block mx-2 my-1">{extra}</div>}
              {utils.map((u) => <Util key={u.label} item={u} className="dx-link"><Glyph icon={u.icon} />{u.label}</Util>)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The dark welcome card: one sentence on what matters now, and one button */
export function Hero({ title, text, action, chips }) {
  return (
    <section className="dx-deep p-6 sm:p-7 flex flex-wrap items-center justify-between gap-5">
      <div className="min-w-0 max-w-xl">
        <h2 className="text-xl sm:text-2xl font-display font-medium leading-snug" key={title}>{title.split(' ').map((w, i) => <Fragment key={i}><span className="dx-word" style={{ '--i': i }}>{w}</span>{' '}</Fragment>)}</h2>
        {text && <p className="text-sm text-[#cfe1e1] mt-1.5">{text}</p>}
        {action && <button type="button" onClick={action.onClick} className="dx-btn-call !min-h-11 !px-5 mt-4">{action.label}</button>}
      </div>
      {chips?.length > 0 && (
        <dl className="flex flex-wrap gap-x-7 gap-y-3">
          {chips.map(([name, value]) => <div key={name}><dt className="text-xs text-[#cfe1e1]">{name}</dt><dd className="text-xl font-display font-semibold tabular-nums mt-0.5"><Roll>{value}</Roll></dd></div>)}
        </dl>
      )}
    </section>
  );
}

export function Segments({ options, value, onChange, label }) {
  return (
    <div className="dx-seg" role="group" aria-label={label}>
      {options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}
    </div>
  );
}

/** A name, its number and a thin bar as long as its share */
export function ShareBar({ label, value, share, hint }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1.5 text-sm">
        <span className="font-semibold truncate">{label}</span>
        <span className="shrink-0 tabular-nums"><strong>{value}</strong>{hint && <span className="ms-1.5 text-xs text-[#4a5f5c]">{hint}</span>}</span>
      </div>
      <div className="dx-track" aria-hidden="true"><i style={{ width: `${Math.max(share > 0 ? 3 : 0, Math.min(100, share * 100))}%` }} /></div>
    </div>
  );
}

const TICKS = 32;
/** A percentage as a row of lit marks */
export function TickMeter({ label, pct, value, hint }) {
  const lit = pct > 0 ? Math.max(1, Math.round((Math.min(100, pct) / 100) * TICKS)) : 0;
  return (
    <section className="dx-card p-5">
      <h2 className="font-semibold">{label}</h2>
      <p className="flex flex-wrap items-baseline gap-x-2 mt-1 mb-3"><strong className="text-3xl font-display font-medium tabular-nums"><Roll>{value}</Roll></strong>{hint && <span className="text-sm text-[#4a5f5c]">{hint}</span>}</p>
      <div className="dx-ticks" aria-hidden="true">{Array.from({ length: TICKS }, (_, i) => <i key={i} data-on={i < lit} style={{ '--i': i }} />)}</div>
    </section>
  );
}

const STATUS_COLOR = { CONFIRMED: '#0d3d45', PENDING: '#f2b544', DECLINED: '#c2412a', CANCELLED: '#a3b5b3' };
/** Bookings by answer, side by side, each with its name and number. `parts`: [{ key, label, value }] */
export function StatusSplit({ title, parts }) {
  const some = parts.filter((p) => p.value > 0);
  return (
    <section className="dx-card p-5">
      <h2 className="font-semibold mb-4">{title}</h2>
      <div className="flex gap-[3px] h-3 mb-4" aria-hidden="true">
        {some.length === 0 ? <i className="flex-1 rounded-full bg-[#e6eeed]" /> : some.map((p) => <i key={p.key} className="rounded-full min-w-3" style={{ flex: p.value, background: STATUS_COLOR[p.key] }} />)}
      </div>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2"><i className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: STATUS_COLOR[p.key] }} aria-hidden="true" /><span className="flex-1 text-[#4a5f5c]">{p.label}</span><strong className="tabular-nums">{p.value}</strong></li>
        ))}
      </ul>
    </section>
  );
}

/** One capsule per month; the chosen month is written above. `rows`: [{ key, value, tick, title, text }] */
export function CapsuleChart({ rows, label }) {
  const [picked, setPicked] = useState(null);
  const chosen = rows.find((r) => r.key === picked) || rows[rows.length - 1];
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div>
      <p className="inline-flex flex-wrap gap-x-2 rounded-full bg-[#eaf2f1] px-3.5 py-1.5 text-xs mb-4" aria-live="polite"><strong>{chosen.title}</strong><span className="tabular-nums">{chosen.text}</span></p>
      <div className="flex justify-between gap-1 sm:gap-2 h-52" role="group" aria-label={label}>
        {rows.map((r, i) => (
          <button key={r.key} type="button" aria-pressed={r === chosen} aria-label={`${r.title} : ${r.text}`} onClick={() => setPicked(r.key)} onMouseEnter={() => setPicked(r.key)} className="flex-1 min-w-0 flex flex-col items-center gap-2 cursor-pointer rounded-xl">
            <span className="dx-pill">{r.value > 0 && <i style={{ height: `${Math.max(9, (r.value / max) * 100)}%`, '--i': i }} />}</span>
            <span className={`text-[11px] ${r === chosen ? 'font-bold' : 'text-[#4a5f5c]'}`}>{r.tick}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const plus = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const monday = (iso) => plus(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

/** A week to flick through; touch a day to see who arrives and who leaves. `stays` are confirmed bookings. */
export function WeekAgenda({ stays, locale, words, placeOf }) {
  const { isRtl } = useLanguage();
  const now = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
  const [day, setDay] = useState(now);
  const show = (iso, opts) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts }).format(new Date(`${iso}T00:00:00Z`));
  const on = (iso) => [
    ...stays.filter((b) => String(b.checkIn).slice(0, 10) === iso).map((b) => ({ b, arrives: true })),
    ...stays.filter((b) => String(b.checkOut).slice(0, 10) === iso).map((b) => ({ b, arrives: false }))
  ];
  const start = monday(day);
  const [Back, Next] = isRtl ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  const events = on(day);
  const arrow = 'w-11 h-11 grid place-items-center rounded-full bg-white shadow-xs cursor-pointer';

  return (
    <section aria-label={words.agenda}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-xl font-display font-medium first-letter:uppercase">{show(day, { month: 'long', year: 'numeric' })}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => setDay(plus(day, -7))} aria-label={words.weekBefore} className={arrow}><Back className="w-4 h-4" aria-hidden="true" /></button>
          <button type="button" onClick={() => setDay(plus(day, 7))} aria-label={words.weekAfter} className={arrow}><Next className="w-4 h-4" aria-hidden="true" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-3">
        {Array.from({ length: 7 }, (_, i) => plus(start, i)).map((iso) => (
          <button key={iso} type="button" className="dx-day" aria-pressed={iso === day} aria-label={`${show(iso, { weekday: 'long', day: 'numeric', month: 'long' })} (${on(iso).length})`} onClick={() => setDay(iso)}>
            {show(iso, { weekday: 'short' }).replace('.', '')}
            <strong className={iso === now ? 'underline underline-offset-4 decoration-2' : ''}>{show(iso, { day: 'numeric' })}</strong>
            <span aria-hidden="true">{on(iso).slice(0, 3).map(({ b, arrives }) => <i key={`${b.id}${arrives}`} />)}</span>
          </button>
        ))}
      </div>
      {events.length === 0
        ? <p className="dx-card px-4 py-3.5 text-sm text-[#4a5f5c]">{words.empty}</p>
        : (
          <ul className="flex flex-col gap-2">
            {events.map(({ b, arrives }) => (
              <li key={`${b.id}${arrives}`} className="dx-card px-4 py-3 flex items-center gap-3 text-sm">
                <Initial name={b.guest?.name} />
                <span className="flex-1 min-w-0"><strong className="block truncate">{b.guest?.name}</strong><span className="block truncate text-xs text-[#4a5f5c]">{placeOf(b)}</span></span>
                <span className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${arrives ? 'bg-[#0d3d45] text-white' : 'bg-[#e9f0ef] text-[#0d3d45]'}`}>{arrives ? <LogIn className="w-3.5 h-3.5" aria-hidden="true" /> : <LogOut className="w-3.5 h-3.5" aria-hidden="true" />}{arrives ? words.arrives : words.leaves}</span>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
