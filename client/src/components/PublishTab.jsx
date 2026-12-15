import { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, FilePlus2, ImagePlus, Link2, RefreshCw, Trash2, Video } from 'lucide-react';
import { parseSocialLink } from '../../../shared/socialLink';
import { PROVIDER_LABELS, resolveMediaUrl } from '../lib/mediaUrl';
import { VideoEmbed } from './VideoEmbed';

const LocationPicker = lazy(() => import('./LocationPicker'));

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const EMPTY = {
  title: '', type: 'apartment', status: 'for_sale', price: '', neighborhood: '', titleStatus: '',
  surface: '', bedrooms: '', bathrooms: '', location: 'Laayoune', description: '', features: '', maxGuests: '',
  latitude: null, longitude: null,
};

const TYPES = [
  ['apartment', 'Appartement'], ['villa', 'Villa'], ['riad', 'Riad'], ['other', 'Duplex / Penthouse'],
  ['land', 'Terrain'], ['commercial', 'Local commercial'], ['hotel', 'Hôtel / maison d’hôtes'], ['room', 'Chambre'],
];

// Requests through the site stop at about 4 MB, unless Vercel Blob takes the file directly
const SMALL_VIDEO = 2.5 * 1024 * 1024;
const LARGE_VIDEO = 300 * 1024 * 1024;

const FIELD = 'w-full px-4 py-3 bg-[#fcfaf7] border border-[#e7e2d8] rounded-xl text-base sm:text-sm text-[#19221f] focus:outline-none focus:border-[#bd6b46] focus:ring-2 focus:ring-[#bd6b46]/20';
const LABEL = 'block text-sm font-semibold text-[#19221f] mb-1.5';
const PICK = 'cursor-pointer inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-[#bd6b46]';

/** Shrinks a photo to a size that uploads quickly. Returns null when the browser cannot read it. */
function shrinkPhoto(file) {
  if (file.type === 'image/gif') return Promise.resolve(file);
  return new Promise((resolve) => {
    const address = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(address);
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => resolve(blob && new File([blob], 'photo.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(address); resolve(null); };
    img.src = address;
  });
}

const withPreview = (file) => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file) });

