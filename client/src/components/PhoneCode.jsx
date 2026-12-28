import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { auth } from '../lib/api';
import { useLanguage } from '../lib/i18n';

/**
 * The person types the code received on WhatsApp. onDone runs once the number is theirs, or when no code can be sent.
 * Before an account exists, `ticket` is the secret that ties the code to this browser, and onTicket keeps it.
 */
export function PhoneCode({ phone, ticket, onTicket, onDone, onChangePhone }) {
  const { t, lang } = useLanguage();
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const asked = useRef(false);

  const say = useCallback((err) => {
    const key = `stay.errors.${err.code}`;
    setError(err.code && t(key) !== key ? t(key) : err.message);
  }, [t]);

  const ask = useCallback(async (again) => {
    setError('');
    setCode('');
    try {
      const { sent, wait: seconds, ticket: given } = (await auth.phoneCode({ phone, lang, ticket, again })).data;
      if (given) onTicket?.(given);
      if (!sent) return onDone();
      setWait(seconds);
    } catch (err) {
      setWait(err.code === 'CODE_LIMIT' ? Infinity : 60);
      say(err);
    }
  }, [phone, lang, ticket, onTicket, onDone, say]);

  // Asked once when the step opens
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    ask(false);
  }, [ask]);

  useEffect(() => {
    const timer = setInterval(() => setWait((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, []);

  const check = async (value) => {
    setBusy(true);
    setError('');
    try {
      await auth.checkPhoneCode({ phone, code: value, ticket });
      await onDone();
    } catch (err) {
      setCode('');
      say(err);
    } finally {
      setBusy(false);
    }
  };

  const type = (e) => {
    const value = e.target.value.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/\D/g, '').slice(0, 6);
    setCode(value);
    if (value.length === 6 && !busy) check(value);
  };

  return (
    <div className="flex flex-col gap-4">
      <MessageCircle className="w-9 h-9 text-oasis" aria-hidden="true" />
      <div>
        <h3 className="font-display font-semibold text-2xl text-brand">{t('phoneCode.title')}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink">{t('phoneCode.sentTo')} <strong dir="ltr" className="whitespace-nowrap">{phone}</strong></p>
        <button type="button" onClick={onChangePhone} className="mt-1 py-1 text-sm font-semibold text-brand underline underline-offset-4 cursor-pointer">{t('phoneCode.change')}</button>
      </div>
      <input
        value={code} onChange={type} disabled={busy} autoFocus dir="ltr"
        inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" aria-label={t('phoneCode.label')} aria-invalid={Boolean(error)}
        className="w-full h-16 rounded-2xl bg-white border border-line text-center text-3xl font-semibold tracking-[0.35em] ps-[0.35em] tabular-nums text-brand placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-dome/40 disabled:opacity-60"
      />
      {busy && <p role="status" className="text-sm text-muted">{t('phoneCode.checking')}</p>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {Number.isFinite(wait) && (
        <button type="button" onClick={() => ask(true)} disabled={wait > 0 || busy} className="self-start py-1 text-sm font-semibold text-brand enabled:underline underline-offset-4 disabled:text-muted cursor-pointer disabled:cursor-default">
          {wait > 0 ? t('phoneCode.resendIn', wait) : t('phoneCode.resend')}
        </button>
      )}
      <p className="text-sm text-muted">{t('phoneCode.noWhatsapp')} <a href="tel:+212760159454" className="font-semibold text-brand underline whitespace-nowrap"><span dir="ltr">07 60 15 94 54</span></a></p>
    </div>
  );
}

export default PhoneCode;
