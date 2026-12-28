import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle } from 'lucide-react';
import './App.css';

import { auth, listingsApi } from './lib/api';
import { useLanguage } from './lib/i18n';
import { Navbar } from './components/Navbar';
import { MobileTabs } from './components/MobileTabs';
import { SideRail } from './components/SideRail';
import { Logo } from './components/Logo';
import { AboutSection, AmenityTiles, FamilyPanel, MapPanel, StaysSection } from './components/HomeSections';
import { BookingWindow } from './components/BookingWindow';
import { Hero } from './components/Hero';
import { PropertyCard } from './components/PropertyCard';
import { Reveal } from './components/Reveal';
import { UnitCard } from './components/UnitCard';
import { StayPage, STAY_PATH, stayIdFromPath } from './components/StayPage';
import { CreateListingModal } from './components/CreateListingModal';
import { AuthModal } from './components/AuthModal';
import { MyStaysModal } from './components/MyStaysModal';
import { Toast } from './components/Toast';
import { TeamMessage } from './components/TeamMessage';

function emailLinkToken(kind) {
  return new URLSearchParams(window.location.hash.slice(1)).get(kind);
}

const clearHash = () => window.history.replaceState(null, '', window.location.pathname + window.location.search);

// The painted views come from these photos; their licence asks for the names and links
const CREDITS = [
  ['Souad.achaib', 'https://commons.wikimedia.org/wiki/File:Laayoun.jpg'],
  ['Zaineb Hachami', 'https://commons.wikimedia.org/wiki/File:Place_El_Michouar.jpg'],
  ['Zakaria Taberkant / Commune of Laayoune', 'https://commons.wikimedia.org/wiki/File:Aerial_photograph_of_Laayoune_02.jpg'],
];

