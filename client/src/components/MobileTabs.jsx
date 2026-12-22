import { BedDouble, CalendarCheck, Heart, Home } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

export function MobileTabs({ savedCount, savedActive, onStays, onSaved, onTrips }) {
  const { t } = useLanguage();
  const tabs = [
    [Home, t('home.tabHome'), () => window.scrollTo({ top: 0 })],
    [BedDouble, t('reserve.tabStays'), onStays],
    [Heart, t('home.tabSaved'), onSaved, savedActive],
    [CalendarCheck, t('reserve.tabTrips'), onTrips],
  ];
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line grid grid-cols-4 pb-[env(safe-area-inset-bottom)]">
      {tabs.map((tab, i) => {
        const [Icon, label, onClick, active] = tab;
        return (
        <button
          key={label}
          type="button"
          onClick={onClick}
          className={`h-16 flex flex-col items-center justify-center gap-1 text-xs cursor-pointer ${active ? 'text-dome' : 'text-ink'}`}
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
