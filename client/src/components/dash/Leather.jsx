import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import './leather.css';

const Count = ({ value, alert }) => (value > 0 ? <span className="lx-count" data-alert={Boolean(alert)}>{value > 99 ? '99+' : value}</span> : null);

const Glyph = (props) => {
  const Icon = props.icon;
  return <Icon className={props.className} aria-hidden="true" />;
};

function SideMenu({ items, active, onSelect, label, brand, footer, onClose, closeLabel }) {
  const strap = useId();
  return (
    <div className="lx-side lx-black lx-stitch h-full flex flex-col px-3 pt-5 pb-4">
      <div className="flex items-center justify-between gap-2 px-3 mb-4">
        {brand}
        {onClose && <button type="button" onClick={onClose} aria-label={closeLabel} className="p-2.5 -me-1 text-[#d9cdc0] cursor-pointer relative z-10"><X className="w-5 h-5" aria-hidden="true" /></button>}
      </div>
      <nav aria-label={label} className="flex-1 min-h-0 overflow-y-auto overflow-x-clip -mx-3 px-3 [scrollbar-width:none]">
        {items.map(({ id, label: text, icon, count, alert }) => (
          <button key={id} type="button" className="lx-link" aria-current={active === id ? 'page' : undefined} onClick={() => onSelect(id)}>
            {active === id && <motion.span layoutId={strap} className="lx-tag" transition={{ type: 'spring', stiffness: 420, damping: 36 }} aria-hidden="true"><i /></motion.span>}
            <Glyph icon={icon} className="w-4 h-4 shrink-0" />
            <span className="flex-1 truncate">{text}</span>
            <Count value={count} alert={alert} />
          </button>
        ))}
      </nav>
      <div className="relative z-10 mt-3 px-2">{footer}</div>
    </div>
  );
}

/**
 * The frame of both dashboards. A leather side menu on a computer; on a phone, a bar at the bottom
 * with the most used pages and the whole menu behind a button.
 */
export function LeatherShell({ items, active, onSelect, label, brand, footer, title, subtitle, actions, menuLabel, closeLabel, barItems, children }) {
  const [open, setOpen] = useState(false);
  const bar = barItems ? barItems.map((id) => items.find((x) => x.id === id)) : items;
  const hidden = items.filter((x) => !bar.includes(x));
  const select = (id) => { setOpen(false); onSelect(id); };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  const menu = { items, active, onSelect: select, label, brand, footer };
  return (
    <div className="lx font-sans antialiased">
      <div className="max-w-[88rem] mx-auto lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6 lg:px-5">
        <aside className="hidden lg:block sticky top-4 h-[calc(100dvh-2rem)] my-4"><SideMenu {...menu} /></aside>
        <main className="min-w-0 px-4 lg:px-0 pt-5 pb-28 lg:pb-10">
          <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="min-w-0">
              <h1 className="text-2xl font-display font-semibold leading-tight">{title}</h1>
              {subtitle && <p className="text-sm text-[#65574b] mt-0.5 first-letter:uppercase">{subtitle}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions}
              {!barItems && <button type="button" onClick={() => setOpen(true)} aria-label={menuLabel} className="lx-btn-paper lg:!hidden !px-2.5 !min-h-10"><Menu className="w-4.5 h-4.5" aria-hidden="true" /></button>}
            </div>
          </header>
          {children}
        </main>
      </div>

      <nav aria-label={label} className="lx-bar lx-black lg:hidden !fixed bottom-0 inset-x-0 z-30 grid auto-cols-fr grid-flow-col">
        {bar.map(({ id, label: text, short, icon, count, alert }) => (
          <button key={id} type="button" onClick={() => select(id)} aria-current={active === id ? 'page' : undefined}>
            <span className="ico"><Glyph icon={icon} className="w-5 h-5" />{alert && <Count value={count} alert />}</span>
            <span className="truncate max-w-full px-0.5">{short || text}</span>
          </button>
        ))}
        {hidden.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-current={hidden.some((x) => x.id === active) ? 'page' : undefined}>
            <span className="ico"><Menu className="w-5 h-5" aria-hidden="true" /><Count value={hidden.reduce((n, x) => n + (x.alert ? x.count || 0 : 0), 0)} alert /></span>
            <span>{menuLabel}</span>
          </button>
        )}
      </nav>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/55" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={menuLabel} className="h-full w-[17.5rem] max-w-[86vw] p-3" onClick={(e) => e.stopPropagation()}>
            <SideMenu {...menu} onClose={() => setOpen(false)} closeLabel={closeLabel} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Raised choice in a pressed-in tray */
export function Tray({ options, value, onChange, label }) {
  return (
    <div className="lx-tray max-w-full overflow-x-auto [scrollbar-width:none]" role="group" aria-label={label}>
      {options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}
    </div>
  );
}

/** A stitched strip as long as its share of `max` */
export function StitchedBar({ label, value, share, hint }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1.5 text-sm">
        <span className="font-semibold truncate">{label}</span>
        <span className="shrink-0 tabular-nums"><strong>{value}</strong>{hint && <span className="ms-1.5 text-xs text-[#6b5c50]">{hint}</span>}</span>
      </div>
      <div className="lx-groove" aria-hidden="true"><span style={{ width: `${Math.max(share > 0 ? 3 : 0, Math.min(100, share * 100))}%` }} /></div>
    </div>
  );
}

