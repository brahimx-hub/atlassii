import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, LayoutDashboard, ListChecks, Star } from 'lucide-react';
import { auth, ownerApi } from '../../lib/api';
import { useLanguage } from '../../lib/i18n';
import { Logo } from '../Logo';
import { LanguageToggle } from '../LanguageToggle';
import { Toast } from '../Toast';
import { LeatherShell } from '../dash/Leather';
import { FIELD, Loading, LoadError, useFormat } from './shared';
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
 * Only for people who own a hotel or residence: anyone else sees that they have no place here.
 */
export function OwnerDashboard() {
  const { t, isRtl, localizeListing } = useLanguage();
  const { locale } = useFormat();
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
  const plain = (content) => (
    <div className="lx">
      <header className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
        <a href="/" aria-label={t('owner.back')}><Logo /></a>
        <LanguageToggle variant="compact" />
      </header>
      <div className="px-4">{content}</div>
    </div>
  );
  const note = 'lx-card max-w-md mx-auto mt-10 p-8 text-center text-sm flex flex-col gap-5';

  if (user === undefined || (user && !places && !error)) return plain(<Loading />);
  if (user === null) return plain(<div className={note}><p>{t('owner.signInTitle')}</p><a href="/" className="lx-btn self-center !min-h-11">{t('owner.signIn')}</a></div>);
  if (error) return plain(<LoadError onRetry={loadPlaces} />);
  if (!places.length) return plain(<div className={note}><p>{t('owner.noPlaces')}</p><a href="/" className="lx-btn-paper self-center !min-h-11">{t('owner.back')}</a></div>);

  const content = {
    overview: <OwnerOverview scope={scope} onOpenTab={openTab} onPickPlace={(id) => { setFilter(`l${id}`); window.scrollTo({ top: 0 }); }} />,
    bookings: <OwnerBookings scope={scopeWithListing} onShowToast={showToast} />,
    calendar: <OwnerCalendar places={places} scope={scopeWithListing} />,
    rooms: <OwnerRooms places={places} scope={scopeWithListing} />,
    reviews: <OwnerReviews scope={scope} />
  }[tab];
  const showFilter = places.length > 1 || places.some((p) => p.units.length > 1);

  return (
    <>
      <LeatherShell
        items={TABS.map(([id, icon]) => ({ id, icon, label: t(`owner.tabs.${id}`), short: ['bookings', 'rooms'].includes(id) ? t(`owner.tabsShort.${id}`) : undefined }))}
        active={tab}
        onSelect={openTab}
        label={t('owner.title')}
        menuLabel={t('owner.menu')}
        closeLabel={t('modal.close')}
        title={t(`owner.tabs.${tab}`)}
        subtitle={new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
        brand={<a href="/" aria-label={t('owner.back')}><Logo light /></a>}
        actions={showFilter && (
          <label>
            <span className="sr-only">{t('owner.allPlaces')}</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className={`${FIELD} cursor-pointer max-w-[60vw] sm:max-w-72`}>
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
        footer={(
          <div className="flex flex-col gap-3 pt-3 border-t border-white/10">
            <div className="flex items-center gap-3">
              <span className="lx-tan w-9 h-9 shrink-0 rounded-full grid place-items-center font-semibold" aria-hidden="true">{user.name?.[0]?.toUpperCase()}</span>
              <span className="flex-1 min-w-0 text-sm text-white"><strong className="block truncate font-semibold">{user.name}</strong><span className="block text-xs text-[#c4b6a7]">{t('owner.title')}</span></span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <a href="/" className="inline-flex items-center gap-1 min-h-10 text-[11px] whitespace-nowrap font-semibold text-[#d9cdc0] hover:text-white"><Back className="w-4 h-4" aria-hidden="true" />{t('owner.back')}</a>
              <LanguageToggle variant="compact" />
            </div>
          </div>
        )}
      >
        {content}
      </LeatherShell>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

export default OwnerDashboard;
