// Laâyoune, for the light of the picture on the home page
const LAT = 27.15;
const LNG = -13.2;
const HOUR = 3600000;
const rad = (deg) => (deg * Math.PI) / 180;

/** Sunrise and sunset in Laâyoune on the day of `now`, right to a few minutes */
export function sunTimes(now = new Date()) {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const day = (midnight - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000;
  const b = rad((360 / 365) * (day - 81));
  const equation = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  const tilt = rad(23.45 * Math.sin(b));
  const half = Math.acos((Math.sin(rad(-0.83)) - Math.sin(rad(LAT)) * Math.sin(tilt)) / (Math.cos(rad(LAT)) * Math.cos(tilt)));
  const noon = midnight + (12 - LNG / 15 - equation / 60) * HOUR;
  const span = ((half * 180) / Math.PI / 15) * HOUR;
  return { sunrise: noon - span, sunset: noon + span };
}

/** 'day', 'sunset' (from 70 minutes before to 35 after) or 'night', now in Laâyoune */
export function cityLight(now = new Date()) {
  const { sunrise, sunset } = sunTimes(now);
  const at = now.getTime();
  if (at > sunset - 70 * 60000 && at < sunset + 35 * 60000) return 'sunset';
  return at >= sunrise && at <= sunset ? 'day' : 'night';
}
