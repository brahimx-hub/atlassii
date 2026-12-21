const DAY = 86400000;
export const nightsBetween = (from, to) => (from && to ? Math.round((Date.parse(to) - Date.parse(from)) / DAY) : 0);

// The same price rule as the server: nights × the nightly price, long-stay price, "call us" from a length
export { cleanPricingRule, needsCall, nightlyPriceFor, nightsByPrice, priceForStay } from '../../../shared/stayPrice';
