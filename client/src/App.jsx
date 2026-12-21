import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle, Plus } from 'lucide-react';
import './App.css';

import { auth, listingsApi } from './lib/api';
import { useLanguage } from './lib/i18n';
import { listingCover, tallCover } from './lib/listingPhoto';
import { readPreviousVisit, recordVisit, changesSince } from './lib/visitHistory';
import { Navbar } from './components/Navbar';
import { MobileTabs } from './components/MobileTabs';
import { Logo } from './components/Logo';
import {
  UpdatesSection, FamilySection, NeighborhoodsSection, RequestSection, AboutSection, SellSection, StaysSection
} from './components/HomeSections';
import { Hero } from './components/Hero';
import { FilterBar } from './components/FilterBar';
import { PropertyCard } from './components/PropertyCard';
import { PropertyDetailModal } from './components/PropertyDetailModal';
import { StayPage, STAY_PATH, stayIdFromPath } from './components/StayPage';
import { OfferModal } from './components/OfferModal';
import { CreateListingModal } from './components/CreateListingModal';
import { CreateRequestModal } from './components/CreateRequestModal';
import { AuthModal } from './components/AuthModal';
import { MyStaysModal } from './components/MyStaysModal';
import { Toast } from './components/Toast';
import { TeamMessage } from './components/TeamMessage';

function emailLinkToken(kind) {
  return new URLSearchParams(window.location.hash.slice(1)).get(kind);
}

const clearHash = () => window.history.replaceState(null, '', window.location.pathname + window.location.search);

