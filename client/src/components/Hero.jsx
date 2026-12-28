import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, ChevronDown, ChevronLeft, ChevronRight, MapPin, Search, Users } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { listingCover } from '../lib/listingPhoto';
import { cityLight } from '../lib/cityLight';
import { useWeather } from '../lib/useWeather';
import { Blob } from './Blob';
import { ListingCover } from './ListingCover';
import { WeatherNow } from './WeatherNow';

const STAY_BUDGETS = [200, 300, 500, 800, 1200];
const todayLocal = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
const FIELD = 'block min-w-0 px-4 py-2 rounded-2xl hover:bg-canvas transition-colors';

function DateField({ label, value, min, onChange }) {
  return (
    <label className={FIELD}>
      <span className="block text-xs text-muted">{label}</span>
      <input type="date" value={value} min={min} onChange={(e) => onChange(e.target.value)} className="w-full bg-transparent text-sm font-medium text-ink py-0.5 cursor-pointer" />
    </label>
  );
}

function SelectField({ label, value, onChange, children }) {
  return (
    <label className={`relative ${FIELD}`}>
      <span className="block text-xs text-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="appearance-none w-full bg-transparent text-sm font-medium text-ink pe-6 py-0.5 truncate cursor-pointer">
        {children}
      </select>
      <ChevronDown className="w-4 h-4 text-muted absolute end-4 bottom-3 pointer-events-none" aria-hidden="true" />
    </label>
  );
}

function SearchBox({ stays, onSearch }) {
  const { t, translateType, formatPrice } = useLanguage();
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [type, setType] = useState('ALL');
  const [price, setPrice] = useState('');
  const [sort, setSort] = useState('BEST');
  const types = [...new Set(stays.map((s) => s.type))];
  const today = todayLocal();
  const pickArrival = (value) => {
    setCheckIn(value);
    if (value && (!checkOut || checkOut <= value)) setCheckOut(nextDay(value));
  };
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSearch({ checkIn, checkOut, guests, type, maxPrice: price ? Number(price) : null, sort }); }}
      className="soft rounded-[32px] p-3 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_1fr_1.1fr_1.1fr_auto] gap-1 items-center"
    >
      <DateField label={t('stay.checkIn')} value={checkIn} min={today} onChange={pickArrival} />
      <DateField label={t('stay.checkOut')} value={checkOut} min={checkIn ? nextDay(checkIn) : nextDay(today)} onChange={setCheckOut} />
      <SelectField label={t('stay.guests')} value={guests} onChange={(v) => setGuests(Number(v))}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{t('stay.guestCount', n)}</option>)}
      </SelectField>
      <SelectField label={t('stay.typeLabel')} value={type} onChange={setType}>
        <option value="ALL">{t('stay.anyType')}</option>
        {types.map((ty) => <option key={ty} value={ty}>{translateType(ty)}</option>)}
      </SelectField>
      <SelectField label={t('stay.priceLabel')} value={price} onChange={setPrice}>
        <option value="">{t('home.budgetAny')}</option>
        {STAY_BUDGETS.map((b) => <option key={b} value={String(b)}>{t('home.budgetUpTo', formatPrice(b, 'STAY'))}</option>)}
      </SelectField>
      <SelectField label={t('stay.sortLabel')} value={sort} onChange={setSort}>
        <option value="BEST">{t('stay.sortBest')}</option>
        <option value="CHEAP">{t('stay.sortCheap')}</option>
        <option value="DEAR">{t('stay.sortDear')}</option>
      </SelectField>
      <button type="submit" className="col-span-2 md:col-span-3 xl:col-span-1 mt-1 xl:mt-0 px-6 h-14 rounded-full bg-dome hover:bg-dome-dark text-white text-sm font-semibold whitespace-nowrap inline-flex items-center justify-center gap-2 transition-colors cursor-pointer">
        <Search className="w-4 h-4" aria-hidden="true" />{t('stay.heroSearch')}
      </button>
    </form>
  );
}

