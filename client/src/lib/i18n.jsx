import { useState, useEffect, useMemo, useCallback } from 'react';
import { translations as siteTranslations } from './translations';
import { english } from './translations.en';
import { setAdminLang } from './adminText';
import { LanguageContext } from './LanguageContext';
export { useLanguage } from './useLanguage';

const translations = { ...siteTranslations, en: english };
const LOCALE = { ar: 'ar-MA', fr: 'fr-FR', en: 'en-GB' };
const SITE = { langs: ['ar', 'fr'], key: 'atlassi-lang' };
// The dashboards also speak English, so they remember their own choice
const DASHBOARD = { langs: ['ar', 'fr', 'en'], key: 'atlassi-dash-lang' };

export function LanguageProvider({ children, dashboard = false }) {
  const { langs, key: storageKey } = dashboard ? DASHBOARD : SITE;
  // Read initial language from localStorage or default to French ('fr')
  const [lang, setLangState] = useState(() => {
    try {
      const saved = [storageKey, SITE.key].map((k) => localStorage.getItem(k)).find((l) => langs.includes(l));
      if (saved) {
        if (dashboard) setAdminLang(saved);
        return saved;
      }
    } catch {
      // storage unavailable
    }
    return 'fr';
  });

  const setLang = useCallback((newLang) => {
    if (!langs.includes(newLang)) return;
    if (dashboard) setAdminLang(newLang);
    setLangState(newLang);
    try {
      localStorage.setItem(storageKey, newLang);
      if (SITE.langs.includes(newLang)) localStorage.setItem(SITE.key, newLang);
    } catch {
      // storage unavailable
    }
  }, [dashboard, langs, storageKey]);

  const isRtl = lang === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';

  // Apply lang and dir to documentElement whenever language changes
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    
    // Update document title & meta description
    const currentT = translations[lang];
    if (currentT?.siteTitle) {
      document.title = currentT.siteTitle;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && currentT?.siteDescription) {
      metaDesc.setAttribute('content', currentT.siteDescription);
    }
  }, [lang, dir]);

  // Translation lookup helper: t('nav.allHomes')
  const t = useCallback((path, ...args) => {
    const keys = path.split('.');
    let curr = translations[lang];
    for (const key of keys) {
      if (curr && typeof curr === 'object' && key in curr) {
        curr = curr[key];
      } else {
        // Fallback to french
        let fallback = translations.fr;
        for (const fKey of keys) {
          if (fallback && typeof fallback === 'object' && fKey in fallback) {
            fallback = fallback[fKey];
          } else {
            return path;
          }
        }
        curr = fallback;
        break;
      }
    }
    if (typeof curr === 'function') {
      return curr(...args);
    }
    return curr ?? path;
  }, [lang]);

  // Helpers to translate metadata
  const translateCity = useCallback((cityName) => {
    if (!cityName) return '';
    const map = translations[lang].cities;
    return map[cityName] || cityName;
  }, [lang]);

  const translateType = useCallback((typeName) => {
    if (!typeName) return '';
    const map = translations[lang].types;
    return map[typeName] || map[typeName.toUpperCase()] || typeName;
  }, [lang]);

  const translateCondition = useCallback((cond) => {
    if (!cond) return '';
    const map = translations[lang].conditions;
    return map[cond] || cond;
  }, [lang]);

  const translateAmenity = useCallback((amenity) => {
    if (!amenity) return '';
    const map = translations[lang].amenities;
    return map[amenity] || amenity;
  }, [lang]);

  const translateTitleStatus = useCallback((status) => {
    if (!status) return translations[lang].filters.titled;
    const isUntitled = status.toLowerCase() === 'untitled';
    return isUntitled ? translations[lang].filters.untitled : translations[lang].filters.titled;
  }, [lang]);

  // Formatter for price with Moroccan currency
  const formatPrice = useCallback((price, purpose) => {
    if (price === null || price === undefined || isNaN(price)) return '';
    if (Number(price) === 0) return { ar: 'الثمن عند الطلب', fr: 'Prix sur demande', en: 'Price on request' }[lang];
    const locale = LOCALE[lang];
    const formattedNum = new Intl.NumberFormat(locale).format(price);
    
    if (lang === 'ar') {
      const suffix = purpose === 'RENT' ? 'درهم / شهر' : purpose === 'STAY' ? 'درهم / ليلة' : 'درهم';
      return `${formattedNum} ${suffix}`;
    } else if (lang === 'en') {
      return `${formattedNum} MAD${{ RENT: ' / month', STAY: ' / night' }[purpose] || ''}`;
    } else {
      const suffix = purpose === 'RENT' ? 'MAD / mois' : purpose === 'STAY' ? 'MAD / nuit' : 'MAD';
      return `${formattedNum} ${suffix}`;
    }
  }, [lang]);

  // Localize listing content (titles, descriptions, amenities, location)
  const localizeListing = useCallback((listing) => {
    if (!listing) return listing;
    const own = listing.i18n?.[lang]; // a listing may carry its own text per language
    
    return {
      ...listing,
      title: own?.title || listing.title,
      description: own?.description || listing.description,
      location: own?.location || listing.location,
      displayCity: translateCity(listing.city),
      displayType: translateType(listing.type),
      displayCondition: translateCondition(listing.condition),
      displayTitleStatus: translateTitleStatus(listing.titleStatus),
      displayAmenities: listing.amenities?.map(translateAmenity) || [],
      displayPrice: listing.unitCount > 0 && listing.price > 0
        ? `${{ ar: 'ابتداءً من', fr: 'À partir de', en: 'From' }[lang]} ${formatPrice(listing.price, listing.purpose)}`
        : formatPrice(listing.price, listing.purpose),
    };
  }, [lang, translateCity, translateType, translateCondition, translateTitleStatus, translateAmenity, formatPrice]);

  const contextValue = useMemo(() => ({
    lang,
    setLang,
    isRtl,
    dir,
    t,
    translateCity,
    translateType,
    translateCondition,
    translateAmenity,
    translateTitleStatus,
    formatPrice,
    localizeListing,
  }), [lang, setLang, isRtl, dir, t, translateCity, translateType, translateCondition, translateAmenity, translateTitleStatus, formatPrice, localizeListing]);

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}
