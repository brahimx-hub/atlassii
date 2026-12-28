// The weather in Laâyoune from MET Norway (CC BY 4.0, credited in the footer).
// Asked by the server, so no visitor's address reaches them, and kept as long as they ask.
const URL_MET = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=27.15&lon=-13.2';
const HOUR = 3600000;
const KEEP = 20 * 60000;
const RETRY = 5 * 60000;

let series = [];
let askAgainAt = 0;
let asking = null;

/** 'partlycloudy_night' becomes one of the few skies the site can draw */
export function skyOf(code = '') {
  if (code.includes('thunder')) return 'storm';
  if (code.includes('snow') || code.includes('sleet')) return 'snow';
  if (code.includes('rain')) return 'rain';
  if (code.startsWith('fog')) return 'fog';
  if (code.startsWith('cloudy')) return 'cloudy';
  if (code.startsWith('partlycloudy')) return 'partly';
  if (code.startsWith('clearsky') || code.startsWith('fair')) return 'clear';
  return null;
}

/** The hour nearest to now, or null when the forecast is too old to be true */
export function weatherAt(hours, now) {
  const best = hours.reduce((a, b) => (!a || Math.abs(b.at - now) < Math.abs(a.at - now) ? b : a), null);
  return best && Math.abs(best.at - now) <= HOUR ? { temperature: Math.round(best.temperature), sky: best.sky } : null;
}

async function ask(now) {
  askAgainAt = now + RETRY;
  // MET Norway blocks callers who do not say which site they are; Vercel gives the address of the live site
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'local-weather-check/1.0';
  const res = await fetch(URL_MET, { headers: { 'User-Agent': site }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`MET Norway answered ${res.status}`);
  const body = await res.json();
  series = body.properties.timeseries.slice(0, 12).map((h) => ({
    at: Date.parse(h.time),
    temperature: h.data.instant.details.air_temperature,
    sky: skyOf(h.data.next_1_hours?.summary?.symbol_code),
  })).filter((h) => Number.isFinite(h.at) && Number.isFinite(h.temperature));
  askAgainAt = Math.max(now + KEEP, Date.parse(res.headers.get('expires')) || 0);
}

export async function currentWeather(now = Date.now()) {
  if (now >= askAgainAt) {
    asking ||= ask(now).catch((err) => console.warn('Weather skipped:', err.message)).finally(() => { asking = null; });
  }
  await asking;
  return weatherAt(series, now);
}

export function registerWeatherRoute(app) {
  app.get('/api/weather', async (_req, res) => {
    const data = await currentWeather();
    // Vercel answers everyone from one copy for 15 minutes
    res.set('Cache-Control', data ? 'public, max-age=300, s-maxage=900' : 'public, max-age=60, s-maxage=60');
    res.json({ data });
  });
}