export function PublishTab({ token }) {
  const [form, setForm] = useState(EMPTY);
  const [linkText, setLinkText] = useState('');
  const [links, setLinks] = useState([]);
  const [photos, setPhotos] = useState([]); // { id, preview, file } or { id, preview, url } for a cover taken from a link
  const [videos, setVideos] = useState([]);
  const [directUpload, setDirectUpload] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [published, setPublished] = useState('');

  useEffect(() => {
    fetch(`${API}/upload/direct`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.json())
      .then((json) => setDirectUpload(Boolean(json.data?.enabled)))
      .catch(() => {});
  }, [token]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  // Used when the title is left empty
  const suggestedTitle = useMemo(() => {
    const type = TYPES.find(([value]) => value === form.type)[1];
    return `${type} ${form.status === 'for_rent' ? 'à louer' : form.status === 'for_stay' ? 'à la nuit' : 'à vendre'}${form.neighborhood.trim() ? `, ${form.neighborhood.trim()}` : ' à Laâyoune'}`;
  }, [form.type, form.status, form.neighborhood]);

  const request = async (path, body) => {
    const isFile = body instanceof FormData;
    const res = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, ...(!isFile && { 'Content-Type': 'application/json' }) },
      body: isFile ? body : JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Le serveur n’a pas répondu. Réessayez.');
    return json;
  };

  const addLink = async (text = linkText) => {
    setError('');
    setPublished('');
    if (!parseSocialLink(text)) {
      setError('Lien non reconnu. Collez le lien d’une publication Instagram, TikTok, YouTube ou Facebook.');
      return null;
    }
    setBusy('Lecture du lien…');
    try {
      const { data } = await request('/admin/link-preview', { url: text });
      setLinkText('');
      setLinks((prev) => (prev.some((l) => l.url === data.url) ? prev : [...prev, data]));
      if (data.coverUrl) setPhotos((prev) => [...prev, { id: crypto.randomUUID(), url: data.coverUrl, preview: resolveMediaUrl(data.coverUrl) }]);
      if (data.title) {
        const short = data.title.length <= 90;
        setForm((prev) => ({
          ...prev,
          title: prev.title || (short ? data.title : ''),
          description: prev.description || (short ? '' : data.title),
        }));
      }
      return data;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy('');
    }
  };

  const addPhotos = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    setError('');
    setBusy('Préparation des photos…');
    const ready = await Promise.all(files.map(shrinkPhoto));
    setPhotos((prev) => [...prev, ...ready.filter(Boolean).map(withPreview)]);
    const unread = ready.filter((file) => !file).length;
    if (unread) setError(`${unread} photo(s) illisible(s) par ce navigateur. Enregistrez-les en JPEG puis réessayez.`);
    setBusy('');
  };

  const addVideos = (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    const limit = directUpload ? LARGE_VIDEO : SMALL_VIDEO;
    setVideos((prev) => [...prev, ...files.filter((file) => file.size <= limit).map(withPreview)]);
    setError(files.some((file) => file.size > limit)
      ? (directUpload ? 'Une vidéo dépasse 300 Mo. Raccourcissez-la ou collez son lien.' : 'Vidéo trop lourde (2,5 Mo maximum pour le moment). Collez plutôt son lien Instagram ou TikTok.')
      : '');
  };

  const remove = (setList, id) => setList((prev) => prev.filter((item) => {
    if (item.id === id && item.file) URL.revokeObjectURL(item.preview);
    return item.id !== id;
  }));

  const uploadFile = async (file) => {
    const data = new FormData();
    data.append('file', file);
    return (await request('/upload', data)).url;
  };

  const uploadVideo = async (file, label) => {
    if (!directUpload) return uploadFile(file);
    const { upload } = await import('@vercel/blob/client');
    const ext = file.name.match(/\.(mp4|mov|webm|m4v)$/i)?.[0].toLowerCase() || '.mp4';
    const blob = await upload(`videos/video${ext}`, file, {
      access: 'public',
      handleUploadUrl: `${API}/upload/direct`,
      clientPayload: token,
      contentType: file.type || 'video/mp4',
      multipart: file.size > 20 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => setBusy(`${label} ${Math.round(percentage)} %`),
    });
    return blob.url;
  };

  const submit = async (e) => {
    e.preventDefault();
    setPublished('');
    let allLinks = links;
    if (linkText.trim()) { // pasted but not added yet
      const added = await addLink();
      if (!added) return;
      allLinks = [...links.filter((l) => l.url !== added.url), added];
      if (added.coverUrl || added.title) return; // let the agent see what the link filled in
    }
    if (!allLinks.length && !photos.length && !videos.length) {
      setError('Ajoutez un lien, une photo ou une vidéo.');
      return;
    }
    setError('');
    try {
      const images = [];
      for (const [i, photo] of photos.entries()) {
        setBusy(`Envoi de la photo ${i + 1}/${photos.length}…`);
        images.push(photo.url || await uploadFile(photo.file));
      }
      for (const [i, video] of videos.entries()) {
        const label = `Envoi de la vidéo ${i + 1}/${videos.length}…`;
        setBusy(label);
        images.push(await uploadVideo(video.file, label));
      }
      images.push(...allLinks.map((l) => l.url));

      setBusy('Publication…');
      const number = (value) => (value ? Number(value) : undefined);
      const { data } = await request('/listings', {
        ...form,
        title: form.title.trim() || suggestedTitle,
        city: form.location,
        neighborhood: form.neighborhood.trim(),
        price: number(form.price),
        surface: number(form.surface),
        bedrooms: number(form.bedrooms),
        bathrooms: number(form.bathrooms),
        maxGuests: form.status === 'for_stay' ? number(form.maxGuests) : undefined,
        features: form.features.split(',').map((f) => f.trim()).filter(Boolean),
        images,
      });
      [...photos, ...videos].forEach((item) => item.file && URL.revokeObjectURL(item.preview));
      setPublished(data.title);
      setForm({ ...EMPTY, status: form.status, type: form.type });
      setLinks([]);
      setPhotos([]);
      setVideos([]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message || 'La publication a échoué. Réessayez.');
    } finally {
      setBusy('');
    }
  };

  return (
    <form onSubmit={submit} dir="ltr" lang="fr" className="bg-white rounded-2xl border border-[#e5e0d8] p-5 sm:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <h2 className="text-xl font-bold text-[#19221f]">Publier un bien</h2>
        <p className="mt-1 text-sm text-[#55605b]">Un lien, une photo ou une vidéo suffit.</p>
      </div>

      {published && (
        <p role="status" className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>« {published} » est en ligne.</span>
        </p>
      )}

      <section>
        <p className={LABEL}>Photos et vidéos de votre téléphone</p>
        <div className="flex flex-wrap gap-3">
          <label className={`${PICK} border border-[#d8d1c4] hover:border-[#bd6b46] text-[#19221f]`}>
            <ImagePlus className="w-4 h-4 text-[#bd6b46]" aria-hidden="true" />
            Ajouter des photos
            <input type="file" accept="image/*" multiple onChange={addPhotos} className="sr-only" />
          </label>
          <label className={`${PICK} border border-[#d8d1c4] hover:border-[#bd6b46] text-[#19221f]`}>
            <Video className="w-4 h-4 text-[#bd6b46]" aria-hidden="true" />
            Ajouter des vidéos
            <input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-m4v" multiple onChange={addVideos} className="sr-only" />
          </label>
        </div>
        <p className="mt-2 text-sm text-[#55605b]">
          Les vidéos ajoutées ici démarrent toutes seules sur le site. La première photo sert de couverture. {directUpload ? 'Vidéos jusqu’à 300 Mo.' : 'Vidéos jusqu’à 2,5 Mo pour le moment.'}
        </p>
        {(photos.length > 0 || videos.length > 0) && (
          <ul className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-3">
            {[...photos.map((item) => [item, setPhotos]), ...videos.map((item) => [item, setVideos, true])].map(([item, setList, isVideo], i) => (
              <li key={item.id} className="relative aspect-square rounded-xl overflow-hidden bg-[#f0ede6]">
                {isVideo
                  ? <video src={`${item.preview}#t=0.5`} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                  : <img src={item.preview} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />}
                <button type="button" onClick={() => remove(setList, item.id)} aria-label={isVideo ? 'Retirer la vidéo' : `Retirer la photo ${i + 1}`} className="absolute top-1.5 end-1.5 p-2 rounded-full bg-black/70 hover:bg-rose-700 text-white cursor-pointer">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <label htmlFor="social-link" className={LABEL}>Lien de la publication</label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="social-link"
            type="text"
            inputMode="url"
            autoComplete="off"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
            placeholder="https://www.instagram.com/reel/…"
            className={FIELD}
          />
          <button type="button" onClick={() => addLink()} disabled={Boolean(busy) || !linkText.trim()} className={`${PICK} shrink-0 bg-[#19221f] hover:bg-[#2c3a35] text-white disabled:opacity-50`}>
            <Link2 className="w-4 h-4" aria-hidden="true" />
            Ajouter le lien
          </button>
        </div>
        <p className="mt-2 text-sm text-[#55605b]">Instagram, TikTok, YouTube ou Facebook. La publication doit être publique.</p>
        {videos.length === 0 && links.some((l) => l.provider !== 'youtube') && (
          <p className="mt-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
            Instagram, TikTok et Facebook peuvent afficher leur propre bouton au lieu de lancer la vidéo. Pour une lecture automatique, ajoutez aussi le fichier de la vidéo.
          </p>
        )}

        {links.length > 0 && (
          <ul className="mt-4 grid sm:grid-cols-2 gap-4">
            {links.map((link) => (
              <li key={link.url} className="rounded-xl border border-[#e5e0d8] overflow-hidden">
                <div className={link.vertical ? 'h-96' : 'h-56'}><VideoEmbed value={link.url} /></div>
                <div className="flex items-center justify-between gap-3 px-4 py-2 text-sm font-medium text-[#19221f]">
                  {PROVIDER_LABELS[link.provider]}
                  <button type="button" onClick={() => setLinks((prev) => prev.filter((l) => l.url !== link.url))} className="p-2 text-rose-700 hover:text-rose-900 cursor-pointer" aria-label={`Retirer le lien ${PROVIDER_LABELS[link.provider]}`}>
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid sm:grid-cols-2 gap-5">
        <label>
          <span className={LABEL}>Vente ou location</span>
          <select value={form.status} onChange={set('status')} className={FIELD}>
            <option value="for_sale">À vendre</option>
            <option value="for_rent">À louer</option>
            <option value="for_stay">Séjour à la nuit (réservation)</option>
          </select>
        </label>
        <label>
          <span className={LABEL}>Type de bien</span>
          <select value={form.type} onChange={set('type')} className={FIELD}>
            {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          <span className={LABEL}>Prix en MAD{form.status === 'for_rent' ? ' par mois' : form.status === 'for_stay' ? ' par nuit' : ''}</span>
          <input type="number" min="1" inputMode="numeric" value={form.price} onChange={set('price')} placeholder="Vide : « Prix sur demande »" className={FIELD} />
        </label>
        <label>
          <span className={LABEL}>Quartier</span>
          <input type="text" value={form.neighborhood} onChange={set('neighborhood')} placeholder="Hay El Qods" className={FIELD} />
        </label>
        {form.status === 'for_stay' && (
          <div className="sm:col-span-2">
            <span className={LABEL}>Position sur la carte</span>
            <Suspense fallback={<div className="h-64 rounded-xl bg-[#f0ede6]" />}>
              <LocationPicker
                latitude={form.latitude}
                longitude={form.longitude}
                onChange={(pin) => setForm((prev) => ({ ...prev, ...pin }))}
                help="Touchez la carte à l’endroit du logement. Le repère se déplace."
                removeLabel="Retirer le repère"
              />
            </Suspense>
          </div>
        )}
        {form.status === 'for_stay' && (
          <label>
            <span className={LABEL}>Personnes au maximum</span>
            <input type="number" min="1" max="50" inputMode="numeric" value={form.maxGuests} onChange={set('maxGuests')} placeholder="4" className={FIELD} />
          </label>
        )}
        <label className="sm:col-span-2">
          <span className={LABEL}>Titre</span>
          <input type="text" maxLength={140} dir="auto" value={form.title} onChange={set('title')} placeholder={suggestedTitle} className={FIELD} />
        </label>
      </section>

      <details className="group border-t border-[#e5e0d8] pt-5">
        <summary className="flex items-center justify-between cursor-pointer text-sm font-semibold text-[#19221f] list-none">
          Plus de détails (facultatif)
          <ChevronDown className="w-5 h-5 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-5 grid sm:grid-cols-3 gap-5">
          <label>
            <span className={LABEL}>Surface (m²)</span>
            <input type="number" min="1" inputMode="numeric" value={form.surface} onChange={set('surface')} className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>Chambres</span>
            <input type="number" min="0" inputMode="numeric" value={form.bedrooms} onChange={set('bedrooms')} className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>Salles de bain</span>
            <input type="number" min="0" inputMode="numeric" value={form.bathrooms} onChange={set('bathrooms')} className={FIELD} />
          </label>
          <label className="sm:col-span-3">
            <span className={LABEL}>Titre foncier</span>
            <select value={form.titleStatus} onChange={set('titleStatus')} className={FIELD}>
              <option value="">Non précisé</option>
              <option value="titled">Titré / محفظ</option>
              <option value="untitled">Non titré / غير محفظ</option>
            </select>
          </label>
          <label className="sm:col-span-3">
            <span className={LABEL}>Description</span>
            <textarea rows={4} dir="auto" value={form.description} onChange={set('description')} className={FIELD} />
          </label>
          <label className="sm:col-span-3">
            <span className={LABEL}>Équipements, séparés par des virgules</span>
            <input type="text" value={form.features} onChange={set('features')} placeholder="Garage, Climatisation, Ascenseur" className={FIELD} />
          </label>
        </div>
      </details>

      <div className="border-t border-[#e5e0d8] pt-5 space-y-4">
        {error && (
          <p role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        <button type="submit" disabled={Boolean(busy)} className="w-full sm:w-auto px-8 py-3.5 bg-[#a55a38] hover:bg-[#8d4a2c] text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70">
          {busy ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> : <FilePlus2 className="w-4 h-4" aria-hidden="true" />}
          <span aria-live="polite">{busy || 'Publier le bien'}</span>
        </button>
      </div>
    </form>
  );
}

export default PublishTab;
