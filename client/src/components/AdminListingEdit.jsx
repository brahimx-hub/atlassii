import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, RefreshCw, Star, Trash2, Video } from 'lucide-react';
import { isImageMedia, resolveMediaUrl } from '../lib/mediaUrl';
import { shrinkPhoto } from './PublishTab';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const FIELD = 'w-full px-3 py-2 bg-white border border-[#e7e2d8] rounded-lg text-base sm:text-sm text-[#19221f] focus:outline-none focus:border-[#bd6b46] focus:ring-2 focus:ring-[#bd6b46]/20';
const LABEL = 'block text-xs font-semibold text-[#19221f] mb-1';
const ICON_BTN = 'w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white/95 text-[#19221f] shadow-sm hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#bd6b46]';

/** The listing's own photos (a residence's room photos are edited with the rooms), in their order */
const ownPhotos = (listing) => [...(listing.images || [])]
  .filter((img) => !img.unitId)
  .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  .map((img) => ({ id: `saved-${img.id ?? img.url}`, url: img.url }));

/** Edit the title (French and Arabic), price, description and photos of any listing */
export function ListingEditor({ listing, token, onSaved, onClose }) {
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

  // New photos are shown from the phone before they are sent
  useEffect(() => () => photos.forEach((p) => p.file && URL.revokeObjectURL(p.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key) => (e) => { setDone(false); setForm((f) => ({ ...f, [key]: e.target.value })); };

  const move = (index, to) => setPhotos((list) => {
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    return next;
  });
  const removePhoto = (id) => setPhotos((list) => list.filter((p) => {
    if (p.id === id && p.file) URL.revokeObjectURL(p.preview);
    return p.id !== id;
  }));

  const addFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setError('');
    setBusy('Préparation des photos…');
    const added = [];
    for (const file of files) {
      const small = file.type.startsWith('image/') ? await shrinkPhoto(file) : null;
      if (small) added.push({ id: crypto.randomUUID(), file: small, preview: URL.createObjectURL(small) });
    }
    setBusy('');
    if (added.length < files.length) setError('Certains fichiers ne sont pas des photos lisibles et n’ont pas été ajoutés.');
    setDone(false);
    setPhotos((list) => [...list, ...added]);
  };

  const call = async (path, method, body) => {
    const isFile = body instanceof FormData;
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(!isFile && { 'Content-Type': 'application/json' }) },
      body: isFile ? body : JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Le serveur n’a pas répondu. Réessayez.');
    return json;
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setDone(false);
    if (!form.title.trim()) return setError('Le titre ne peut pas être vide.');
    if (!photos.length) return setError('Gardez au moins une photo.');
    try {
      const urls = [];
      const fresh = photos.filter((p) => p.file).length;
      let sent = 0;
      for (const p of photos) {
        if (p.url) { urls.push(p.url); continue; }
        setBusy(`Envoi des photos… ${++sent}/${fresh}`);
        const data = new FormData();
        data.append('file', p.file);
        urls.push((await call('/upload', 'POST', data)).url);
      }
      setBusy('Enregistrement…');
      await call(`/admin/listings/${listing.id}`, 'PATCH', {
        title: form.title,
        price: form.price,
        description: form.description,
        i18n: { fr: { title: form.title, description: form.description }, ar: { title: form.titleAr, description: form.descriptionAr } },
      });
      const before = ownPhotos(listing).map((p) => p.url).join('\n');
      if (urls.join('\n') !== before) await call(`/admin/listings/${listing.id}/images`, 'PUT', { images: urls });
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
    <form onSubmit={save} className="mt-4 mb-2 p-4 rounded-xl border border-[#e7e2d8] bg-[#fcfaf7] space-y-4" aria-label={`Modifier ${listing.title}`}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor={`edit-title-${listing.id}`}>Titre (français)</label>
          <input id={`edit-title-${listing.id}`} className={FIELD} value={form.title} onChange={set('title')} maxLength={140} required />
        </div>
        <div>
          <label className={LABEL} htmlFor={`edit-title-ar-${listing.id}`}>Titre (arabe)</label>
          <input id={`edit-title-ar-${listing.id}`} className={FIELD} dir="rtl" lang="ar" value={form.titleAr} onChange={set('titleAr')} maxLength={140} placeholder="Vide = titre français" />
        </div>
        <div>
          <label className={LABEL} htmlFor={`edit-price-${listing.id}`}>{isStay ? 'Prix par nuit « à partir de » (MAD)' : listing.purpose === 'RENT' ? 'Loyer par mois (MAD)' : 'Prix (MAD)'}</label>
          <input id={`edit-price-${listing.id}`} className={FIELD} type="number" inputMode="numeric" min="0" step="1" value={form.price} onChange={set('price')} placeholder="0 = prix sur demande" />
          {isStay && listing.unitCount > 0 && <p className="text-[11px] text-[#7d8882] mt-1">Le prix de chaque logement se change dans « Séjour et logements ».</p>}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor={`edit-desc-${listing.id}`}>Description (français)</label>
          <textarea id={`edit-desc-${listing.id}`} className={`${FIELD} min-h-28`} value={form.description} onChange={set('description')} maxLength={3000} />
        </div>
        <div>
          <label className={LABEL} htmlFor={`edit-desc-ar-${listing.id}`}>Description (arabe)</label>
          <textarea id={`edit-desc-ar-${listing.id}`} className={`${FIELD} min-h-28`} dir="rtl" lang="ar" value={form.descriptionAr} onChange={set('descriptionAr')} maxLength={3000} placeholder="Vide = description française" />
        </div>
      </div>

      <fieldset>
        <legend className={LABEL}>Photos ({photos.length}) — la première est la photo de couverture</legend>
        <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mt-1">
          {photos.map((p, i) => {
            const src = p.preview || resolveMediaUrl(p.url);
            const image = p.file || isImageMedia(p.url);
            return (
              <li key={p.id} className={`relative aspect-[4/3] rounded-lg overflow-hidden bg-[#ece8e0] ${i === 0 ? 'ring-2 ring-[#bd6b46]' : ''}`}>
                {image
                  ? <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
                  : <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[11px] text-[#55605b]"><Video className="w-5 h-5" aria-hidden="true" />Vidéo / lien</div>}
                {i === 0 && <span className="absolute top-1.5 start-1.5 px-2 py-0.5 rounded-full bg-[#bd6b46] text-white text-[10px] font-bold">Couverture</span>}
                {p.file && <span className="absolute top-1.5 end-1.5 px-2 py-0.5 rounded-full bg-[#19221f] text-white text-[10px] font-bold">Nouvelle</span>}
                <div className="absolute inset-x-0 bottom-0 p-1.5 flex justify-between gap-1 bg-gradient-to-t from-black/50 to-transparent" dir="ltr">
                  <button type="button" className={ICON_BTN} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Photo ${i + 1} : avancer`}><ArrowLeft className="w-4 h-4" /></button>
                  <button type="button" className={ICON_BTN} onClick={() => move(i, 0)} disabled={i === 0} aria-label={`Photo ${i + 1} : mettre en couverture`}><Star className="w-4 h-4" /></button>
                  <button type="button" className={`${ICON_BTN} text-[#b3261e]`} onClick={() => removePhoto(p.id)} aria-label={`Photo ${i + 1} : retirer`}><Trash2 className="w-4 h-4" /></button>
                  <button type="button" className={ICON_BTN} onClick={() => move(i, i + 1)} disabled={i === photos.length - 1} aria-label={`Photo ${i + 1} : reculer`}><ArrowRight className="w-4 h-4" /></button>
                </div>
              </li>
            );
          })}
          <li>
            <label className="aspect-[4/3] rounded-lg border-2 border-dashed border-[#d8d0c2] hover:border-[#bd6b46] flex flex-col items-center justify-center gap-1 text-xs font-semibold text-[#55605b] cursor-pointer focus-within:ring-2 focus-within:ring-[#bd6b46]">
              <ImagePlus className="w-5 h-5 text-[#bd6b46]" aria-hidden="true" />
              Ajouter des photos
              <input type="file" accept="image/*" multiple className="sr-only" onChange={addFiles} />
            </label>
          </li>
        </ul>
        {isStay && listing.unitCount > 0 && <p className="text-[11px] text-[#7d8882] mt-2">Ce sont les photos de la résidence. Les photos de chaque logement se changent dans « Séjour et logements ».</p>}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={Boolean(busy)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#19221f] text-white text-sm font-semibold hover:bg-[#2b3631] disabled:opacity-60 cursor-pointer">
          {busy && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {busy || 'Enregistrer'}
        </button>
        <button type="button" onClick={onClose} disabled={Boolean(busy)} className="px-4 py-2.5 rounded-lg text-sm font-semibold text-[#55605b] hover:text-[#19221f] cursor-pointer">Fermer</button>
        <p role="status" className="text-sm">
          {error && <span className="text-[#b3261e] font-medium">{error}</span>}
          {done && !error && <span className="text-[#1f7a4d] font-medium">Enregistré. Le site est à jour.</span>}
        </p>
      </div>
    </form>
  );
}
