import { useCallback, useEffect, useState } from 'react';
import { Phone, RefreshCw } from 'lucide-react';
import { adminLocale, cash, tr } from '../lib/adminText';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const EVENT = { PROPOSAL: 'Demande en mariage', ENGAGEMENT: 'Fiançailles', BIRTHDAY: 'Anniversaire', ANNIVERSARY: 'Anniversaire de mariage', HONEYMOON: 'Lune de miel', OTHER: 'Autre événement' };
const STATUS = [['NEW', 'À appeler'], ['CALLED', 'Client appelé'], ['CONFIRMED', 'Confirmée'], ['DECLINED', 'Annulée']];
const day = (iso, zone) => new Date(iso).toLocaleDateString(adminLocale(), { timeZone: zone, day: 'numeric', month: 'long', year: 'numeric' });

/** The "Happy Night" requests: call the guest, agree on the decoration and the price, then set the status */
export function HappyNightsTab({ token }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  const call = useCallback(async (path, method = 'GET', body) => {
    const r = await fetch(`${API}/admin/happy-nights${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error('failed');
    return (await r.json()).data;
  }, [token]);
  useEffect(() => {
    let live = true;
    call('').then((d) => live && setList(d)).catch(() => live && setError(tr('Impossible de charger les demandes. Actualisez la page.')));
    return () => { live = false; };
  }, [call]);

  const change = async (id, status) => {
    setError('');
    try {
      await call(`/${id}`, 'PATCH', { status });
      setList((rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)));
    } catch { setError(tr('Échec. Réessayez.')); }
  };

  if (!list) return error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : <div className="flex justify-center py-16"><RefreshCw className="w-5 h-5 animate-spin text-[#c2412a]" aria-label={tr('Chargement')} /></div>;
  return (
    <div className="flex flex-col gap-4">
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {list.length === 0 && <div className="dx-card p-10 text-center text-sm text-[#4a5f5c]">{tr('Aucune demande Happy Night pour le moment.')}</div>}
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((r) => (
          <article key={r.id} className="dx-card p-5 flex flex-col gap-4">
            <header>
              <h2 className="text-lg font-semibold">{tr(EVENT[r.event])}</h2>
              <p className="text-sm text-[#4a5f5c]"><bdi>{r.place}</bdi> · {tr('reçue le {0}', day(r.createdAt, 'Africa/Casablanca'))}</p>
            </header>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm [&_dt]:text-[#4a5f5c] [&_dd]:font-semibold">
              <div><dt>{tr('Date')}</dt><dd>{day(r.eventDate, 'UTC')}</dd></div>
              <div><dt>{tr('Budget')}</dt><dd className="tabular-nums">{cash(r.budget)}</dd></div>
              <div><dt>{tr('Client')}</dt><dd><bdi>{r.name}</bdi></dd></div>
              <div><dt>{tr('Personnes')}</dt><dd className="tabular-nums">{r.guests}</dd></div>
            </dl>
            {r.message && <p className="text-sm leading-relaxed whitespace-pre-line break-words" dir="auto">{r.message}</p>}
            <div className="mt-auto flex flex-wrap items-end gap-3">
              <a href={`tel:${r.phone}`} className="dx-btn !min-h-11"><Phone className="w-4 h-4" aria-hidden="true" /><span dir="ltr">{r.phone}</span></a>
              <label className="flex-1 min-w-40 text-xs font-semibold text-[#4a5f5c]">{tr('Suivi')}
                <select value={r.status} onChange={(e) => change(r.id, e.target.value)} className="mt-1 w-full px-3 min-h-11 bg-[#f6faf9] border border-[#d9e3e2] rounded-xl text-sm text-[#10211f]">
                  {STATUS.map(([key, label]) => <option key={key} value={key}>{tr(label)}</option>)}
                </select>
              </label>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
