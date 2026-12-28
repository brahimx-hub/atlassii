import { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun, Thermometer } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

const ICONS = { clear: Sun, partly: CloudSun, cloudy: Cloud, fog: CloudFog, rain: CloudRain, snow: CloudSnow, storm: CloudLightning };

const NIGHT = { clear: Moon, partly: CloudMoon };

/** The temperature counts up once, then stays */
function Degrees({ value }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const run = animate(0, value, { duration: still ? 0 : 1.6, delay: still ? 0 : 0.5, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => run.stop();
  }, [value, still]);
  return <span aria-hidden="true" dir="ltr">{shown}°</span>;
}

export function WeatherNow({ weather, dark }) {
  const { t } = useLanguage();
  if (weather === null) return null;
  const Icon = (dark && NIGHT[weather?.sky]) || ICONS[weather?.sky] || Thermometer;
  const sky = weather?.sky ? t(`look.sky.${weather.sky}`) : '';
  return (
    <div className="mt-3 sm:mt-5 h-11 sm:h-14">
      {weather && (
        <p className="rise h-full inline-flex items-center gap-2.5 sm:gap-3 ps-3 pe-4 sm:ps-4 sm:pe-5 rounded-full bg-white/15 border border-white/35 backdrop-blur-md">
          <Icon className="weather-icon w-5 h-5 sm:w-7 sm:h-7 text-saffron shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span className="font-display font-semibold text-2xl sm:text-[2rem] leading-none tabular-nums"><Degrees value={weather.temperature} /><span className="sr-only">{weather.temperature} °C</span></span>
          <span className="text-[11px] sm:text-xs leading-tight font-medium">
            {sky && <span className="block font-semibold sm:text-sm">{sky}</span>}
            {t('look.now')}
          </span>
        </p>
      )}
    </div>
  );
}

export default WeatherNow;
