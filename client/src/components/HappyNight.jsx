import { useCallback, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import { useWindow } from '../lib/useWindow';
import { HAPPY_EVENTS } from '../../../shared/happyNight.js';
import { cleanPhone } from '../../../shared/phone.js';

const todayHere = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
const BULBS = [[30, 27], [84, 44], [142, 51], [200, 44], [254, 27], [306, 27], [360, 44], [418, 51], [476, 44], [530, 27]];

/** A string of lights, drawn: real photos of the decorations can come later */
const Lights = () => (
  <svg viewBox="0 0 560 70" aria-hidden="true" className="block w-full h-auto">
    <path d="M0 8 Q140 88 280 12 Q420 88 560 8" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
    {BULBS.map(([x, y]) => (
      <g key={x}>
        <circle cx={x} cy={y + 7} r="13" fill="var(--color-saffron)" opacity=".16" />
        <circle cx={x} cy={y + 7} r="4.5" fill="var(--color-saffron)" />
      </g>
    ))}
  </svg>
);

/** The "Happy Night" part of a stay page, for the residences that offer it */
export function HappyNight({ listing, title, currentUser }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <section id="happy-night" className="rounded-[28px] bg-brand text-white overflow-hidden scroll-mt-28">
      <Lights />
      <div className="px-6 sm:px-8 pt-2 pb-7 flex flex-col items-start gap-3">
        <h2 className="font-display font-semibold text-3xl leading-tight"><bdi>Happy Night</bdi></h2>
        <p className="max-w-[52ch] text-[15px] leading-relaxed text-white/90">{t('happy.intro')}</p>
        <button type="button" onClick={() => setOpen(true)} className="mt-2 px-6 min-h-12 rounded-full bg-saffron hover:brightness-105 text-ink text-sm font-bold cursor-pointer">{t('happy.open')}</button>
      </div>
      <AnimatePresence>{open && <HappyWindow listing={listing} title={title} currentUser={currentUser} onClose={close} />}</AnimatePresence>
    </section>
  );
}

const FIELD = 'mt-1.5 w-full min-h-12 px-4 rounded-2xl bg-white border border-line text-base text-ink focus:outline-none focus:ring-2 focus:ring-dome/40 aria-invalid:border-rose-600';
const LABEL = 'block text-sm font-semibold text-brand';

