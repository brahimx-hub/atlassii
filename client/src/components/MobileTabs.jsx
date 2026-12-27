import { BedDouble, CalendarCheck, Heart, Home } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

export function MobileTabs({ page, savedCount, savedActive, onHome, onStays, onSaved, onTrips }) {
  const { t } = useLanguage();
  const tabs = [
    [Home, t('home.tabHome'), onHome, page === 'home' && !savedActive],
    [BedDouble, t('reserve.tabStays'), onStays, page === 'stay'],
    [Heart, t('home.tabSaved'), onSaved, savedActive],
    [CalendarCheck, t('reserve.tabTrips'), onTrips],
  ];
  return (
    <nav className="lg:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 sm:max-w-md sm:mx-auto z-40 soft rounded-[28px] grid grid-cols-4 p-1.5">
      {tabs.map((tab, i) => {
        const [Icon, label, onClick, active] = tab;
        return (
        <button
          key={label}
          type="button"
          onClick={onClick}
          aria-current={active ? 'page' : undefined}
          className={`h-[60px] rounded-[22px] flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer transition-colors ${active ? 'bg-brand text-white' : 'text-brand'}`}
        >
          <span className="relative">
            <Icon className={`w-5 h-5 ${i === 2 && savedCount > 0 ? 'fill-dome text-dome' : ''}`} aria-hidden="true" />
            {i === 2 && savedCount > 0 && <span className="absolute -top-1.5 start-5 text-[11px] font-medium">{savedCount}</span>}
          </span>
          {label}
        </button>
        );
      })}
    </nav>
  );
}

export default MobileTabs;
