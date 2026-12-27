import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, User, LogOut, ChevronDown, Menu, X, CheckCircle, CalendarCheck, LayoutDashboard } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';
import { Logo } from './Logo';

export function Navbar({
  currentUser,
  onOpenAuth,
  onOpenCreateListing,
  onOpenOwnerSpace,
  onOpenMyStays,
  onLogout,
  onShowStays,
  onShowAbout
}) {
  const { t, isRtl } = useLanguage();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setUserDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 lg:absolute lg:start-[136px] lg:end-0 lg:pointer-events-none z-40 bg-canvas lg:bg-transparent text-ink">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] lg:h-[88px] flex items-center justify-between lg:justify-end gap-4">
        {/* Brand */}
        <a href="/" aria-label="Atlassi" className="shrink-0 lg:hidden">
          <Logo />
        </a>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 lg:pointer-events-auto">
          
          {/* Beautiful Language Toggle (Arabic / French) */}
          <div className="hidden sm:block shrink-0"><LanguageToggle /></div>

          {/* Post Property CTA */}
          <button
            onClick={onOpenCreateListing}
            className="hidden md:inline-flex items-center gap-2 px-5 h-11 rounded-full text-sm font-medium whitespace-nowrap soft text-ink hover:text-dome transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#c2412a]" />
            <span>{t('reserve.addPlace')}</span>
          </button>

          {/* User Account / Login */}
          {currentUser ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 px-2.5 h-11 rounded-full bg-[#0d3d45] text-[#ffffff] text-xs font-medium hover:bg-[#1d5c66] transition-colors shadow-2xs cursor-pointer"
              >
                <div className="w-6 h-6 rounded-full bg-[#c2412a] text-white flex items-center justify-center font-bold text-[11px]">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <span className="max-w-[90px] truncate">{currentUser.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-300" />
              </button>

              <AnimatePresence>
                {userDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.95 }}
                    transition={{ duration: 0.16 }}
                    className={`absolute mt-2 w-56 bg-white rounded-2xl shadow-xl border border-line py-2 z-50 text-stone-800 ${
                      isRtl ? 'left-0' : 'right-0'
                    }`}
                  >
                    <div className="px-4 py-2.5 border-b border-stone-100">
                      <p className="text-xs font-semibold text-stone-900 truncate">{currentUser.name}</p>
                      <p className="text-[11px] text-stone-500 truncate">{currentUser.email}</p>
                      {currentUser.phoneVerified && (
                        <div className="flex items-center gap-1 text-[10px] text-emerald-600 mt-1 font-medium">
                          <CheckCircle className="w-3 h-3" /> {t('nav.phoneVerified')}
                        </div>
                      )}
                    </div>

                    <div className="py-1 text-xs">
                      <button
                        onClick={() => {
                          setUserDropdownOpen(false);
                          onOpenCreateListing();
                        }}
                        className="w-full text-start px-4 py-2 hover:bg-[#f4f7f6] flex items-center gap-2.5 text-stone-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#c2412a]" /> {t('reserve.addPlace')}
                      </button>
                      <button
                        onClick={() => {
                          setUserDropdownOpen(false);
                          onOpenMyStays();
                        }}
                        className="w-full text-start px-4 py-2 hover:bg-[#f4f7f6] flex items-center gap-2.5 text-stone-700 cursor-pointer"
                      >
                        <CalendarCheck className="w-3.5 h-3.5 text-stone-500" /> {t('myStays.menu')}
                      </button>
                      {currentUser.ownsStays && (
                        <button
                          onClick={() => {
                            setUserDropdownOpen(false);
                            onOpenOwnerSpace();
                          }}
                          className="w-full text-start px-4 py-2 hover:bg-[#f4f7f6] flex items-center gap-2.5 text-[#0d3d45] font-semibold cursor-pointer"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5 text-[#c2412a]" /> {t('owner.menu')}
                        </button>
                      )}
                    </div>

                    <div className="border-t border-stone-100 pt-1">
                      <button
                        onClick={() => {
                          setUserDropdownOpen(false);
                          onLogout();
                        }}
                        className="w-full text-start px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 font-medium cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> {t('nav.signOut')}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              aria-label={t('nav.signIn')}
              className="inline-flex items-center justify-center gap-2 h-11 min-w-11 px-3 sm:px-5 rounded-full text-sm font-medium whitespace-nowrap bg-brand text-white hover:bg-brand-soft transition-colors cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('nav.signIn')}</span>
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden soft w-11 h-11 flex items-center justify-center rounded-full cursor-pointer"
            aria-label={t('home.menu')}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden soft rounded-[28px] mx-3 absolute inset-x-0 px-6 py-5 flex flex-col gap-4 text-sm font-medium"
          >
            {/* Mobile Language Selector */}
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <span className="text-xs font-semibold text-stone-500">{t('nav.language')}</span>
              <LanguageToggle />
            </div>

            <button
              onClick={() => { setMobileMenuOpen(false); onShowStays(); }}
              className="text-start py-1 text-stone-700 hover:text-[#c2412a] cursor-pointer"
            >
              {t('reserve.nav')}
            </button>
            <button
              onClick={() => { setMobileMenuOpen(false); onShowAbout(); }}
              className="text-start py-1 text-stone-700 hover:text-[#c2412a] cursor-pointer"
            >
              {t('home.navAbout')}
            </button>
            {currentUser && (
              <>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenMyStays();
                  }}
                  className="text-start py-1 text-stone-700 hover:text-[#c2412a] cursor-pointer flex items-center gap-2"
                >
                  <CalendarCheck className="w-4 h-4 text-stone-500" /> {t('myStays.menu')}
                </button>
                {currentUser.ownsStays && (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenOwnerSpace();
                    }}
                    className="text-start py-1 text-[#0d3d45] font-semibold hover:text-[#c2412a] cursor-pointer flex items-center gap-2"
                  >
                    <LayoutDashboard className="w-4 h-4 text-[#c2412a]" /> {t('owner.menu')}
                  </button>
                )}
              </>
            )}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCreateListing();
              }}
              className="text-start py-2 text-[#c2412a] font-semibold flex items-center gap-2 border-t border-line pt-3 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> {t('reserve.addPlace')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default Navbar;