function HappyWindow({ listing, title, currentUser, onClose }) {
  const { t, lang } = useLanguage();
  const box = useRef(null);
  const id = useId();
  useWindow(box, onClose);
  const [form, setForm] = useState({ event: '', date: '', guests: '2', budget: '', name: currentUser?.name || '', phone: currentUser?.phone || '', message: '' });
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setErrors((e) => ({ ...e, [key]: undefined })); };
  const field = (key) => ({
    id: `${id}-${key}`, value: form[key], onChange: (e) => set(key, e.target.value), className: FIELD,
    'aria-invalid': errors[key] ? true : undefined, 'aria-describedby': errors[key] ? `${id}-${key}-error` : undefined
  });
  const problem = (key) => errors[key] && <p id={`${id}-${key}-error`} className="mt-1 text-sm text-rose-700">{t(`happy.errors.${key}`)}</p>;

  const submit = async (e) => {
    e.preventDefault();
    const wrong = {
      event: !form.event, date: !form.date || form.date < todayHere(), guests: !(Number(form.guests) >= 1), budget: !(Number(form.budget) >= 1),
      name: form.name.trim().length < 2, phone: !cleanPhone(form.phone)
    };
    setErrors(wrong);
    setFailed('');
    const first = Object.keys(wrong).find((key) => wrong[key]);
    if (first) return document.getElementById(`${id}-${first}`)?.focus();
    setSending(true);
    try {
      await api(`/listings/${listing.id}/happy-night`, { method: 'POST', body: JSON.stringify({ ...form, lang }) });
      setSent(true);
    } catch (err) {
      const key = err.code?.toLowerCase();
      if (key in form) setErrors({ [key]: true });
      else setFailed(t(err.code === 'LIMIT' ? 'happy.errors.limit' : 'happy.errors.send'));
    } finally {
      setSending(false);
    }
    return undefined;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
      onClick={onClose} className="fixed inset-0 z-50 bg-stone-950/65 flex items-end md:items-center justify-center md:p-6"
    >
      <motion.div
        ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}
        initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full md:max-w-[560px] max-h-[93dvh] flex flex-col bg-canvas text-ink rounded-t-[30px] md:rounded-[34px] overflow-hidden shadow-2xl outline-none"
      >
        <button type="button" onClick={onClose} aria-label={t('stayPage.close')} className="absolute top-3 end-3 z-20 w-11 h-11 rounded-full bg-[#fdfbf7] text-brand shadow-md grid place-items-center hover:text-dome cursor-pointer">
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        {sent ? (
          <div role="status" className="px-6 sm:px-8 py-12 flex flex-col items-start gap-3">
            <CheckCircle2 className="w-9 h-9 text-oasis" aria-hidden="true" />
            <h2 id={`${id}-title`} className="font-display font-semibold text-2xl text-brand">{t('happy.sentTitle')}</h2>
            <p className="text-[15px] leading-relaxed">{t('happy.sentBody')} <strong dir="ltr" className="whitespace-nowrap">{cleanPhone(form.phone)}</strong></p>
            <button type="button" onClick={onClose} className="mt-3 px-6 min-h-12 rounded-full bg-brand hover:bg-brand-soft text-white text-sm font-bold cursor-pointer">{t('look.bookClose')}</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col min-h-0">
            <div className="overflow-y-auto overscroll-contain px-5 sm:px-8 pt-6 pb-5 flex flex-col gap-5">
              <header className="pe-12">
                <h2 id={`${id}-title`} className="font-display font-semibold text-2xl text-brand"><bdi>Happy Night</bdi></h2>
                <p className="text-sm text-muted">{title}</p>
              </header>

              <fieldset>
                <legend className={LABEL}>{t('happy.event')}</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {HAPPY_EVENTS.map((key, i) => (
                    <label key={key} className="relative cursor-pointer">
                      <input type="radio" name={`${id}-event`} id={i ? undefined : `${id}-event`} checked={form.event === key} onChange={() => set('event', key)} className="peer absolute inset-0 opacity-0 cursor-pointer" />
                      <span className="flex items-center min-h-11 px-4 rounded-full bg-white border border-line text-sm font-medium peer-checked:bg-brand peer-checked:border-brand peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-saffron">{t(`happy.events.${key}`)}</span>
                    </label>
                  ))}
                </div>
                {problem('event')}
              </fieldset>

              <div className="grid grid-cols-[1.6fr_1fr] gap-3">
                <div><label htmlFor={`${id}-date`} className={LABEL}>{t('happy.date')}</label><input type="date" min={todayHere()} {...field('date')} />{problem('date')}</div>
                <div><label htmlFor={`${id}-guests`} className={LABEL}>{t('happy.guests')}</label><input type="number" inputMode="numeric" min="1" max="50" {...field('guests')} />{problem('guests')}</div>
              </div>

              <div>
                <label htmlFor={`${id}-budget`} className={LABEL}>{t('happy.budget')}</label>
                <input type="number" inputMode="numeric" min="1" {...field('budget')} />
                {problem('budget')}
              </div>
              <div>
                <label htmlFor={`${id}-name`} className={LABEL}>{t('happy.name')}</label>
                <input type="text" autoComplete="name" maxLength={80} {...field('name')} />
                {problem('name')}
              </div>
              <div>
                <label htmlFor={`${id}-phone`} className={LABEL}>{t('happy.phone')}</label>
                <input type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="06 12 34 56 78" {...field('phone')} />
                {problem('phone')}
              </div>
              <div>
                <label htmlFor={`${id}-message`} className={LABEL}>{t('happy.message')}</label>
                <textarea rows={3} maxLength={1000} placeholder={t('happy.messageHint')} {...field('message')} className={`${FIELD} py-3 resize-y`} />
              </div>
            </div>
            <div className="px-5 sm:px-8 py-4 border-t border-line">
              {failed && <p role="alert" className="mb-2 text-sm text-rose-700">{failed} <a href="tel:+212760159454" className="font-semibold underline whitespace-nowrap"><span dir="ltr">07 60 15 94 54</span></a></p>}
              <button type="submit" disabled={sending} className="w-full min-h-13 rounded-full bg-dome hover:bg-dome-dark text-white text-[15px] font-bold disabled:opacity-60 cursor-pointer">{sending ? t('happy.sending') : t('happy.send')}</button>
              <p className="mt-2 text-center text-sm text-muted">{t('happy.note')}</p>
            </div>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}

export default HappyNight;
