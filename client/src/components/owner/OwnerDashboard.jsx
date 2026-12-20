import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, LayoutDashboard, ListChecks, Star } from 'lucide-react';
import { auth, ownerApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { Logo } from '../Logo';
import { LanguageToggle } from '../LanguageToggle';
import { Toast } from '../Toast';
import { FIELD, Loading, LoadError } from './shared';
import { OwnerOverview } from './OwnerOverview';
import { OwnerBookings } from './OwnerBookings';
import { OwnerCalendar } from './OwnerCalendar';
import { OwnerRooms } from './OwnerRooms';
import { OwnerReviews } from './OwnerReviews';

export const OWNER_PATH = '/espace-proprietaire';
const TABS = [
  ['overview', LayoutDashboard],
  ['bookings', ListChecks],
  ['calendar', CalendarDays],
  ['rooms', BedDouble],
  ['reviews', Star]
];
const tabFromHash = () => {
  const tab = window.location.hash.slice(1);
  return TABS.some(([key]) => key === tab) ? tab : 'overview';
};

/**
 * The owner's own page: numbers, bookings, calendar, rooms and reviews of the stays they own.
 * A sidebar on a computer, tabs at the bottom on a phone.
 */
export function OwnerDashboard() {
  const { t, isRtl, localizeListing } = useLanguage();
  const [user, setUser] = useState(undefined); // undefined while checking, null when signed out
  const [places, setPlaces] = useState(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState(tabFromHash);
  const [filter, setFilter] = useState(''); // '', 'l12' or 'u7'
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!localStorage.getItem('atlassi-token')) { setUser(null); return; }
    auth.me().then((res) => setUser(res?.data?.user || null)).catch(() => setUser(null));
  }, []);

  const loadPlaces = useCallback(async () => {
    setError(false);
    try {
      setPlaces((await ownerApi.units()).data || []);
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => { if (user) loadPlaces(); }, [user, loadPlaces]);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const openTab = (key) => {
    setTab(key);
    window.history.replaceState(null, '', `${OWNER_PATH}#${key}`);
    window.scrollTo({ top: 0 });
  };
  const showToast = useCallback((value) => {
    setToast(value);
    setTimeout(() => setToast(null), 4000);
  }, []);

  const scope = useMemo(() => ({
    listingId: filter.startsWith('l') ? Number(filter.slice(1)) : null,
    unitId: filter.startsWith('u') ? Number(filter.slice(1)) : null
  }), [filter]);
  const scopeWithListing = useMemo(() => {
    if (!scope.unitId || !places) return scope;
    const owner = places.find((p) => p.units.some((u) => u.id === scope.unitId));
    return { ...scope, listingId: owner?.id ?? null };
  }, [scope, places]);

  const Back = isRtl ? ArrowRight : ArrowLeft;
  const header = (
    <header className="sticky top-0 z-30 bg-[#f4f7f6]/95 backdrop-blur border-b border-[#d9e3e2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
        <a href="/" aria-label={t('owner.back')}><Logo /></a>
        <span className="hidden sm:block text-sm font-semibold text-stone-600 border-s border-[#d9e3e2] ps-3">{t('owner.title')}</span>
        <span className="flex-1" />
        <LanguageToggle variant="compact" />
        <a href="/" className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d3d45] hover:underline"><Back className="w-4 h-4" aria-hidden="true" />{t('owner.back')}</a>
      </div>
    </header>
  );

  let body;
  if (user === undefined || (user && !places && !error)) body = <Loading />;
  else if (user === null) {
    body = (
      <div className="max-w-md mx-auto mt-16 p-8 rounded-3xl bg-white border border-[#d9e3e2] text-center flex flex-col gap-4">
        <p className="text-sm text-stone-700">{t('owner.signInTitle')}</p>
        <a href="/" className="self-center px-5 py-2.5 rounded-full bg-[#c2412a] text-white text-sm font-bold">{t('owner.signIn')}</a>
      </div>
    );
  } else if (error) body = <LoadError onRetry={loadPlaces} />;
  else if (!places.length) body = <p className="max-w-md mx-auto mt-16 p-8 rounded-3xl bg-white border border-[#d9e3e2] text-center text-sm text-stone-700">{t('owner.noPlaces')}</p>;
  else {
    const content = {
      overview: <OwnerOverview scope={scope} onOpenTab={openTab} onPickPlace={(id) => { setFilter(`l${id}`); window.scrollTo({ top: 0 }); }} />,
      bookings: <OwnerBookings scope={scopeWithListing} onShowToast={showToast} />,
      calendar: <OwnerCalendar places={places} scope={scopeWithListing} />,
      rooms: <OwnerRooms places={places} scope={scopeWithListing} />,
      reviews: <OwnerReviews scope={scope} />
    }[tab];
    const showFilter = places.length > 1 || places.some((p) => p.units.length > 1);
    body = (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:grid lg:grid-cols-[13rem_1fr] lg:gap-8">
        <nav aria-label={t('owner.title')} className="hidden lg:flex flex-col gap-1 sticky top-24 self-start">
          {TABS.map(([key, Icon]) => (
            <button key={key} type="button" onClick={() => openTab(key)} aria-current={tab === key ? 'page' : undefined}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-start cursor-pointer ${tab === key ? 'bg-[#0d3d45] text-white' : 'text-stone-700 hover:bg-white'}`}>
              <Icon className="w-4 h-4" aria-hidden="true" />{t(`owner.tabs.${key}`)}
            </button>
          ))}
        </nav>
        <main className="min-w-0 pb-24 lg:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#0d3d45]">{t(`owner.tabs.${tab}`)}</h1>
            {showFilter && (
              <label>
                <span className="sr-only">{t('owner.allPlaces')}</span>
                <select value={filter} onChange={(e) => setFilter(e.target.value)} className={`${FIELD} cursor-pointer max-w-72`}>
                  <option value="">{t('owner.allPlaces')}</option>
                  {places.map((p) => {
                    const title = localizeListing(p).title;
                    return [
                      <option key={`l${p.id}`} value={`l${p.id}`}>{title}</option>,
                      ...(p.units.length > 1 ? p.units.map((u) => <option key={`u${u.id}`} value={`u${u.id}`}>{'\u00a0\u00a0'}{title} · {u.name}</option>) : [])
                    ];
                  })}
                </select>
              </label>
            )}
          </div>
          {content}
        </main>
        <nav aria-label={t('owner.title')} className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#d9e3e2] grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
          {TABS.map(([key, Icon]) => (
            <button key={key} type="button" onClick={() => openTab(key)} aria-current={tab === key ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold cursor-pointer ${tab === key ? 'text-[#c2412a]' : 'text-stone-500'}`}>
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="truncate max-w-full px-0.5">{t(`owner.tabs.${key}`)}</span>
            </button>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7f6]">
      {header}
      {body}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default OwnerDashboard;
