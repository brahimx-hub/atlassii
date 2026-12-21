import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../lib/i18n';

const FLY = 700;
const OPEN = 1050;
const DONE = 2200;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 'wait' while the opening screen covers the page, 'open' while the circle uncovers it, then null */
export function useIntro() {
  const [phase, setPhase] = useState(() => (calm() ? null : 'wait'));
  // Timers, not animation events: whatever happens to the animation, the page always ends uncovered
  useEffect(() => {
    if (calm()) return undefined;
    const timers = [setTimeout(() => setPhase((p) => p && 'open'), OPEN), setTimeout(() => setPhase(null), DONE)];
    return () => timers.forEach(clearTimeout);
  }, []);
  return [phase, () => setPhase(null)];
}

/** The opening screen: the logo draws itself, flies to the menu, and the page opens in a circle from there */
export function Intro({ phase, label, onSkip }) {
  const { t } = useLanguage();
  const root = useRef(null);
  const logo = useRef(null);
  const [fly, setFly] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      // The menu's logo on a computer, the glowing button of the bar on a phone
      const target = [...document.querySelectorAll('[data-intro-target]')].map((el) => el.getBoundingClientRect()).find((r) => r.width > 0);
      const from = logo.current.getBoundingClientRect();
      const to = target || { left: 0, top: 0, width: 40, height: 40 };
      const [x, y] = [to.left + to.width / 2, to.top + to.height / 2];
      const set = (k, v) => root.current.style.setProperty(k, v);
      set('--x', `${x}px`);
      set('--y', `${y}px`);
      set('--dx', `${x - from.left - from.width / 2}px`);
      set('--dy', `${y - from.top - from.height / 2}px`);
      set('--s', 28 / from.width);
      setFly(true);
    }, FLY);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div ref={root} className="dx-intro" data-fly={fly} data-open={phase === 'open'} onClick={onSkip} aria-hidden="true">
      <div className="dx-splash" />
      <div className="dx-intro-mark">
        <svg ref={logo} viewBox="0 0 64 64">
          <mask id="dx-arch"><path d="M11 62V32a21 21 0 0 1 42 0v30" pathLength="1" fill="none" stroke="#fff" strokeWidth="17" /></mask>
          <path d="M4 60V32a28 28 0 0 1 56 0v28H46V34a14 14 0 0 0-28 0v26H4Z" fill="#fff" mask="url(#dx-arch)" />
          <circle cx="32" cy="43" r="7" fill="#f2b544" />
        </svg>
        <p><strong>{t('brandName')}</strong>{label}</p>
      </div>
    </div>
  );
}

const NUMBER = /(\d(?:[\d.,\s]*\d)?)/;
/** Text whose digits roll into place, like a counter */
export function Roll({ children }) {
  const text = String(children);
  return (
    <span>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(NUMBER).map((part, i) => (i % 2 === 0 ? part : (
          <span key={`${i}${part}`} dir="ltr" className="dx-roll">
            {[...part].map((c, k) => (/\d/.test(c) ? <span key={k}><i style={{ '--d': c, '--i': k }} /></span> : <span key={k}>{c === ',' || c === '.' ? c : '\u00a0'}</span>))}
          </span>
        )))}
      </span>
    </span>
  );
}
