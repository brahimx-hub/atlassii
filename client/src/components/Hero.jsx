import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

const BUDGETS = {
  SALE: [500000, 1000000, 1500000, 2000000, 3000000],
  RENT: [3000, 5000, 8000, 12000],
  STAY: [200, 300, 500, 800, 1200],
};
const todayLocal = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

function DateField({ label, value, min, onChange }) {
  return (
    <label className="block min-w-0 px-4 py-2 rounded-2xl hover:bg-canvas transition-colors">
      <span className="block text-xs text-muted">{label}</span>
      <input type="date" value={value} min={min} onChange={(e) => onChange(e.target.value)} className="w-full bg-transparent text-sm font-medium text-ink py-0.5 cursor-pointer" />
    </label>
  );
}

const TYPES = ['APARTMENT', 'VILLA', 'HOUSE', 'RIAD', 'STUDIO', 'LAND', 'COMMERCIAL'];

function SelectField({ label, value, onChange, children, className = '' }) {
  return (
    <label className={`relative block min-w-0 px-4 py-2 rounded-2xl hover:bg-canvas transition-colors ${className}`}>
      <span className="block text-xs text-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none w-full bg-transparent text-sm font-medium text-ink pe-6 py-0.5 truncate cursor-pointer"
      >
        {children}
      </select>
      <ChevronDown className="w-4 h-4 text-muted absolute end-4 bottom-3.5 pointer-events-none" aria-hidden="true" />
    </label>
  );
}