export function App() {
  const { t, translateCity } = useLanguage();

  // State: Authentication
  const [currentUser, setCurrentUser] = useState(null);
  // A password link from an email opens the sign-in window on the right step
  const [resetToken, setResetToken] = useState(() => emailLinkToken('reset'));
  const [goToOwnerSpace] = useState(() => emailLinkToken('next') === 'owner');
  const [showAuthModal, setShowAuthModal] = useState(() => Boolean(resetToken));

  // State: Data
  const [listings, setListings] = useState([]);
  const [allListings, setAllListings] = useState([]); // unfiltered, for updates, areas and saved homes
  const [previousVisit] = useState(readPreviousVisit);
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
    return raw ? raw.split(',').map(Number).filter(Boolean) : null;
  });

  // State: Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [purpose, setPurpose] = useState('ALL'); // 'ALL' | 'SALE' | 'RENT'
  const [city, setCity] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [sort, setSort] = useState('newest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minBedrooms, setMinBedrooms] = useState('');
  const [titleStatus, setTitleStatus] = useState('');

  // State: Modals & Overlays
  const [selectedProperty, setSelectedProperty] = useState(null);
  // A stay opens on its own page (/sejour/18); everything else in the window
  const [stayPageId, setStayPageId] = useState(() => stayIdFromPath());
  const homeScroll = useRef(0);
  useEffect(() => {
    const sync = () => {
      const id = stayIdFromPath();
      setStayPageId(id);
      if (!id) setTimeout(() => window.scrollTo({ top: homeScroll.current }), 60); // back where the guest was
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const openProperty = useCallback((property) => {
    if (property?.purpose !== 'STAY') return setSelectedProperty(property);
    setSelectedProperty(null);
    homeScroll.current = window.scrollY;
    window.history.pushState({ stay: property.id, from: window.scrollY }, '', `${STAY_PATH}${property.id}`);
    setStayPageId(property.id);
  }, []);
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
  const [offerProperty, setOfferProperty] = useState(null);
  const [showCreateListingModal, setShowCreateListingModal] = useState(false);
  const [showCreateRequestModal, setShowCreateRequestModal] = useState(false);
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

  // Fetch Listings from backend API
  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (purpose !== 'ALL') params.purpose = purpose;
      if (city) params.city = city;
      if (propertyType) params.type = propertyType;
      if (sort) params.sort = sort;
      if (minPrice) params.minPrice = minPrice;
      if (maxPrice) params.maxPrice = maxPrice;
      if (minBedrooms) params.minBedrooms = minBedrooms;
      if (titleStatus) params.titleStatus = titleStatus;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await listingsApi.getAll(params);
      setListings(res.data || []);
    } catch (err) {
      console.error('Failed to load listings:', err);
      setError(t('portfolio.loadError'));
    } finally {
      setLoading(false);
    }
  }, [purpose, city, propertyType, sort, minPrice, maxPrice, minBedrooms, titleStatus, searchQuery, t]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchListings();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchListings]);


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
    listingsApi.getAll({ sort: 'newest' })
      .then((res) => {
        const all = res.data || [];
        setAllListings(all);
        if (all.length > 0) recordVisit(all, previousVisit);
      })
      .catch((err) => console.error('Failed to load the overview:', err));
  }, [previousVisit]);

  const changes = useMemo(() => changesSince(previousVisit, allListings), [previousVisit, allListings]);
  const [staySearch, setStaySearch] = useState(null); // dates sent from the top search box
  const stays = useMemo(() => allListings.filter((l) => l.purpose === 'STAY'), [allListings]);
  const savedListings = useMemo(() => allListings.filter((l) => savedIds.includes(l.id)), [allListings, savedIds]);

  const neighborhoods = useMemo(() => {
    const areas = new Map();
    allListings.forEach((l) => {
      const name = l.neighborhood?.trim();
      if (!name) return;
      const photo = listingCover(l);
      const cover = tallCover(photo?.src) ? null : photo; // designed covers already carry text
      const area = areas.get(name);
      if (area) {
        area.count += 1;
        area.cover ||= cover;
      } else areas.set(name, { name, count: 1, cover });
    });
    return [...areas.values()].sort((x, y) => y.count - x.count);
  }, [allListings]);

  // Shared and saved lists ignore the search filters, so nothing in them goes missing
  const displayedListings = useMemo(() => {
    if (sharedIds) return allListings.filter((l) => sharedIds.includes(l.id));
    if (showFavoritesOnly) return savedListings;
    return listings.filter((l) => l.purpose !== 'STAY'); // stays have their own section
  }, [listings, allListings, savedListings, showFavoritesOnly, sharedIds]);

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

  // Sale and rent budgets are on different scales, so a switch clears them
  const changePurpose = (next) => {
    showAllListings();
    if (next === purpose) return;
    setPurpose(next);
    setMinPrice('');
    setMaxPrice('');
  };

  const showSavedHomes = () => {
    closeSharedList();
    setShowFavoritesOnly((on) => !on);
    scrollToListings();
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
  const openCreateRequest = () => (currentUser ? setShowCreateRequestModal(true) : setShowAuthModal(true));
  const openOwnerSpace = () => { window.location.href = '/espace-proprietaire'; };
  const openMyStays = () => (currentUser ? setShowMyStays(true) : setShowAuthModal(true));

  const handleResetFilters = () => {
    setSearchQuery('');
    setPurpose('ALL');
    setCity('');
    setPropertyType('');
    setSort('newest');
    setMinPrice('');
    setMaxPrice('');
    setMinBedrooms('');
    setTitleStatus('');
    showAllListings();
  };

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
    setListings((prev) => [newListing, ...prev]);
    setAllListings((prev) => [newListing, ...prev]);
    setSelectedProperty(newListing);
  };


  return (
    <div className="min-h-screen bg-white text-ink flex flex-col font-sans pb-16 md:pb-0">

      <Toast toast={toast} onClose={() => setToast(null)} />
      <TeamMessage user={currentUser} />

      <Navbar
        currentUser={currentUser}
        savedCount={savedIds.length}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenCreateListing={openCreateListing}
        onOpenCreateRequest={openCreateRequest}
        onOpenOwnerSpace={openOwnerSpace}
        onOpenMyStays={openMyStays}
        onLogout={handleLogout}
        onFilterByPurpose={fromHome(changePurpose)}
        onShowFavoritesOnly={fromHome(showSavedHomes)}
        isFavoritesFilterActive={showFavoritesOnly}
        solid={Boolean(stayPageId)}
      />

      {stayPageId ? (
        <main id="top" className="flex-1 bg-[#fbfcfc] pt-20">
          <StayPage key={stayPageId} id={stayPageId} currentUser={currentUser} onOpenAuth={() => setShowAuthModal(true)} onBack={leaveStayPage} />
        </main>
      ) : (
      <main id="top" className="flex-1">
        <Hero
          searchQuery={searchQuery}
          setSearchQuery={(q) => { setSearchQuery(q); showAllListings(); }}
          purpose={purpose}
          setPurpose={changePurpose}
          maxPrice={maxPrice}
          setMaxPrice={(p) => { setMaxPrice(p); showAllListings(); }}
          propertyType={propertyType}
          setPropertyType={(type) => { setPropertyType(type); showAllListings(); }}
          neighborhoods={neighborhoods}
          onSearch={scrollToListings}
          stays={stays}
          onSearchStays={(search) => {
            setStaySearch({ ...search, at: Date.now() });
            requestAnimationFrame(() => document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
          }}
        />

        <UpdatesSection
          changes={changes}
          isReturning={previousVisit !== null}
          latest={allListings}
          onOpen={openProperty}
        />

        <section id="discover" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 mb-6">
            <h2 className="font-display font-semibold text-3xl sm:text-4xl leading-tight tracking-tight text-balance">
              {sharedIds
                ? t('home.sharedTitle')
                : showFavoritesOnly
                ? t('portfolio.savedHomesTitle')
                : t('home.listingsTitle')}
            </h2>
            <p className="text-sm text-muted" aria-live="polite">
              {t('portfolio.showingCount', displayedListings.length)}
              {(showFavoritesOnly || sharedIds) && (
                <button type="button" onClick={showAllListings} className="ms-3 text-dome hover:underline font-medium cursor-pointer">
                  {t('portfolio.viewAll')}
                </button>
              )}
            </p>
          </div>

          {!showFavoritesOnly && !sharedIds && (
            <FilterBar
              purpose={purpose}
              setPurpose={changePurpose}
              city={city}
              setCity={setCity}
              propertyType={propertyType}
              setPropertyType={setPropertyType}
              sort={sort}
              setSort={setSort}
              minPrice={minPrice}
              setMinPrice={setMinPrice}
              maxPrice={maxPrice}
              setMaxPrice={setMaxPrice}
              minBedrooms={minBedrooms}
              setMinBedrooms={setMinBedrooms}
              titleStatus={titleStatus}
              setTitleStatus={setTitleStatus}
              onReset={handleResetFilters}
            />
          )}

          <div className="mt-8">
            {loading && displayedListings.length === 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12" aria-hidden="true">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="animate-pulse">
                    <div className="aspect-[3/2] bg-mist rounded-3xl" />
                    <div className="h-6 bg-mist rounded-full w-1/2 mt-5" />
                    <div className="h-4 bg-mist rounded-full w-3/4 mt-3" />
                  </div>
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="p-10 text-center bg-canvas rounded-3xl max-w-xl mx-auto">
                <p className="text-ink mb-5">{error}</p>
                <button
                  type="button"
                  onClick={fetchListings}
                  className="px-6 py-3 bg-brand hover:bg-brand-soft text-white text-sm font-semibold rounded-full transition-colors cursor-pointer"
                >
                  {t('portfolio.tryReloading')}
                </button>
              </div>
            )}

            {!loading && !error && displayedListings.length === 0 && (
              <div className="text-center py-14 px-6 bg-canvas rounded-3xl">
                <HelpCircle className="w-8 h-8 text-dome mx-auto mb-4" aria-hidden="true" />
                <h3 className="font-display font-semibold text-xl text-balance">
                  {sharedIds ? t('home.sharedMissing') : showFavoritesOnly ? t('home.familyEmpty') : t('portfolio.noResidencesTitle')}
                </h3>
                {!sharedIds && !showFavoritesOnly && (
                  <p className="mt-3 text-muted max-w-md mx-auto leading-relaxed">{t('portfolio.noResidencesDesc')}</p>
                )}
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-6 py-3 rounded-full bg-white border border-line hover:border-brand text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {sharedIds || showFavoritesOnly ? t('portfolio.viewAll') : t('portfolio.clearAllFilters')}
                  </button>
                  {!sharedIds && !showFavoritesOnly && (
                    <button
                      type="button"
                      onClick={openCreateRequest}
                      className="px-6 py-3 rounded-full bg-brand hover:bg-brand-soft text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      {t('home.requestCta')}
                    </button>
                  )}
                </div>
              </div>
            )}

            {!error && displayedListings.length > 0 && (
              <motion.div layout className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12">
                <AnimatePresence>
                  {displayedListings.map((property) => (
                    <PropertyCard
                      key={property.id}
                      property={property}
                      onOpen={openProperty}
                      isSaved={savedIds.includes(property.id)}
                      onToggleSave={handleToggleSave}
                    />
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </section>

        <StaysSection
          key={staySearch?.at || 'stays'}
          search={staySearch}
          stays={stays}
          savedIds={savedIds}
          onOpen={openProperty}
          onToggleSave={handleToggleSave}
          onAdd={openCreateListing}
        />

        <FamilySection
          saved={savedListings}
          onShare={shareSavedHomes}
          onBrowse={scrollToListings}
          onOpen={openProperty}
        />

        <NeighborhoodsSection
          neighborhoods={neighborhoods}
          onSelect={(name) => { handleResetFilters(); setSearchQuery(name); scrollToListings(); }}
        />

        <RequestSection onCreate={openCreateRequest} />
        <AboutSection />
        <SellSection onPost={openCreateListing} />
      </main>
      )}

      <footer className="bg-brand text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <Logo light />
            <p className="mt-4 text-sm text-mist">{t('footer.copyright')} · {translateCity('Laayoune')}</p>
          </div>
          <nav className="flex flex-wrap gap-x-7 gap-y-3 text-sm">
            <button type="button" onClick={() => { changePurpose('SALE'); scrollToListings(); }} className="hover:underline cursor-pointer">{t('nav.buy')}</button>
            <button type="button" onClick={() => { changePurpose('RENT'); scrollToListings(); }} className="hover:underline cursor-pointer">{t('nav.rent')}</button>
            <a href="#stays" className="hover:underline">{t('stay.navLabel')}</a>
            <a href="#about" className="hover:underline">{t('home.navAbout')}</a>
            <a href="/confidentialite" className="hover:underline">{t('footer.privacy')}</a>
            <a href="/admin" className="hover:underline">Admin</a>
            <a href="#top" className="hover:underline">{t('footer.top')}</a>
          </nav>
        </div>
      </footer>

      <MobileTabs
        savedCount={savedIds.length}
        savedActive={showFavoritesOnly}
        onHomes={fromHome(() => { showAllListings(); scrollToListings(); })}
        onSaved={fromHome(showSavedHomes)}
        onPost={openCreateListing}
      />

      {/* MODALS */}
      <AnimatePresence>
        {selectedProperty && (
          <PropertyDetailModal
            property={selectedProperty}
            onClose={() => setSelectedProperty(null)}
            isSaved={savedIds.includes(selectedProperty.id)}
            onToggleSave={handleToggleSave}
            onOpenOffer={(prop) => {
              setSelectedProperty(null);
              setOfferProperty(prop);
            }}
            currentUser={currentUser}
            onShowToast={showToast}
            onOpenAuth={() => setShowAuthModal(true)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {offerProperty && (
          <OfferModal
            property={offerProperty}
            onClose={() => setOfferProperty(null)}
            currentUser={currentUser}
            onShowToast={showToast}
            onOpenAuth={() => setShowAuthModal(true)}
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
        {showCreateRequestModal && (
          <CreateRequestModal
            onClose={() => setShowCreateRequestModal(false)}
            currentUser={currentUser}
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