const turn = (seconds) => ({ '--at': `${seconds}s` });
const SCENES = ['day', 'sunset', 'night'];
const ART = '/media/design/';
const SKY = { day: `${ART}painted-sun.webp`, sunset: `${ART}painted-sun.webp`, night: `${ART}laayoune-moon.webp` };
// Darker behind the words at night, where the city lights are bright
const VEIL = {
  wide: {
    day: 'bg-[radial-gradient(72%_62%_at_14%_18%,rgb(9_48_66/0.78),rgb(9_48_66/0.34)_58%,transparent)]',
    sunset: 'bg-[radial-gradient(72%_54%_at_16%_18%,rgb(9_40_60/0.5),rgb(9_40_60/0.2)_60%,transparent)]',
    night: 'bg-[radial-gradient(80%_80%_at_12%_16%,rgb(6_22_40/0.92),rgb(6_22_40/0.62)_50%,transparent)]',
  },
  tall: {
    day: 'bg-[linear-gradient(rgb(9_48_66/0.66),rgb(9_48_66/0.3)_40%,transparent_60%)]',
    sunset: 'bg-[linear-gradient(rgb(9_40_60/0.45),transparent_45%)]',
    night: 'bg-[linear-gradient(rgb(6_22_40/0.94),rgb(6_22_40/0.66)_42%,transparent_72%)]',
  },
};

