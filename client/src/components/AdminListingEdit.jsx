import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PhotoManager, uploadPhotos } from './AdminPhotos';
import { UnitsEditor } from './AdminStay';
import { editPath } from '../lib/api';
import { tr } from '../lib/adminText';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const FIELD = 'w-full px-3 py-2 bg-white border border-[#d9e3e2] rounded-lg text-base sm:text-sm text-[#10211f] focus:outline-none focus:border-[#c2412a] focus:ring-2 focus:ring-[#c2412a]/20';
const LABEL = 'block text-xs font-semibold text-[#10211f] mb-1';

/** The listing's own photos (a residence's room photos are edited with the rooms), in their order */
const ownPhotos = (listing) => [...(listing.images || [])]
  .filter((img) => !img.unitId)
  .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  .map((img) => ({ id: `saved-${img.id ?? img.url}`, url: img.url }));

/** Edit the title (French and Arabic), price, description and photos of any listing. With `owner`, no price and no rooms. */
export function ListingEditor({ listing, token, onSaved, onClose, owner = false }) {
  const i18n = listing.i18n || {};
  const [form, setForm] = useState({
    title: listing.title || '',
    titleAr: i18n.ar?.title || '',
    price: listing.price ? String(listing.price) : '',
    description: listing.description || '',
    descriptionAr: i18n.ar?.description || '',
  });
  const [photos, setPhotos] = useState(() => ownPhotos(listing));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  // An apartment edited below can take a photo from the residence, or give one back: follow it, keeping unsaved changes
  const known = useRef(ownPhotos(listing).map((p) => p.url));
  useEffect(() => {
    const now = ownPhotos(listing);
    const before = known.current;
    known.current = now.map((p) => p.url);
    setPhotos((list) => [
      ...list.filter((p) => p.file || known.current.includes(p.url) || !before.includes(p.url)),
      ...now.filter((p) => !before.includes(p.url) && !list.some((x) => x.url === p.url)),
    ]);
  }, [listing]);

  const set = (key) => (e) => { setDone(false); setForm((f) => ({ ...f, [key]: e.target.value })); };

  const call = async (path, method, body) => {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(tr(json.error) || tr('Le serveur n’a pas répondu. Réessayez.'));
    return json;
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setDone(false);
    if (!form.title.trim()) return setError(tr('Le titre ne peut pas être vide.'));
    if (!photos.length) return setError(tr('Gardez au moins une photo.'));
    try {
      const urls = await uploadPhotos(token, photos, setBusy);
      setBusy(tr('Enregistrement…'));
      await call(editPath(listing.id, owner), 'PATCH', {
        title: form.title,
        ...(!owner && { price: form.price }),
        description: form.description,
        i18n: { fr: { title: form.title, description: form.description }, ar: { title: form.titleAr, description: form.descriptionAr } },
      });
      const before = ownPhotos(listing).map((p) => p.url).join('\n');
      if (urls.join('\n') !== before) await call(`${editPath(listing.id, owner)}/images`, 'PUT', { images: urls });
      // Sent photos now have their address: no second upload if saved again
      setPhotos(urls.map((url, i) => ({ id: `saved-${i}-${url.slice(-24)}`, url })));
      setDone(true);
      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const isStay = listing.purpose === 'STAY';

  return (
    <div className="mt-4 mb-2">
    <form onSubmit={save} className="p-4 rounded-xl border border-[#d9e3e2] bg-[#f6faf9] space-y-4" aria-label={tr('Modifier {0}', listing.title)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor={`edit-title-${listing.id}`}>{tr('Titre (français)')}</label>
          <input id={`edit-title-${listing.id}`} className={FIELD} dir="auto" value={form.title} onChange={set('title')} maxLength={140} required />
        </div>
        <div>
          <label className={LABEL} htmlFor={`edit-title-ar-${listing.id}`}>{tr('Titre (arabe)')}</label>
          <input id={`edit-title-ar-${listing.id}`} className={FIELD} dir="rtl" lang="ar" value={form.titleAr} onChange={set('titleAr')} maxLength={140} placeholder={tr('Vide = titre français')} />
        </div>
        {!owner && <div>
          <label className={LABEL} htmlFor={`edit-price-${listing.id}`}>{isStay ? tr('Prix par nuit « à partir de » (MAD)') : listing.purpose === 'RENT' ? tr('Loyer par mois (MAD)') : tr('Prix (MAD)')}</label>
          <input id={`edit-price-${listing.id}`} className={FIELD} type="number" inputMode="numeric" min="0" step="1" value={form.price} onChange={set('price')} placeholder={tr('0 = prix sur demande')} />
          {isStay && listing.unitCount > 0 && <p className="text-[11px] text-[#566b68] mt-1">{tr('Le prix de chaque logement se change plus bas, dans « Logements ».')}</p>}
        </div>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor={`edit-desc-${listing.id}`}>{tr('Description (français)')}</label>
          <textarea id={`edit-desc-${listing.id}`} className={`${FIELD} min-h-28`} dir="auto" value={form.description} onChange={set('description')} maxLength={3000} />
        </div>
        <div>
          <label className={LABEL} htmlFor={`edit-desc-ar-${listing.id}`}>{tr('Description (arabe)')}</label>
          <textarea id={`edit-desc-ar-${listing.id}`} className={`${FIELD} min-h-28`} dir="rtl" lang="ar" value={form.descriptionAr} onChange={set('descriptionAr')} maxLength={3000} placeholder={tr('Vide = description française')} />
        </div>
      </div>

      <fieldset>
        <legend className={LABEL}>{tr('Photos ({0}) — la première est la photo de couverture', photos.length)}</legend>
        <PhotoManager photos={photos} setPhotos={(next) => { setDone(false); setPhotos(next); }} />
        {isStay && !owner && listing.unitCount > 0 && <p className="text-[11px] text-[#566b68] mt-2">{tr('Ce sont les photos de la résidence. Celles de chaque logement se changent plus bas, dans « Logements ».')}</p>}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={Boolean(busy)} className="dx-btn !min-h-11 !px-5">
          {busy && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {busy || tr('Enregistrer')}
        </button>
        {onClose && <button type="button" onClick={onClose} disabled={Boolean(busy)} className="px-4 py-2.5 rounded-lg text-sm font-semibold text-[#4a5f5c] hover:text-[#10211f] cursor-pointer">{tr('Fermer')}</button>}
        <p role="status" className="text-sm">
          {error && <span className="text-[#b3261e] font-medium">{error}</span>}
          {done && !error && <span className="text-[#1f7a4d] font-medium">{tr('Enregistré. Le site est à jour.')}</span>}
        </p>
      </div>
    </form>
    {isStay && !owner && <div className="mt-4"><UnitsEditor listing={listing} token={token} onChanged={onSaved} /></div>}
    </div>
  );
}
