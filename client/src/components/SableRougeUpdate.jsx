import { useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

/** Temporary: fills Résidence Sable Rouge with its prepared photos, times, rules and price comparison, in one tap.
    Shown until the house rules are saved, which is the last step; tapping again after a failure is safe. */
export const needsSableRougeUpdate = (l) => l.title === 'Résidence Sable Rouge' && l.purpose === 'STAY' && !l.houseRules && !l.checkInTime;

export function SableRougeUpdate({ listing, token, onDone }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const call = async (path, method = 'GET', body) => {
    const r = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Le serveur n’a pas répondu.');
    return j.data;
  };

  const apply = async () => {
    setError('');
    setBusy('Préparation…');
    try {
      const { default: plan } = await import('../lib/sableRougeUpdate.json');
      const base = `/admin/listings/${listing.id}`;
      const units = await call(`${base}/units`);
      for (const u of units) {
        const room = plan.rooms[u.name];
        if (!room) continue;
        setBusy(`Appartement ${u.name}…`);
        await call(`${base}/units/${u.id}`, 'PATCH', {
          images: room.images,
          ...(room.bathrooms && { bathrooms: room.bathrooms }),
          ...(room.addAmenities && { amenities: [...new Set([...u.amenities, ...room.addAmenities])] }),
        });
      }
      setBusy('Résidence…');
      await call(`${base}/images`, 'PUT', { images: plan.residence });
      const others = (listing.priceCompare || []).filter((c) => !plan.compare.some((p) => p.room === c.room && p.site === c.site));
      await call(`${base}/stay`, 'PATCH', { ...plan.stay, priceCompare: [...others, ...plan.compare] });
      onDone();
    } catch (err) {
      setError(`${err.message} Touchez encore le bouton pour réessayer.`);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="my-3 p-4 rounded-xl border-2 border-[#bd6b46] bg-[#f5ece6]">
      <p className="text-sm font-semibold text-[#19221f]">Mise à jour prête : photos des 8 appartements, horaires, règlement et comparaison des prix.</p>
      <button type="button" onClick={apply} disabled={Boolean(busy)} className="mt-3 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#bd6b46] text-white text-base font-bold disabled:opacity-60 cursor-pointer">
        {busy ? <RefreshCw className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Check className="w-5 h-5" aria-hidden="true" />}
        {busy || 'Appliquer la mise à jour'}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
    </div>
  );
}
