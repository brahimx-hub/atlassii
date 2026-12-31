import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HeartHandshake, X } from 'lucide-react';
import { api } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import { useWindow } from '../lib/useWindow';
import { HAPPY_EVENTS } from '../../../shared/happyNight.js';
import { cleanPhone } from '../../../shared/phone.js';
import './happyNight.css';

const todayHere = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
const HEART = 'M60 98 C24 72 8 52 8 32 C8 16 20 7 33 7 C45 7 55 14 60 27 C65 14 75 7 87 7 C100 7 112 16 112 32 C112 52 96 72 60 98 Z';

const Heart = ({ className }) => (
  <svg viewBox="0 0 120 106" aria-hidden="true" className={`hn-heart ${className}`}>
    {['far', 'near', 'tube'].map((layer) => <path key={layer} d={HEART} pathLength="100" className={layer} />)}
  </svg>
);

/** "Happy Night" in neon tubes, lit letter by letter */
const Sign = ({ id, className }) => (
  <h2 id={id} aria-label="Happy Night" dir="ltr" className={`hn-sign ${className}`}>
    {[...'Happy Night'].map((letter, i) => <span key={i} aria-hidden="true" className={i === 8 ? 'tired' : undefined} style={{ '--i': i }}>{letter}</span>)}
  </h2>
);

/** The "Happy Night" part of a stay page, for the residences that offer it */
export function HappyNight({ listing, title, currentUser }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const room = useRef(null);
  const [lit, setLit] = useState(false);
  // Switched on when the visitor gets there, and off again out of sight
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setLit(entry.isIntersecting), { threshold: 0.35 });
    watch.observe(room.current);
    return () => watch.disconnect();
  }, []);
  return (
    <section id="happy-night" className="hn scroll-mt-28">
      <div ref={room} className={`hn-room rounded-[28px] overflow-hidden px-6 pt-11 pb-10 flex flex-col items-center text-center ${lit ? 'on' : ''}`}>
        <svg className="hn-strip" aria-hidden="true">
          <rect className="dim" /><rect className="run glow" pathLength="100" /><rect className="run core" pathLength="100" />
        </svg>
        <Heart className="w-28 sm:w-32" />
        <Sign className="mt-5 text-[3.4rem] sm:text-7xl" />
        <p className="mt-6 max-w-[46ch] text-[15px] leading-relaxed">{t('happy.intro')}</p>
        <button type="button" onClick={() => setOpen(true)} className="hn-button mt-6 px-7 min-h-12 rounded-full text-sm font-bold transition-colors cursor-pointer">{t('happy.open')}</button>
      </div>
      <AnimatePresence>{open && <HappyWindow listing={listing} title={title} currentUser={currentUser} onClose={close} />}</AnimatePresence>
    </section>
  );
}

const FIELD = 'hn-field mt-1.5 w-full min-h-12 px-4 rounded-2xl bg-white border text-base text-ink aria-invalid:border-rose-600';
const LABEL = 'hn-label block text-sm font-semibold';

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
        className="relative w-full md:max-w-[560px] max-h-[93dvh] hn-window flex flex-col text-ink rounded-t-[30px] md:rounded-[34px] overflow-hidden shadow-2xl outline-none"
      >
        <button type="button" onClick={onClose} aria-label={t('stayPage.close')} className="absolute top-3 end-3 z-20 w-11 h-11 rounded-full bg-white hn-label shadow-md grid place-items-center cursor-pointer">
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        {sent ? (
          <div role="status" className="px-6 sm:px-8 py-12 flex flex-col items-start gap-3">
            <HeartHandshake className="w-10 h-10 hn-label" aria-hidden="true" />
            <h2 id={`${id}-title`} className="font-display hn-label font-semibold text-2xl">{t('happy.sentTitle')}</h2>
            <p className="text-[15px] leading-relaxed">{t('happy.sentBody')} <strong dir="ltr" className="whitespace-nowrap">{cleanPhone(form.phone)}</strong></p>
            <button type="button" onClick={onClose} className="mt-3 px-6 min-h-12 rounded-full hn-button text-sm font-bold cursor-pointer">{t('look.bookClose')}</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col min-h-0">
            <header className="hn-room still shrink-0 px-5 sm:px-8 pt-5 pb-4 pe-16 flex items-center gap-4">
              <Heart className="w-12 shrink-0" />
              <div>
                <Sign id={`${id}-title`} className="text-[2.1rem]" />
                <p className="mt-1.5 text-sm">{title}</p>
              </div>
            </header>
            <div className="overflow-y-auto overscroll-contain px-5 sm:px-8 pt-5 pb-5 flex flex-col gap-5">

              <fieldset>
                <legend className={LABEL}>{t('happy.event')}</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {HAPPY_EVENTS.map((key, i) => (
                    <label key={key} className="relative cursor-pointer">
                      <input type="radio" name={`${id}-event`} id={i ? undefined : `${id}-event`} checked={form.event === key} onChange={() => set('event', key)} className="absolute inset-0 opacity-0 cursor-pointer" />
                      <span className="hn-chip flex items-center min-h-11 px-4 rounded-full bg-white border text-sm font-medium">{t(`happy.events.${key}`)}</span>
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
            <div className="px-5 sm:px-8 py-4 border-t border-[#f1ccd7]">
              {failed && <p role="alert" className="mb-2 text-sm text-rose-700">{failed} <a href="tel:+212760159454" className="font-semibold underline whitespace-nowrap"><span dir="ltr">07 60 15 94 54</span></a></p>}
              <button type="submit" disabled={sending} className="w-full min-h-13 rounded-full hn-button text-[15px] font-bold disabled:opacity-60 cursor-pointer">{sending ? t('happy.sending') : t('happy.send')}</button>
              <p className="mt-2 text-center text-sm text-muted">{t('happy.note')}</p>
            </div>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}

export default HappyNight;