/** The top of the home page: the painted view of Laâyoune in its light of the moment, the first price, the residence and the search box */
export function Hero({ onSearchStays, onBrowse, onOpen, stays = [], user }) {
  const { t, formatPrice, localizeListing, isRtl } = useLanguage();
  const Go = isRtl ? ArrowLeft : ArrowRight;
  const Chevron = isRtl ? ChevronLeft : ChevronRight;
  const featured = stays.find((s) => s.isFeatured) || stays[0];
  const item = featured && localizeListing(featured);
  const prices = stays.map((s) => s.price).filter((p) => p > 0);
  // The picture follows the time in Laâyoune until the guest picks a light
  const [picked, setPicked] = useState(null);
  const [now, setNow] = useState(() => cityLight());
  useEffect(() => {
    const timer = setInterval(() => setNow(cityLight()), 60000);
    return () => clearInterval(timer);
  }, []);
  const scene = picked || now;
  const weather = useWeather();

  const picture = (
    <div className="h-full flex flex-col items-start text-white ps-8 pe-6 pt-10 pb-9 sm:ps-14 sm:pt-20 sm:pb-14">
      <p style={turn(0.35)} className="rise font-display font-semibold text-[3.4rem] sm:text-7xl xl:text-[5.5rem] leading-none">{t('look.place')}</p>
      <p style={turn(0.5)} className="rise mt-2 font-display font-medium text-xl sm:text-3xl">{t('look.line')}</p>
      <WeatherNow weather={weather} dark={now === 'night'} />
      <button type="button" onClick={onBrowse} style={turn(0.65)} className="rise mt-3 sm:mt-5 ps-6 pe-5 h-12 rounded-full bg-brand/55 hover:bg-brand/80 border-[1.5px] border-white/80 backdrop-blur-sm text-sm font-semibold inline-flex items-center gap-3 transition-colors cursor-pointer">
        {t('look.cta')}<Go className="w-4 h-4" aria-hidden="true" />
      </button>
      <div role="group" aria-label={t('look.scenes')} style={turn(0.8)} className="rise mt-auto flex items-center gap-2.5">
        {SCENES.map((key) => (
          <button key={key} type="button" onClick={() => setPicked(key)} aria-pressed={scene === key} aria-label={t(`look.${key}`)} title={t(`look.${key}`)}
            className={`shrink-0 rounded-full overflow-hidden border-[3px] border-white shadow-lg transition-all duration-500 cursor-pointer ${scene === key ? 'w-16 h-16 sm:w-[72px] sm:h-[72px]' : 'w-12 h-12 sm:w-14 sm:h-14 opacity-90 hover:opacity-100'}`}>
            <img src={`${ART}laayoune-${key}-mini.webp`} alt="" className="w-full h-full object-cover" />
          </button>
        ))}
        <span className="ms-1.5 text-sm font-semibold [text-shadow:0_1px_8px_rgb(0_0_0/0.7)]" aria-live="polite">{t(`look.${scene}`)}</span>
      </div>
    </div>
  );

  return (
    <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-7">
      <div className="lg:min-h-[76px] xl:pe-[31rem] lg:pt-[72px] xl:pt-0">
        <h1 className="rise font-display font-semibold text-brand text-[2rem] sm:text-[2.6rem] leading-[1.12] text-balance">
          {user ? t('look.hello', user.name.split(' ')[0]) : t('reserve.headline')}
        </h1>
        <p style={turn(0.12)} className="rise mt-2 text-muted text-base sm:text-lg text-pretty">{t('reserve.sub')}</p>
      </div>

      <div className="relative mt-5 lg:mt-7 lg:h-[600px]">
        <Blob shape="tall" id="atl-hero-tall" src={`${ART}laayoune-${scene}-tall.webp`} eager veil={VEIL.tall[scene]} className="unveil sm:hidden h-[490px]" style={turn(0.15)}>{picture}</Blob>
        <Blob shape="wide" id="atl-hero-wide" src={`${ART}laayoune-${scene}.webp`} eager veil={VEIL.wide[scene]} style={turn(0.15)} className="unveil hidden sm:block h-[540px] lg:h-full lg:w-[81%]">{picture}</Blob>

        <p className="hand hidden xl:block absolute end-[21%] top-0 -rotate-6 text-brand text-[1.7rem] leading-none whitespace-nowrap" aria-hidden="true">
          <span className="write block" style={turn(1)}>{t('look.note')}</span>
          <svg viewBox="0 0 120 10" style={turn(1.9)} className="write w-full h-2.5 mt-2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 6C30 1 78 2 117 5M40 9c18-3 34-3 50-2" /></svg>
        </p>

        <div className="mt-4 sm:mt-6 lg:mt-0 grid grid-cols-[1fr_1.25fr] sm:grid-cols-[14rem_1fr] gap-3 sm:gap-6 items-center lg:block">
          {prices.length > 0 && (
            <Blob shape="drop" id="atl-price" src={SKY[scene]} veil="bg-gradient-to-t from-brand/70 via-brand/35 via-45% to-transparent to-65%" style={turn(0.45)} className="unveil float h-44 sm:h-56 lg:absolute lg:end-0 lg:top-[52px] lg:h-[270px] lg:w-[232px]">
              <div className="h-full flex flex-col justify-end items-center text-center text-white pb-6 lg:pb-9 px-3">
                <span className="text-xs lg:text-sm">{t('look.from')}</span>
                <span className="font-display font-semibold text-[1.7rem] lg:text-[2.4rem] leading-tight tabular-nums">{formatPrice(Math.min(...prices))}</span>
                <span className="text-xs lg:text-sm">{t('look.perNight')}</span>
              </div>
            </Blob>
          )}
          {featured && (
            <button type="button" onClick={() => onOpen(featured)} style={turn(0.6)} className="rise group soft rounded-[28px] p-3 sm:p-4 text-start cursor-pointer lg:absolute lg:end-0 lg:bottom-9 lg:w-[292px]">
              <span className="block font-display font-semibold text-lg sm:text-xl text-brand">{t('look.featured')}</span>
              <span className="mt-2.5 flex gap-3">
                <ListingCover cover={listingCover(featured)} className="w-[72px] h-24 rounded-2xl shrink-0 hidden sm:block" />
                <span className="min-w-0 flex-1 flex flex-col gap-1.5 text-[13px] text-muted">
                  <span className="font-semibold text-sm text-ink leading-snug">{item.title}</span>
                  {featured.unitCount > 0 && <span className="inline-flex items-center gap-1.5"><BedDouble className="w-4 h-4 shrink-0" aria-hidden="true" />{t('stay.roomsCount', featured.unitCount)}</span>}
                  {featured.maxGuests > 0 && <span className="inline-flex items-center gap-1.5"><Users className="w-4 h-4 shrink-0" aria-hidden="true" />{t('look.upTo', featured.maxGuests)}</span>}
                  <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />{t('look.place')}</span>
                </span>
                <span className="self-end soft rounded-full w-10 h-10 shrink-0 grid place-items-center text-brand group-hover:text-dome transition-colors"><Chevron className="w-5 h-5" aria-hidden="true" /></span>
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="rise mt-5 lg:mt-6" style={turn(0.75)}><SearchBox stays={stays} onSearch={onSearchStays} /></div>
    </section>
  );
}

export default Hero;
