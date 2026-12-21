const DAY = 86400000;
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const daysFrom = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };

/** [[day, label]] → one period per run of nights with the same label: { from, to (excluded), label } */
export function runsOf(entries) {
  const out = [];
  for (const [d, label] of [...entries].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const last = out[out.length - 1];
    if (last?.to === d && last.label === label) last.to = addDays(d, 1);
    else out.push({ from: d, to: addDays(d, 1), label });
  }
  return out;
}
