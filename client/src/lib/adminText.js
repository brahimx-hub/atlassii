import { ADMIN_WORDS, ADMIN_COUNTS } from './adminWords';

/**
 * The words of /admin. The code is written in French and `tr` gives the same sentence in the chosen language:
 * tr('Bonjour {0}', name). A sentence missing from adminWords.js stays as it is.
 */
let lang = 'fr';
export const setAdminLang = (next) => { lang = next; };

export const adminLocale = () => ({ ar: 'ar-MA', fr: 'fr-FR', en: 'en-GB' }[lang]);

export function tr(text, ...values) {
  if (!text) return text;
  const [ar, en, fr] = ADMIN_WORDS[text] || [];
  return ({ ar, en, fr }[lang] || text).replace(/\{(\d)\}/g, (_, i) => values[i] ?? '');
}

/** A number with its noun: trn('nuit', 3) → « 3 nuits », "3 nights" */
export function trn(noun, n) {
  const forms = ADMIN_COUNTS[noun];
  const number = new Intl.NumberFormat(adminLocale()).format(n);
  if (lang === 'ar') {
    const [one, few, many] = forms.ar;
    return n === 1 ? one : `${number} ${n >= 2 && n <= 10 ? few : many}`;
  }
  const single = lang === 'en' ? n === 1 : n < 2;
  return `${number} ${forms[lang][single ? 0 : 1]}`;
}

export const cash = (n) => `${new Intl.NumberFormat(adminLocale()).format(n || 0)} ${lang === 'ar' ? 'درهم' : 'MAD'}`;