export function Hero({
  searchQuery, setSearchQuery,
  purpose, setPurpose,
  maxPrice, setMaxPrice,
  propertyType, setPropertyType,
  neighborhoods,
  onSearch,
  onSearchStays,
  stays = [],
}) {
  const { t, translateType, formatPrice, isRtl } = useLanguage();

  const [stayMode, setStayMode] = useState(false);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [stayType, setStayType] = useState('ALL');
  const [stayPrice, setStayPrice] = useState('');
  const [sort, setSort] = useState('BEST');
  const stayTypes = [...new Set(stays.map((s) => s.type))];
  const today = todayLocal();
  const pickArrival = (value) => {
    setCheckIn(value);
    if (value && (!checkOut || checkOut <= value)) setCheckOut(nextDay(value));
  };

  const budgetPurpose = purpose === 'RENT' ? 'RENT' : 'SALE';
  const budgets = BUDGETS[budgetPurpose];
  const typedBudget = maxPrice && !budgets.includes(Number(maxPrice)) ? Number(maxPrice) : null;

  return (
    <section className="relative isolate min-h-[620px] lg:min-h-[780px] flex flex-col justify-between pt-32 lg:pt-36 pb-8 lg:pb-12 bg-brand">
      <img
        src="/media/design/villa.jpg"
        alt=""
        fetchPriority="high"
        className={`absolute inset-0 -z-20 w-full h-full object-cover object-[78%_60%] ${isRtl ? '-scale-x-100' : ''}`}
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand/85 via-brand/25 to-brand/10" />

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="font-display font-semibold text-white text-[2.5rem] sm:text-6xl lg:text-7xl leading-[1.1] tracking-tight max-w-[15ch] text-balance">
          {t('home.headline')}
        </h1>
      </div>

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <form
          onSubmit={(e) => { e.preventDefault(); if (stayMode) onSearchStays({ checkIn, checkOut, guests, type: stayType, maxPrice: stayPrice ? Number(stayPrice) : null, sort }); else onSearch(); }}
          className="bg-white rounded-3xl p-3 sm:p-4 shadow-[0_24px_60px_-20px_rgba(13,61,69,0.45)]"
        >
          <div className={`grid grid-cols-2 gap-1 sm:gap-2 items-center ${stayMode ? 'lg:grid-cols-4' : 'lg:grid-cols-[auto_1.2fr_1fr_1fr_auto]'}`}>
            <div className={`col-span-2 flex p-1 bg-canvas rounded-full ${stayMode ? 'lg:col-span-4' : 'lg:col-span-1'}`}>
              {[['SALE', t('nav.buy')], ['RENT', t('nav.rent')]].map(([id, label]) => {
                const active = !stayMode && purpose === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => { setStayMode(false); setPurpose(active ? 'ALL' : id); }}
                    className={`flex-1 px-5 py-2.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                      active ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={stayMode}
                onClick={() => setStayMode(!stayMode)}
                className={`flex-1 px-5 py-2.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                  stayMode ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {t('stay.bookTab')}
              </button>
            </div>

            {stayMode ? (
              <>
                <DateField label={t('stay.checkIn')} value={checkIn} min={today} onChange={pickArrival} />
                <DateField label={t('stay.checkOut')} value={checkOut} min={checkIn ? nextDay(checkIn) : nextDay(today)} onChange={setCheckOut} />
                <SelectField label={t('stay.guests')} value={guests} onChange={(v) => setGuests(Number(v))}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{t('stay.guestCount', n)}</option>)}
                </SelectField>
                <SelectField label={t('stay.typeLabel')} value={stayType} onChange={setStayType}>
                  <option value="ALL">{t('stay.anyType')}</option>
                  {stayTypes.map((ty) => <option key={ty} value={ty}>{translateType(ty)}</option>)}
                </SelectField>
                <SelectField label={t('stay.priceLabel')} value={stayPrice} onChange={setStayPrice}>
                  <option value="">{t('home.budgetAny')}</option>
                  {BUDGETS.STAY.map((b) => <option key={b} value={String(b)}>{t('home.budgetUpTo', formatPrice(b, 'STAY'))}</option>)}
                </SelectField>
                <SelectField label={t('stay.sortLabel')} value={sort} onChange={setSort}>
                  <option value="BEST">{t('stay.sortBest')}</option>
                  <option value="CHEAP">{t('stay.sortCheap')}</option>
                  <option value="DEAR">{t('stay.sortDear')}</option>
                </SelectField>
              </>
            ) : (
            <>
            <label className="col-span-2 lg:col-span-1 block min-w-0 px-4 py-2 rounded-2xl hover:bg-canvas transition-colors">
              <span className="block text-xs text-muted">{t('home.where')}</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('home.wherePlaceholder')}
                className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-muted placeholder:font-normal py-0.5"
              />
            </label>

            <SelectField label={t('home.budget')} value={maxPrice} onChange={setMaxPrice}>
              <option value="">{t('home.budgetAny')}</option>
              {typedBudget && <option value={maxPrice}>{t('home.budgetUpTo', formatPrice(typedBudget, budgetPurpose))}</option>}
              {budgets.map((b) => (
                <option key={b} value={String(b)}>{t('home.budgetUpTo', formatPrice(b, budgetPurpose))}</option>
              ))}
            </SelectField>

            <SelectField label={t('home.type')} value={propertyType} onChange={setPropertyType}>
              <option value="">{t('filters.allTypes')}</option>
              {TYPES.map((type) => <option key={type} value={type}>{translateType(type)}</option>)}
            </SelectField>
            </>
            )}

            <button
              type="submit"
              className={`col-span-2 ${stayMode ? '' : 'lg:col-span-1'} px-6 py-3.5 rounded-full bg-dome hover:bg-dome-dark text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer`}
            >
              {stayMode ? t('stay.heroSearch') : t('home.search')}
            </button>
          </div>

          {!stayMode && neighborhoods.length > 0 && (
            <div className="mt-3 pt-3 border-t border-line flex items-center flex-wrap gap-2">
              <span className="text-sm text-ink px-1">{t('home.areasLabel')}</span>
              {neighborhoods.map(({ name }) => {
                const active = searchQuery === name;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSearchQuery(active ? '' : name)}
                    className={`px-4 py-2 rounded-full text-sm transition-colors cursor-pointer ${
                      active ? 'bg-brand text-white' : 'border border-line text-ink hover:border-brand'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          )}
        </form>
      </div>
    </section>
  );
}

export default Hero;
