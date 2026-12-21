import { useEffect, useState } from 'react';
import { useLanguage } from '../../lib/i18n';
import './door.css';

const LENGTH = 3000; // the end of the last animation in door.css
const WAIT = 600; // the longest the closed door waits for the site to load
const AGAIN = 30 * 86400000;
const KEY = 'atlassi-door';

/** Only on the plain home page, once a month. Links to a stay, a shared list or an email link open directly. */
function shouldPlay() {
  try {
    const { pathname, search, hash } = window.location;
    if (pathname !== '/' || hash || new URLSearchParams(search).has('liste')) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return !(Date.now() - Number(localStorage.getItem(KEY)) < AGAIN);
  } catch {
    return false; // without storage it would play on every visit
  }
}

const Feet = ({ x, color }) => (
  <>
    <g transform={`translate(${-x} -9)`}><path className="fd-foot" d="M-3 0h6v6l5 3h-11Z" fill={color} /></g>
    <g transform={`translate(${x} -9)`}><path className="fd-foot fd-foot-b" d="M-3 0h6v6l5 3h-11Z" fill={color} /></g>
  </>
);

/** Father in a daraa and turban */
const Father = () => (
  <>
    <Feet x={8} color="#5b3a26" />
    <path d="M-10-104C-24-98-33-62-31-8q31 7 62 0C33-62 25-98 11-104Z" fill="#78b4d2" />
    <path d="M-10-104C-24-98-33-62-31-8q9 2 18 3C-17-44-14-82-10-104Z" fill="#5c9bbd" />
    <path d="M12-92C22-70 22-40 17-6M3-84C6-60 6-34 4-5" fill="none" stroke="#5c9bbd" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M-5-104h13l-3 26h-9Z" fill="#f2b544" />
    <path d="M-2-104h7l-3 13Z" fill="#fff" />
    <rect x="-3" y="-112" width="9" height="10" rx="4" fill="#a86f49" />
    <ellipse cx="3" cy="-119" rx="9" ry="10.500" fill="#b97f56" />
    <path d="M-5-117c1 9 5 14 10 13 5 0 7-6 7-11-4 4-12 3-17-2Z" fill="#33241c" />
    <path d="M-9-119c-5-12 3-20 13-20 9 0 14 8 10 17-8-4-16-3-23 3Z" fill="#fffaf0" />
    <path d="M-8-124c7-6 15-8 21-5M-6-130c6-4 11-5 16-4" fill="none" stroke="#dcd3bf" strokeWidth="1.500" strokeLinecap="round" />
    <path d="M-8-122c-6 7-7 17-11 27 7-1 13-8 15-19Z" fill="#efe7d6" />
  </>
);

/** Mother in a melhfa, one long cloth over the head and body */
const Mother = () => (
  <>
    <Feet x={7} color="#5b3a26" />
    <path d="M2-126c12 0 17 10 14 23 12 14 14 56 10 95q-26 7-52 0C-31-48-28-84-15-101c-3-14 5-25 17-25Z" fill="#c2412a" />
    <path d="M-15-101C-28-84-31-48-26-8q8 2 15 3C-19-38-14-76 12-92 4-90-8-94-15-101Z" fill="#9d3220" />
    <path d="M14-90C2-76-6-50-5-6M20-78C12-60 9-34 11-6" fill="none" stroke="#e2694f" strokeWidth="1.600" strokeLinecap="round" />
    <ellipse cx="6" cy="-110" rx="7.500" ry="9.500" fill="#c48a60" />
    <path d="M-4-108c1-12 9-15 16-11-6 0-11 3-12 9Z" fill="#33241c" />
    <g fill="#f2b544"><circle cx="17" cy="-64" r="1.800" /><circle cx="2" cy="-40" r="1.800" /><circle cx="19" cy="-32" r="1.800" /><circle cx="4" cy="-20" r="1.800" /><circle cx="-16" cy="-52" r="1.800" /><circle cx="-19" cy="-26" r="1.800" /><circle cx="6" cy="-66" r="1.800" /></g>
  </>
);

/** The child, with the key in the hand */
const Child = () => (
  <>
    <Feet x={5} color="#8a5a3a" />
    <path d="M-7-57C-16-50-19-28-18-8q18 5 36 0C19-28 16-50 8-57Z" fill="#fffaf0" />
    <path d="M-7-57C-16-50-19-28-18-8q6 2 11 2C-11-26-10-44-7-57Z" fill="#e6dcc6" />
    <path d="M-2-57h6l-3 15Z" fill="#f2b544" />
    <circle cx="2" cy="-68" r="10.500" fill="#c48a60" />
    <path d="M-8-64c-5-11 2-18 11-18 8 0 12 6 9 12-6 0-12-2-14-5-1 5-3 9-6 11Z" fill="#33241c" />
    <g transform="translate(6 -52)">
      <g className="fd-arm">
        <path d="M0 0 25-31" stroke="#c48a60" strokeWidth="6" strokeLinecap="round" />
        <path d="M0 0 15-18.600" stroke="#fffaf0" strokeWidth="9.500" strokeLinecap="round" />
        <g transform="translate(26 -32)"><g className="fd-key-level"><g className="fd-key">
          <circle cx="-3" cy="0" r="6.500" fill="none" stroke="#7a4d0c" strokeWidth="5.500" /><path d="M4 0h23M18 0v7M24 0v7" stroke="#7a4d0c" strokeWidth="5.500" strokeLinecap="round" fill="none" />
          <circle cx="-3" cy="0" r="6.500" fill="none" stroke="#ffe3a0" strokeWidth="3" /><path d="M4 0h23M18 0v7M24 0v7" stroke="#ffe3a0" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g></g><circle r="3.600" fill="#c48a60" /></g>
      </g>
    </g>
  </>
);

