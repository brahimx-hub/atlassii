import { BedDouble, CalendarCheck, Heart, Home, Info } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { Logo } from './Logo';

/** The menu on computers: a raised strip of buttons that stays beside the page */
export function SideRail({ page, savedCount, savedActive, onHome, onStays, onSaved, onTrips, onAbout }) {
  const { t } = useLanguage();
  const items = [
    [Home, t('home.tabHome'), onHome, page === 'home' && !savedActive],
    [BedDouble, t('reserve.tabStays'), onStays, page === 'stay'],
    [Heart, t('home.tabSaved'), onSaved, savedActive],
    [CalendarCheck, t('reserve.tabTrips'), onTrips],
    [Info, t('home.navAbout'), onAbout],
  ];
  return (
    <nav className="hidden lg:flex fixed z-40 start-5 top-5 bottom-5 w-[104px] soft rounded-[34px] flex-col items-center py-6 px-2.5 overflow-y-auto [scrollbar-width:none]">
      <a href="/" aria-label="Atlassi" className="flex flex-col items-center gap-1.5 text-brand">
        <Logo mark />
        <span className="[font-family:Alexandria,system-ui,sans-serif] font-semibold text-sm">{t('brandName')}</span>
      </a>
      <ul className="my-auto py-6 flex flex-col gap-3 w-full">
        {items.map((item) => {
          const [Icon, label, onClick, active] = item;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={onClick}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[76px] px-1 py-2.5 rounded-[24px] flex flex-col items-center justify-center gap-1.5 text-xs font-medium leading-tight transition-colors cursor-pointer ${active ? 'bg-brand text-white shadow-[0_10px_20px_-8px_rgb(13_61_69/0.6)]' : 'soft text-brand hover:text-dome'}`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span>{label}{Icon === Heart && savedCount > 0 ? ` (${savedCount})` : ''}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default SideRail;
