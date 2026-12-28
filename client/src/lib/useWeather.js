import { useEffect, useState } from 'react';
import { weatherApi } from './api';

/** The weather in Laâyoune now: undefined while asking, null when unknown. Asked again every 15 minutes. */
export function useWeather() {
  const [weather, setWeather] = useState();
  useEffect(() => {
    let live = true;
    const ask = () => {
      weatherApi.now()
        .then((res) => { if (live) setWeather(res.data || null); })
        .catch(() => { if (live) setWeather(null); });
    };
    ask();
    const timer = setInterval(() => { if (!document.hidden) ask(); }, 15 * 60000);
    return () => { live = false; clearInterval(timer); };
  }, []);
  return weather;
}
