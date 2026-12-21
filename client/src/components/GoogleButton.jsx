import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { auth } from '../lib/api';
import { useLanguage } from '../lib/i18n';

// Google refuses to sign people in inside the browsers of Instagram, Facebook, TikTok and similar apps
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Snapchat|Line\/|; wv\)/i;

// Google picks the button's language when its script loads, so each language loads its own
const scripts = {};
const loadGoogle = (lang) => {
  scripts[lang] ||= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = `https://accounts.google.com/gsi/client?hl=${lang}`;
    el.async = true;
    el.onload = () => resolve(window.google.accounts.id);
    el.onerror = () => { delete scripts[lang]; el.remove(); reject(new Error('Google is unreachable')); };
    document.head.append(el);
  });
  return scripts[lang];
};

// Each script is set up once; the window that is open receives the answer
let receive = () => {};
const ready = new Set();

/** "Continue with Google". Shows nothing until the site has its Google Client ID. */
export function GoogleButton({ onCredential }) {
  const { t, lang } = useLanguage();
  const [clientId, setClientId] = useState('');
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef(null);
  const inApp = IN_APP.test(navigator.userAgent);

  useEffect(() => {
    let open = true;
    auth.config().then((r) => open && setClientId(r.data.googleClientId || '')).catch(() => {});
    return () => { open = false; };
  }, []);

  useEffect(() => { receive = onCredential; });
  useEffect(() => () => { receive = () => {}; }, []);

  useEffect(() => {
    if (!clientId || inApp) return undefined;
    let open = true;
    const hl = lang === 'ar' ? 'ar' : 'fr';
    loadGoogle(hl).then((google) => {
      if (!open || !box.current) return;
      if (!ready.has(hl)) {
        google.initialize({ client_id: clientId, callback: (r) => receive(r.credential) });
        ready.add(hl);
      }
      box.current.replaceChildren();
      google.renderButton(box.current, {
        type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with',
        locale: hl,
        width: Math.min(400, Math.max(200, Math.floor(box.current.clientWidth)))
      });
    }).catch(() => open && setFailed(true));
    return () => { open = false; };
  }, [clientId, inApp, lang]);

  if (!clientId || failed) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch { /* the address bar still works */ }
  };

  return (
    <div className="mb-5">
      {inApp ? (
        <div className="p-3.5 rounded-xl bg-[#ddebeb] text-sm leading-relaxed text-ink">
          <p>{t('auth.googleBlocked')}</p>
          <button type="button" onClick={copyLink} className="mt-2 inline-flex items-center gap-1.5 min-h-10 font-semibold text-brand underline cursor-pointer">
            {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            {t(copied ? 'auth.linkCopied' : 'auth.copyLink')}
          </button>
        </div>
      ) : <div ref={box} className="flex justify-center min-h-11" />}
      <div className="mt-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-[#d9e3e2]" />{t('auth.or')}<span className="h-px flex-1 bg-[#d9e3e2]" />
      </div>
    </div>
  );
}