export function App() {
  const { t, translateCity } = useLanguage();

  // State: Authentication
  const [currentUser, setCurrentUser] = useState(null);
  // A password link from an email opens the sign-in window on the right step
  const [resetToken, setResetToken] = useState(() => emailLinkToken('reset'));
  const [goToOwnerSpace] = useState(() => emailLinkToken('next') === 'owner');
  const [showAuthModal, setShowAuthModal] = useState(() => Boolean(resetToken));

  // State: Data
  // The site is only about reservations: sale and rent offers stay in the database, out of sight
  const [allListings, setAllListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // State: Favorites
  const [savedIds, setSavedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('atlassi-saved-ids') || '[]');
    } catch {
      return [];
    }
  });
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  // State: a list someone shared by link (?liste=12,15)
  const [sharedIds, setSharedIds] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('liste');
    return raw ? raw.split(',').map((id) => (/^\d+-\d+$/.test(id) ? id : Number(id))).filter(Boolean) : null;
  });

  // State: Modals & Overlays
  // A stay opens on its own page (/sejour/18); everything else in the window
  const [stayPageId, setStayPageId] = useState(() => stayIdFromPath());
  const homeScroll = useRef(0);
  // The booking window over the page: { listing, unit }. The phone's back button closes it.
  const [booking, setBooking] = useState(null);
  useEffect(() => {
    const sync = () => {
      setBooking(null);
      const id = stayIdFromPath();
      setStayPageId(id);
      if (!id) setTimeout(() => window.scrollTo({ top: homeScroll.current }), 60); // back where the guest was
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const openProperty = useCallback((property, unit) => {
    homeScroll.current = window.scrollY;
    window.history.pushState({ stay: property.id, from: window.scrollY }, '', `${STAY_PATH}${property.id}${unit?.id ? `?appart=${unit.id}` : ''}`);
    setStayPageId(property.id);
  }, []);
  const openBooking = useCallback((listing, unit) => {
    if (!stayIdFromPath()) homeScroll.current = window.scrollY;
    window.history.pushState({ ...window.history.state, booking: true }, '');
    setBooking({ listing, unit });
  }, []);
  const closeBooking = useCallback(() => {
    if (window.history.state?.booking) window.history.back();
    else setBooking(null);
  }, []);
  // From the window to the residence's own page; "back" there returns to the home page
  const showBookingDetails = () => {
    const { listing, unit } = booking;
    window.history.replaceState({ stay: listing.id }, '', `${STAY_PATH}${listing.id}${unit ? `?appart=${unit.id}` : ''}`);
    setBooking(null);
    setStayPageId(listing.id);
  };
  const leaveStayPage = useCallback(() => {
    if (window.history.state?.stay) window.history.back();
    else { window.history.pushState(null, '', '/'); setStayPageId(null); }
  }, []);
  // Menu buttons that scroll the home page first bring the guest back to it
  const fromHome = (fn) => (...args) => {
    if (!stayIdFromPath()) return fn(...args);
    window.history.pushState(null, '', '/');
    setStayPageId(null);
    setTimeout(() => fn(...args), 80);
  };
  const [showCreateListingModal, setShowCreateListingModal] = useState(false);
  const [showMyStays, setShowMyStays] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((toastData) => {
    setToast(toastData);
    setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  // Save favorites to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('atlassi-saved-ids', JSON.stringify(savedIds));
    } catch {
      // storage unavailable
    }
  }, [savedIds]);

  // Load Current User on Mount
  useEffect(() => {
    const verifyToken = emailLinkToken('verify');
    if (verifyToken) {
      clearHash(); // a link works once
      auth.verifyEmail(verifyToken)
        .then((res) => {
          localStorage.setItem('atlassi-token', res.data.token);
          setCurrentUser(res.data.user);
          showToast({ type: 'success', message: t('auth.verified') });
        })
        .catch((err) => showToast({ type: 'error', message: err.code ? t(`auth.errors.${err.code}`) : err.message }));
      return;
    }
    if (emailLinkToken('reset')) clearHash();

    const token = localStorage.getItem('atlassi-token');
    if (token) {
      auth.me()
        .then((res) => {
          if (res?.data?.user) {
            setCurrentUser(res.data.user);
          }
        })
        .catch(() => {
          localStorage.removeItem('atlassi-token');
          setCurrentUser(null);
        });
    }
    // Runs once: later language changes must not repeat it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toggle Favorite
  const handleToggleSave = (id) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      showToast({
        type: exists ? 'info' : 'success',
        message: exists ? t('toasts.removedFromSaved') : t('toasts.savedToCollection')
      });
      return next;
    });
  };

  useEffect(() => {
    listingsApi.getAll({ purpose: 'STAY', sort: 'newest' })
      .then((res) => setAllListings((res.data || []).filter((l) => l.purpose === 'STAY')))
      .catch((err) => {
        console.error('Failed to load the stays:', err);
        setError(t('portfolio.loadError'));
      })
      .finally(() => setLoading(false));
    // Runs once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [staySearch, setStaySearch] = useState(null); // dates sent from the top search box
  const stays = allListings;
  const [units, setUnits] = useState([]); // the apartments, when the site has one residence
  // A saved id is a stay (18) or one apartment of it ("18-5")
  const placesOf = useCallback((ids) => ids.map((id) => {
    const [listingId, unitId] = String(id).split('-').map(Number);
    const listing = allListings.find((l) => l.id === listingId);
    const unit = unitId ? units.find((u) => u.id === unitId) : null;
    return listing && (!unitId || unit) ? { id, listing, unit } : null;
  }).filter(Boolean), [allListings, units]);
  const savedListings = useMemo(() => placesOf(savedIds), [placesOf, savedIds]);

  // Shared and saved lists ignore the search filters, so nothing in them goes missing
  const displayedListings = useMemo(() => {
    if (sharedIds) return placesOf(sharedIds);
    if (showFavoritesOnly) return savedListings;
    return [];
  }, [placesOf, savedListings, showFavoritesOnly, sharedIds]);
  const showList = Boolean(sharedIds) || showFavoritesOnly;

  const closeSharedList = useCallback(() => {
    setSharedIds(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('liste')) {
      url.searchParams.delete('liste');
      window.history.replaceState(null, '', url);
    }
  }, []);

  const showAllListings = () => {
    closeSharedList();
    setShowFavoritesOnly(false);
  };

  const scrollToListings = () => document.getElementById('discover')?.scrollIntoView();
  const scrollToStays = () => document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth' });

  const scrollToAbout = () => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
  const goHome = () => { showAllListings(); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const showSavedHomes = () => {
    closeSharedList();
    setShowFavoritesOnly((on) => !on);
    setTimeout(scrollToListings, 60); // the list shows after this render
  };

  const shareSavedHomes = async () => {
    const url = `${window.location.origin}/?liste=${savedListings.map((l) => l.id).join(',')}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: t('home.sharedTitle'), url });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast({ type: 'success', message: t('home.linkCopied') });
    } catch {
      showToast({ type: 'error', message: t('home.linkFailed') });
    }
  };

  const openCreateListing = () => (currentUser ? setShowCreateListingModal(true) : setShowAuthModal(true));
  const openOwnerSpace = () => { window.location.href = '/espace-proprietaire'; };
  const openMyStays = () => (currentUser ? setShowMyStays(true) : setShowAuthModal(true));

  const handleLogout = async () => {
    try {
      await auth.logout();
    } catch {
      // ignore
    }
    localStorage.removeItem('atlassi-token');
    setCurrentUser(null);
    showToast({ type: 'info', message: t('toasts.signedOut') });
  };

  const handleListingCreated = (newListing) => {
    if (newListing?.purpose === 'STAY') setAllListings((prev) => [newListing, ...prev]);
  };


  return (
    <div className="atl min-h-screen text-ink flex flex-col font-sans pb-24 lg:pb-0 lg:ps-[136px]">

      <Toast toast={toast} onClose={() => setToast(null)} />
      <TeamMessage user={currentUser} />

      <Navbar
        currentUser={currentUser}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenCreateListing={openCreateListing}
        onOpenOwnerSpace={openOwnerSpace}
        onOpenMyStays={openMyStays}
        onLogout={handleLogout}
        onShowStays={fromHome(scrollToStays)}
        onShowAbout={fromHome(scrollToAbout)}
      />
      <SideRail
        page={stayPageId ? 'stay' : 'home'}
        savedCount={savedIds.length}
        savedActive={showFavoritesOnly}
        onHome={fromHome(goHome)}
        onStays={fromHome(() => { showAllListings(); setTimeout(scrollToStays, 60); })}
        onSaved={fromHome(showSavedHomes)}
        onTrips={openMyStays}
        onAbout={fromHome(scrollToAbout)}
      />

      {stayPageId ? (
        <main id="top" className="fade flex-1 lg:pt-16">
          <StayPage key={stayPageId} id={stayPageId} currentUser={currentUser} onOpenAuth={() => setShowAuthModal(true)} onBack={leaveStayPage} onChoose={openBooking} />
        </main>
      ) : (
      <main id="top" className="flex-1">
        <Hero
          stays={stays}
          user={currentUser}
          onBrowse={scrollToStays}
          onOpen={openProperty}
          onSearchStays={(search) => {
            closeSharedList();
            setShowFavoritesOnly(false);
            setStaySearch({ ...search, at: Date.now() });
            requestAnimationFrame(() => document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
          }}
        />

        {showList && (
        <section id="discover" className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-14 scroll-mt-14 lg:scroll-mt-0">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 mb-6">
            <h2 className="font-display font-semibold text-brand text-3xl sm:text-[2.5rem] leading-tight text-balance">
              {sharedIds ? t('home.sharedTitle') : t('reserve.savedTitle')}
            </h2>
            <p className="text-sm text-muted" aria-live="polite">
              {t('stay.results', displayedListings.length)}
              <button type="button" onClick={showAllListings} className="ms-3 text-dome hover:underline font-medium cursor-pointer">
                {t('portfolio.viewAll')}
              </button>
            </p>
          </div>

          {displayedListings.length === 0 ? (
            <div className="mt-8 text-center py-14 px-6 soft rounded-[32px]">
              <HelpCircle className="w-8 h-8 text-dome mx-auto mb-4" aria-hidden="true" />
              <h3 className="font-display font-semibold text-xl text-balance">
                {sharedIds ? t('home.sharedMissing') : t('reserve.familyEmpty')}
              </h3>
              <button
                type="button"
                onClick={() => { showAllListings(); setTimeout(scrollToStays, 60); }}
                className="mt-7 px-6 py-3 rounded-full bg-white border border-line hover:border-brand text-sm font-semibold transition-colors cursor-pointer"
              >
                {t('portfolio.viewAll')}
              </button>
            </div>
          ) : (
            <motion.div layout className="mt-8 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
              <AnimatePresence>
                {displayedListings.map(({ id, listing: property, unit }) => (unit ? (
                  <UnitCard key={id} unit={unit} residence={property} onOpen={() => openBooking(property, unit)} isSaved={savedIds.includes(id)} onToggleSave={handleToggleSave} />
                ) : (
                  <PropertyCard
                    key={id}
                    property={property}
                    onOpen={openProperty}
                    isSaved={savedIds.includes(property.id)}
                    onToggleSave={handleToggleSave}
                  />
                )))}
              </AnimatePresence>
            </motion.div>
          )}
        </section>
        )}

        <StaysSection
          key={staySearch?.at || 'stays'}
          search={staySearch}
          stays={stays}
          savedIds={savedIds}
          onOpen={(listing, unit) => (unit ? openBooking(listing, unit) : openProperty(listing))}
          onToggleSave={handleToggleSave}
          onAdd={openCreateListing}
          onUnits={setUnits}
          loading={loading}
          error={error}
        />

        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 grid lg:grid-cols-2 gap-8 lg:gap-7">
          <Reveal><FamilyPanel saved={savedListings} onShare={shareSavedHomes} onBrowse={scrollToStays} onOpen={(listing, unit) => (unit ? openBooking(listing, unit) : openProperty(listing))} /></Reveal>
          <div className="flex flex-col gap-7">
            <AmenityTiles units={units} />
            <Reveal className="flex-1 grid"><MapPanel stay={stays[0]} /></Reveal>
          </div>
        </div>

        <AboutSection />
      </main>
      )}

      <footer className="px-4 sm:px-6 lg:px-8 pb-6 mt-8">
        <div className="max-w-[1256px] mx-auto bg-brand text-white rounded-[36px] px-7 sm:px-10 py-9 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <Logo light />
            <p className="mt-4 text-sm text-mist">{t('footer.copyright')} · {translateCity('Laayoune')}</p>
          </div>
          <nav className="flex flex-wrap gap-x-7 gap-y-3 text-sm">
            <a href="/#stays" className="hover:underline">{t('reserve.nav')}</a>
            <a href="/#about" className="hover:underline">{t('home.navAbout')}</a>
            <a href="/confidentialite" className="hover:underline">{t('footer.privacy')}</a>
            <a href="#top" className="hover:underline">{t('footer.top')}</a>
          </nav>
        </div>
        <details className="max-w-[1256px] mx-auto px-7 sm:px-10 mt-3 text-xs text-muted">
          <summary className="cursor-pointer w-fit py-1">{t('look.credits')}</summary>
          <p className="py-1.5 leading-relaxed">
            {t('look.creditsText')}{' '}
            {CREDITS.map(([name, url]) => <span key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="underline" dir="ltr">{name}</a>{' · '}</span>)}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline" dir="ltr">CC BY-SA 4.0</a>
          </p>
          <p className="pb-1.5">
            {t('look.weatherFrom')}{' '}
            <a href="https://api.met.no/" target="_blank" rel="noopener noreferrer" className="underline" dir="ltr">api.met.no</a>{' · '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline" dir="ltr">CC BY 4.0</a>
          </p>
        </details>
      </footer>

      <MobileTabs
        page={stayPageId ? 'stay' : 'home'}
        onHome={fromHome(goHome)}
        savedCount={savedIds.length}
        savedActive={showFavoritesOnly}
        onStays={fromHome(() => { showAllListings(); setTimeout(scrollToStays, 60); })}
        onSaved={fromHome(showSavedHomes)}
        onTrips={openMyStays}
      />

      {/* MODALS */}
      <AnimatePresence>
        {booking && (
          <BookingWindow
            key="booking"
            property={booking.listing}
            unit={booking.unit}
            currentUser={currentUser}
            covered={showAuthModal || showMyStays}
            onOpenAuth={() => setShowAuthModal(true)}
            onClose={closeBooking}
            onDetails={stayPageId ? null : showBookingDetails}
            onTrips={() => { closeBooking(); setShowMyStays(true); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCreateListingModal && (
          <CreateListingModal
            onClose={() => setShowCreateListingModal(false)}
            currentUser={currentUser}
            onListingCreated={handleListingCreated}
            onShowToast={showToast}
            onOpenAuth={() => setShowAuthModal(true)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMyStays && <MyStaysModal onClose={() => setShowMyStays(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {showAuthModal && (
          <AuthModal
            resetToken={resetToken}
            onClose={() => { setShowAuthModal(false); setResetToken(null); }}
            onAuthSuccess={(user) => {
              setCurrentUser(user);
              if (goToOwnerSpace && user?.ownsStays) window.location.assign('/espace-proprietaire');
            }}
            onShowToast={showToast}
          />
        )}
      </AnimatePresence>

    </div>
  );
}

export default App;
