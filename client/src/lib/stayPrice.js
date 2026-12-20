const DAY = 86400000;
export const nightsBetween = (from, to) => (from && to ? Math.round((Date.parse(to) - Date.parse(from)) / DAY) : 0);

/** Same rule as the server's priceForStay: nights × the nightly price */
export const priceForStay = (nightlyPrice, nights) => nights * (Number(nightlyPrice) || 0);
