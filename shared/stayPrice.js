// What a stay costs: one rule for the server (booking totals) and the site (the price shown).
//
// A room's pricingRule (all optional):
//   longStayNights  from this many nights, every night costs longStayPrice instead of basePrice
//   longStayPrice   the nightly price for a long stay
//   callFromNights  from this many nights the stay is not booked online: the guest calls to agree a price

const positive = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** The rule kept on a room, cleaned; null when it sets nothing */
export function cleanPricingRule(rule) {
  if (!rule || typeof rule !== 'object') return null;
  const out = {};
  const nights = positive(rule.longStayNights);
  const price = positive(rule.longStayPrice);
  if (nights >= 2 && price) Object.assign(out, { longStayNights: nights, longStayPrice: price });
  const call = positive(rule.callFromNights);
  if (call >= 2) out.callFromNights = call;
  return Object.keys(out).length ? out : null;
}

/** The nightly price for a stay of this length */
export function nightlyPriceFor(unit, nights) {
  const rule = cleanPricingRule(unit?.pricingRule);
  if (rule?.longStayNights && nights >= rule.longStayNights) return rule.longStayPrice;
  return Number(unit?.basePrice) || 0;
}

/** True when a stay this long is agreed by phone rather than booked online */
export function needsCall(unit, nights) {
  const rule = cleanPricingRule(unit?.pricingRule);
  return Boolean(rule?.callFromNights && nights >= rule.callFromNights);
}

/**
 * The nights of a stay grouped by price: [{ price, nights }], in order of the first night.
 * `dayPrices` ({ '2026-12-31': 900 }) are days with their own price: it wins over the usual and long-stay prices.
 */
export function nightsByPrice(unit, checkIn, nights, dayPrices = {}) {
  const usual = nightlyPriceFor(unit, nights);
  const groups = new Map();
  for (let i = 0; i < nights; i++) {
    const day = new Date(Date.parse(`${checkIn}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10);
    const price = Number(dayPrices[day]) || usual;
    groups.set(price, (groups.get(price) || 0) + 1);
  }
  return [...groups].map(([price, count]) => ({ price, nights: count }));
}

/** The whole stay; 0 (price on request) when a night has no price */
export function priceForStay(unit, checkIn, nights, dayPrices) {
  const groups = nightsByPrice(unit, checkIn, nights, dayPrices);
  return groups.every((g) => g.price > 0) ? groups.reduce((sum, g) => sum + g.price * g.nights, 0) : 0;
}