/** A percentage told by how far the belt is pulled */
export function Belt({ label, pct, value, hint }) {
  const p = Math.max(0, Math.min(100, pct || 0));
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 mb-2 text-sm">
        <h2 className="font-semibold">{label} · <span className="tabular-nums">{value}</span></h2>
        {hint && <span className="text-xs text-[#65574b]">{hint}</span>}
      </div>
      <div className="lx-belt" role="img" aria-label={`${label} : ${value}`}>
        <span className="strap" style={{ width: `${p}%` }}><i /></span>
        <span className="buckle" />
      </div>
    </section>
  );
}

/** A smooth curve that never rises above or dips below its points */
function curve(pts) {
  if (pts.length < 2) return '';
  const slope = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]));
  const tan = pts.map((_, i) => {
    const [a, b] = [slope[i - 1], slope[i]];
    if (a === undefined || b === undefined) return a ?? b;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return pts.slice(1).reduce((d, p, i) => {
    const q = pts[i];
    const h = (p[0] - q[0]) / 3;
    return `${d}C${q[0] + h},${q[1] + tan[i] * h} ${p[0] - h},${p[1] - tan[i + 1] * h} ${p[0]},${p[1]}`;
  }, `M${pts[0][0]},${pts[0][1]}`);
}

const niceMax = (n) => {
  if (!(n > 0)) return 100;
  const unit = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 4, 5, 10].map((k) => k * unit).find((x) => x >= n);
};

/** One line of thread over leather. `rows`: [{ key, value, tick, title, text }] */
export function StitchChart({ rows, axis, label }) {
  const { isRtl } = useLanguage();
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(null);
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);

  const height = 190;
  const [side, top, bottom] = [46, 14, 26];
  const max = niceMax(Math.max(...rows.map((r) => r.value)));
  const inner = Math.max(1, width - side - 14);
  const x = (i) => {
    const across = rows.length > 1 ? (i / (rows.length - 1)) * inner : inner / 2;
    return isRtl ? width - side - across : side + across;
  };
  const y = (v) => top + (1 - v / max) * (height - top - bottom);
  const path = curve(rows.map((r, i) => [x(i), y(r.value)]));
  const every = Math.ceil(rows.length / Math.max(2, Math.floor(inner / 46)));
  const step = inner / Math.max(1, rows.length - 1);

  return (
    <div ref={box} className="relative" style={{ height }} onMouseLeave={() => setAt(null)} role="group" aria-label={label}>
      {width > 0 && (
        <>
          <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
            {[0, .5, 1].map((k) => (
              <g key={k}>
                <line x1={isRtl ? 14 : side} x2={isRtl ? width - side : width - 14} y1={y(max * k)} y2={y(max * k)} stroke="#3b1503" strokeOpacity=".38" />
                <text x={isRtl ? width - side + 8 : side - 8} y={y(max * k) + 4} textAnchor="end" direction="ltr" fontSize="11" fill="#f3dfc6" style={isRtl ? { textAnchor: 'start' } : undefined}>{axis(max * k)}</text>
              </g>
            ))}
            {rows.map((r, i) => ((rows.length - 1 - i) % every === 0 ? <text key={r.key} x={x(i)} y={height - 6} textAnchor="middle" fontSize="11" fill="#f3dfc6">{r.tick}</text> : null))}
          </svg>
          <svg width={width} height={height} className="lx-sew absolute inset-0 overflow-visible" aria-hidden="true">
            <path d={path} fill="none" stroke="#3b1503" strokeOpacity=".55" strokeWidth="6" strokeLinecap="round" />
            <path d={path} fill="none" stroke="#fff3e2" strokeWidth="2.75" strokeDasharray="9 5" strokeLinecap="round" />
          </svg>
          {at !== null && rows[at] && (
            <>
              <span className="absolute w-3.5 h-3.5 rounded-full border-2 border-[#5a270c] bg-[#fff3e2] pointer-events-none" style={{ left: x(at) - 7, top: y(rows[at].value) - 7 }} aria-hidden="true" />
              <span className="absolute z-10 px-2.5 py-1.5 rounded-lg bg-[#fffaf3] text-[#2a211c] text-xs shadow-lg pointer-events-none whitespace-nowrap" style={{ left: Math.min(Math.max(x(at), 78), width - 78), top: Math.max(0, y(rows[at].value) - 58), transform: 'translateX(-50%)' }} aria-hidden="true">
                <strong className="block">{rows[at].title}</strong>{rows[at].text}
              </span>
            </>
          )}
          {rows.map((r, i) => (
            <button key={r.key} type="button" aria-label={`${r.title} : ${r.text}`} className="absolute top-0 h-full cursor-default !outline-offset-[-3px]" style={{ left: x(i) - step / 2, width: step }}
              onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)} />
          ))}
        </>
      )}
    </div>
  );
}
