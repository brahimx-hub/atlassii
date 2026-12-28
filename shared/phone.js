/**
 * A phone number the team can really call, or null.
 * Moroccan numbers come out as 0612345678, others as +33612345678.
 */
export function cleanPhone(raw) {
  // Arabic keyboards type ٠-٩
  const text = String(raw ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  const abroad = text.startsWith('+') || digits.startsWith('00');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (/(\d)\1{7}$/.test(digits)) return null; // 06 00 00 00 00
  if (/^2120?[5-8]\d{8}$/.test(digits)) return `0${digits.slice(-9)}`;
  if (digits.startsWith('212')) return null;
  if (abroad) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  return /^0?[5-8]\d{8}$/.test(digits) ? `0${digits.slice(-9)}` : null;
}
