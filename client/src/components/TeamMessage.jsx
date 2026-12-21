import { useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { api } from '../lib/api';
import { useLanguage } from '../lib/i18n';

/** A message the Atlassi team sent this guest, shown until they say they have read it */
export function TeamMessage({ user }) {
  const { t } = useLanguage();
  const [messages, setMessages] = useState([]);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return undefined;
    let live = true;
    api('/me/warnings').then((res) => live && setMessages(res.data || [])).catch(() => {});
    return () => { live = false; };
  }, [userId]);

  const shown = userId ? messages[0] : null;
  if (!shown) return null;
  const read = () => {
    setMessages((list) => list.slice(1));
    api(`/me/warnings/${shown.id}/seen`, { method: 'POST' }).catch(() => {});
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 grid place-items-center p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="team-message" className="w-full max-w-md bg-white rounded-2xl p-6 flex flex-col gap-4 shadow-2xl">
        <span className="w-11 h-11 rounded-full bg-[#fdf1ee] grid place-items-center"><Mail className="w-5 h-5 text-[#c2412a]" aria-hidden="true" /></span>
        <h2 id="team-message" className="text-lg font-bold text-[#0d3d45]">{t('teamMessage.title')}</h2>
        <p dir="auto" className="text-sm text-stone-700 leading-relaxed whitespace-pre-line text-start">{shown.message}</p>
        <button type="button" autoFocus onClick={read} className="w-full py-3 rounded-xl bg-[#0d3d45] text-white text-sm font-bold cursor-pointer">{t('teamMessage.ok')}</button>
      </div>
    </div>
  );
}
