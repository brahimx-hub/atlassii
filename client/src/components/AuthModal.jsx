import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, ArrowUpRight, AlertCircle, User, Mail, MailCheck, Lock, Phone } from 'lucide-react';
import { auth } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import { GoogleButton } from './GoogleButton';

const TITLES = {
  login: ['welcomeBackTitle', 'signInDesc', 'signInSubmit'],
  register: ['joinTitle', 'registerDesc', 'registerSubmit'],
  forgot: ['forgotTitle', 'forgotDesc', 'forgotSubmit'],
  reset: ['resetTitle', 'resetDesc', 'resetSubmit'],
};

export function AuthModal({ resetToken, onClose, onAuthSuccess, onShowToast }) {
  const { t, isRtl, lang } = useLanguage();
  const [mode, setMode] = useState(resetToken ? 'reset' : 'login'); // 'login' | 'register' | 'forgot' | 'reset'
  const [inboxText, setInboxText] = useState(''); // set once an email is on its way
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [askPhone, setAskPhone] = useState(false); // after Google, which gives no phone number

  const showError = (err) => {
    const known = err.code && t(`auth.errors.${err.code}`);
    setError(known && !known.startsWith('auth.') ? known : err.message);
  };

  const handleGoogle = async (credential) => {
    setError('');
    setLoading(true);
    try {
      const { user, token, isNew, askPhone: needsPhone } = (await auth.google(credential)).data;
      localStorage.setItem('atlassi-token', token);
      onAuthSuccess(user);
      onShowToast({ type: 'success', message: t(isNew ? 'toasts.accountCreatedUser' : 'toasts.welcomeBackUser', user.name) });
      if (needsPhone) {
        setPhone(user.phone || '');
        setAskPhone(true);
      } else onClose();
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  };

  const handlePhone = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      onAuthSuccess((await auth.savePhone(phone)).data.user);
      onClose();
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const signIn = (result, message) => {
      localStorage.setItem('atlassi-token', result.data.token);
      onAuthSuccess(result.data.user);
      onShowToast({ type: 'success', message });
      onClose();
    };

    try {
      if ((mode === 'register' || mode === 'reset') && password !== passwordConfirmation) {
        throw new Error(isRtl ? 'كلمتا المرور غير متطابقتين.' : 'Les mots de passe ne correspondent pas.');
      }
      if (mode === 'login') {
        const result = await auth.login({ email, password, lang });
        signIn(result, t('toasts.welcomeBackUser', result.data.user.name));
      } else if (mode === 'register') {
        const result = await auth.register({ name, email, phone, password, passwordConfirmation, lang });
        if (result.data.verificationRequired) setInboxText(t('auth.inboxVerify', result.data.email));
        else signIn(result, t('toasts.accountCreatedUser', result.data.user.name));
      } else if (mode === 'forgot') {
        await auth.forgotPassword({ email, lang });
        setInboxText(t('auth.inboxReset', email));
      } else {
        signIn(await auth.resetPassword({ token: resetToken, password }), t('auth.passwordChanged'));
      }
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        setInboxText(t('auth.inboxVerify', email));
      } else {
        showError(err);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-[#f4f7f6] rounded-3xl shadow-2xl border border-[#d9e3e2] p-6 sm:p-8 overflow-hidden my-auto"
        role="dialog"
      >
        <button
          onClick={onClose}
          className={`absolute top-5 ${isRtl ? 'left-5' : 'right-5'} p-2 rounded-full text-stone-500 hover:text-stone-800 hover:bg-stone-200 transition-colors cursor-pointer`}
          aria-label={t('modal.close')}
        >
          <X className="w-5 h-5" />
        </button>

        {inboxText ? (
          <div className="py-8 text-center" role="status">
            <MailCheck className="w-10 h-10 text-oasis mx-auto mb-5" aria-hidden="true" />
            <h2 className="text-2xl font-display font-semibold text-brand">{t('auth.inboxTitle')}</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink break-words">{inboxText}</p>
            <p className="mt-3 text-sm text-muted">{t('auth.inboxSpam')}</p>
          </div>
        ) : askPhone ? (
          <form onSubmit={handlePhone} className="pt-10">
            <Phone className="w-9 h-9 text-oasis mb-4" aria-hidden="true" />
            <h2 className="text-2xl font-display font-semibold text-brand">{t('auth.phoneStepTitle')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink">{t('auth.phoneStepDesc')}</p>
            <input
              type="tel" required autoFocus inputMode="tel" autoComplete="tel" dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="06 00 00 00 00"
              aria-label={t('auth.phoneStepTitle')}
              className="mt-5 w-full bg-white border border-[#d9e3e2] rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-dome"
            />
            {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={loading} className="mt-4 w-full py-3.5 rounded-xl bg-brand hover:bg-brand-soft text-white text-sm font-bold disabled:opacity-50 cursor-pointer">
              {loading ? t('auth.processing') : t('auth.phoneStepSubmit')}
            </button>
            <button type="button" onClick={onClose} className="mt-2 w-full py-3 text-sm font-medium text-muted hover:text-ink cursor-pointer">
              {t('auth.phoneStepLater')}
            </button>
          </form>
        ) : (
        <>
        {/* Tab Switcher */}
        <div className="flex me-0 mt-10 bg-[#ddebeb] p-1 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all cursor-pointer ${
              mode === 'login' ? 'bg-white text-[#0d3d45] shadow-2xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {t('auth.signInTab')}
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all cursor-pointer ${
              mode === 'register' ? 'bg-white text-[#0d3d45] shadow-2xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {t('auth.registerTab')}
          </button>
        </div>

        {/* Header */}
        <div className="mb-5">
          <h2 className="text-2xl font-serif font-bold text-[#0d3d45]">
            {t(`auth.${TITLES[mode][0]}`)}
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            {t(`auth.${TITLES[mode][1]}`)}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {(mode === 'login' || mode === 'register') && <GoogleButton onCredential={handleGoogle} />}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-xs">
          {mode === 'register' && (
            <>
              <div>
                <label className="block font-semibold text-stone-700 mb-1">{t('auth.fullNameLabel')}</label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('auth.fullNamePlaceholder')}
                    className={`w-full bg-white border border-[#d9e3e2] rounded-xl ${
                      isRtl ? 'pr-9 pl-3.5' : 'pl-9 pr-3.5'
                    } py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#c2412a]`}
                  />
                  <User className={`w-4 h-4 text-stone-400 absolute ${isRtl ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">{t('auth.phoneLabel')}</label>
                <div className="relative">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('auth.phonePlaceholder')}
                    className={`w-full bg-white border border-[#d9e3e2] rounded-xl ${
                      isRtl ? 'pr-9 pl-3.5' : 'pl-9 pr-3.5'
                    } py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#c2412a]`}
                  />
                  <Phone className={`w-4 h-4 text-stone-400 absolute ${isRtl ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                </div>
              </div>
            </>
          )}

          {mode !== 'reset' && <div>
            <label className="block font-semibold text-stone-700 mb-1">{t('auth.emailLabel')}</label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth.emailPlaceholder')}
                className={`w-full bg-white border border-[#d9e3e2] rounded-xl ${
                  isRtl ? 'pr-9 pl-3.5' : 'pl-9 pr-3.5'
                } py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#c2412a]`}
              />
              <Mail className={`w-4 h-4 text-stone-400 absolute ${isRtl ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
            </div>
          </div>}

          {mode !== 'forgot' && <div>
            <label className="block font-semibold text-stone-700 mb-1">{t('auth.passwordLabel')}</label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full bg-white border border-[#d9e3e2] rounded-xl ${
                  isRtl ? 'pr-9 pl-3.5' : 'pl-9 pr-3.5'
                } py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#c2412a]`}
              />
              <Lock className={`w-4 h-4 text-stone-400 absolute ${isRtl ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
            </div>
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => { setMode('forgot'); setError(''); }}
                className="mt-2 text-xs font-medium text-dome hover:underline cursor-pointer"
              >
                {t('auth.forgot')}
              </button>
            ) : (
              <p className="mt-1.5 text-xs text-muted">{t('auth.passwordHint')}</p>
            )}
          </div>}

          {(mode === 'register' || mode === 'reset') && (
            <div>
              <label className="block font-semibold text-stone-700 mb-1">{t('auth.confirmPasswordLabel')}</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full bg-white border border-[#d9e3e2] rounded-xl ${
                    isRtl ? 'pr-9 pl-3.5' : 'pl-9 pr-3.5'
                  } py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#c2412a]`}
                />
                <Lock className={`w-4 h-4 text-stone-400 absolute ${isRtl ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full py-3.5 rounded-xl bg-[#0d3d45] hover:bg-brand-soft text-white text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 active:scale-[0.99] cursor-pointer"
          >
            <span>{loading ? t('auth.processing') : t(`auth.${TITLES[mode][2]}`)}</span>
            <ArrowUpRight className={`w-4 h-4 text-saffron ${isRtl ? 'rotate-[-90deg]' : ''}`} />
          </button>
        </form>
        </>
        )}


      </motion.div>
    </div>
  );
}

export default AuthModal;