const Person = ({ className, x, y, children }) => (
  <g transform={`translate(${x} ${y})`}><g className={`fd-enter ${className}`}><g className="fd-step">{children}</g></g></g>
);

const DOORWAY = 'M130 470V340a70 70 0 0 1 140 0V470Z';

/** The opening of the site: a family unlocks the door of the logo and we walk in with them */
export function FamilyDoor() {
  const { t, isRtl } = useLanguage();
  const [playing, setPlaying] = useState(shouldPlay);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage unavailable */ }
    const stop = () => setPlaying(false);
    // The family starts walking once the busy part of loading is over. Timers, not animation events: the site always ends uncovered
    let timer;
    const start = () => {
      clearTimeout(timer);
      setReady(true);
      timer = setTimeout(stop, LENGTH);
    };
    timer = setTimeout(start, document.readyState === 'complete' ? 50 : WAIT);
    window.addEventListener('load', start, { once: true });
    const onKey = (e) => ['Escape', 'Enter', ' '].includes(e.key) && stop();
    window.addEventListener('keydown', onKey);
    return () => { clearTimeout(timer); window.removeEventListener('load', start); window.removeEventListener('keydown', onKey); };
  }, [playing]);

  if (!playing) return null;
  return (
    <div className="fd" data-wait={!ready || undefined} onClick={() => setPlaying(false)}>
      <div className="fd-light" />
      <div className="fd-camera"><svg viewBox="0 0 400 640" aria-hidden="true">
        <defs>
          <radialGradient id="fd-night" gradientUnits="userSpaceOnUse" cx="200" cy="350" r="560"><stop offset="0" stopColor="#1a6470" /><stop offset=".45" stopColor="#0d3d45" /><stop offset="1" stopColor="#072a30" /></radialGradient>
          <linearGradient id="fd-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe3a0" stopOpacity=".75" /><stop offset="1" stopColor="#ffe3a0" stopOpacity="0" /></linearGradient>
          <radialGradient id="fd-halo"><stop offset="0" stopColor="#ffd27a" stopOpacity=".6" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" /></radialGradient>
          <linearGradient id="fd-leaf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f7480" /><stop offset="1" stopColor="#155862" /></linearGradient>
          <clipPath id="fd-left"><rect x="120" y="260" width="80" height="220" /></clipPath>
          <clipPath id="fd-right"><rect x="200" y="260" width="80" height="220" /></clipPath>
        </defs>
        <g>
          {/* The night, with the doorway cut out: the light and the site are really behind it */}
          <path fillRule="evenodd" fill="url(#fd-night)" d={`M-3000-3000H3400V3600H-3000Z${DOORWAY}`} />
          <path d="M-3000 470C-900 452-420 440-200 456S20 474 60 470H340c70 4 140-34 300-26s500 22 2760 26V3600H-3000Z" fill="#0a333a" />
          <circle className="fd-halo" cx="200" cy="370" r="260" fill="url(#fd-halo)" />
          <path className="fd-floor" d="M130 470H270L345 640H55Z" fill="url(#fd-floor)" />

          {[['left', 130], ['right', 270]].map(([side, hinge]) => (
            <g key={side} className="fd-leaf" style={{ transformOrigin: `${hinge}px 370px` }}>
              <g clipPath={`url(#fd-${side})`}>
                <path d={DOORWAY} fill="url(#fd-leaf)" />
                <path d="M142 462V342a58 58 0 0 1 116 0V462Z" fill="none" stroke="#0d3d45" strokeOpacity=".55" strokeWidth="2.500" />
                <path d="M200 270V470M142 432H258" stroke="#0d3d45" strokeOpacity=".55" strokeWidth="2.500" />
                <circle className="fd-lock" cx="200" cy="385" r="35" fill="#f2b544" />
                <circle cx="200" cy="385" r="28" fill="none" stroke="#b87a17" strokeOpacity=".5" strokeWidth="1.500" />
                <g className="fd-hole"><circle cx="200" cy="381" r="6" fill="#4a2f08" /><path d="M197.500 383h5l2.500 14h-10Z" fill="#4a2f08" /></g>
              </g>
            </g>
          ))}

          <path className="fd-arch" d="M60 470V330a140 140 0 0 1 280 0V470H270V340a70 70 0 0 0-140 0V470Z" fill="#fff" />
          <g className="fd-sparks" stroke="#ffe3a0" strokeWidth="3.500" strokeLinecap="round">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M200 339V327" transform={`rotate(${a} 200 385)`} />)}
          </g>

          <text className="fd-name" x="200" y="548" textAnchor="middle" fill="#fff">{t('brandName')}</text>

          <g transform={isRtl ? 'translate(400) scale(-1 1)' : undefined}>
            <Person className="fd-father" x={40} y={474}><Father /></Person>
            <Person className="fd-mother" x={92} y={476}><Mother /></Person>
            <Person className="fd-child" x={143} y={479}><Child /></Person>
          </g>
        </g>
      </svg></div>
      <button type="button" className="fd-skip">{t('home.skipIntro')}</button>
    </div>
  );
}
