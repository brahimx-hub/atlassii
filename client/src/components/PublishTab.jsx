import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, FilePlus2, ImagePlus, Link2, RefreshCw, Trash2, Video } from 'lucide-react';
import { parseSocialLink } from '../../../shared/socialLink';
import { PROVIDER_LABELS, resolveMediaUrl } from '../lib/mediaUrl';
import { VideoEmbed } from './VideoEmbed';
import { EMPTY_STAY, StayFields } from './StayFields';
import { tr } from '../lib/adminText';


const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const EMPTY = {
  title: '', type: 'apartment', status: 'for_sale', price: '', neighborhood: '', titleStatus: '',
  surface: '', bedrooms: '', bathrooms: '', location: 'Laayoune', description: '', features: '', maxGuests: '',
};

const TYPES = [
  ['apartment', 'Appartement'], ['villa', 'Villa'], ['riad', 'Riad'], ['other', 'Duplex / Penthouse'],
  ['land', 'Terrain'], ['commercial', 'Local commercial'], ['hotel', 'Hôtel / maison d’hôtes'], ['room', 'Chambre'],
];

// Requests through the site stop at about 4 MB, unless Vercel Blob takes the file directly
const SMALL_VIDEO = 2.5 * 1024 * 1024;
const LARGE_VIDEO = 300 * 1024 * 1024;

const FIELD = 'w-full px-4 py-3 bg-[#f6faf9] border border-[#d9e3e2] rounded-xl text-base sm:text-sm text-[#10211f] focus:outline-none focus:border-[#c2412a] focus:ring-2 focus:ring-[#c2412a]/20';
const LABEL = 'block text-sm font-semibold text-[#10211f] mb-1.5';
const PICK = 'cursor-pointer inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-[#c2412a]';

/** Shrinks a photo to a size that uploads quickly. Returns null when the browser cannot read it. */
export function shrinkPhoto(file) {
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
  const [stay, setStay] = useState(EMPTY_STAY);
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

  // Used when the title is left empty: it goes on the site, so it stays in French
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
    if (!res.ok) throw new Error(tr(json.error) || tr('Le serveur n’a pas répondu. Réessayez.'));
    return json;
  };

  const addLink = async (text = linkText) => {
    setError('');
    setPublished('');
    if (!parseSocialLink(text)) {
      setError(tr('Lien non reconnu. Collez le lien d’une publication Instagram, TikTok, YouTube ou Facebook.'));
      return null;
    }
    setBusy(tr('Lecture du lien…'));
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
    setBusy(tr('Préparation des photos…'));
    const ready = await Promise.all(files.map(shrinkPhoto));
    setPhotos((prev) => [...prev, ...ready.filter(Boolean).map(withPreview)]);
    const unread = ready.filter((file) => !file).length;
    if (unread) setError(tr('{0} photo(s) illisible(s) par ce navigateur. Enregistrez-les en JPEG puis réessayez.', unread));
    setBusy('');
  };

  const addVideos = (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    const limit = directUpload ? LARGE_VIDEO : SMALL_VIDEO;
    setVideos((prev) => [...prev, ...files.filter((file) => file.size <= limit).map(withPreview)]);
    setError(files.some((file) => file.size > limit)
      ? (directUpload ? tr('Une vidéo dépasse 300 Mo. Raccourcissez-la ou collez son lien.') : tr('Vidéo trop lourde (2,5 Mo maximum pour le moment). Collez plutôt son lien Instagram ou TikTok.'))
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
      setError(tr('Ajoutez un lien, une photo ou une vidéo.'));
      return;
    }
    setError('');
    try {
      const images = [];
      for (const [i, photo] of photos.entries()) {
        setBusy(tr('Envoi de la photo {0}/{1}…', i + 1, photos.length));
        images.push(photo.url || await uploadFile(photo.file));
      }
      for (const [i, video] of videos.entries()) {
        const label = tr('Envoi de la vidéo {0}/{1}…', i + 1, videos.length);
        setBusy(label);
        images.push(await uploadVideo(video.file, label));
      }
      images.push(...allLinks.map((l) => l.url));

      setBusy(tr('Publication…'));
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
        ...(form.status === 'for_stay' ? stay : {}),
        features: form.features.split(/[,،]/).map((f) => f.trim()).filter(Boolean),
        images,
      });
      [...photos, ...videos].forEach((item) => item.file && URL.revokeObjectURL(item.preview));
      setPublished(data.title);
      setForm({ ...EMPTY, status: form.status, type: form.type });
      setStay(EMPTY_STAY);
      setLinks([]);
      setPhotos([]);
      setVideos([]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message || tr('La publication a échoué. Réessayez.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-[#d9e3e2] p-5 sm:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <h2 className="text-xl font-bold text-[#10211f]">{tr('Publier un bien')}</h2>
        <p className="mt-1 text-sm text-[#4a5f5c]">{tr('Un lien, une photo ou une vidéo suffit.')}</p>
      </div>

      {published && (
        <p role="status" className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{tr('« {0} » est en ligne.', published)}</span>
        </p>
      )}

      <section>
        <p className={LABEL}>{tr('Photos et vidéos de votre téléphone')}</p>
        <div className="flex flex-wrap gap-3">
          <label className={`${PICK} border border-[#cfdcdb] hover:border-[#c2412a] text-[#10211f]`}>
            <ImagePlus className="w-4 h-4 text-[#c2412a]" aria-hidden="true" />
            {tr('Ajouter des photos')}
            <input type="file" accept="image/*" multiple onChange={addPhotos} className="sr-only" />
          </label>
          <label className={`${PICK} border border-[#cfdcdb] hover:border-[#c2412a] text-[#10211f]`}>
            <Video className="w-4 h-4 text-[#c2412a]" aria-hidden="true" />
            {tr('Ajouter des vidéos')}
            <input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-m4v" multiple onChange={addVideos} className="sr-only" />
          </label>
        </div>
        <p className="mt-2 text-sm text-[#4a5f5c]">
          {tr('Les vidéos ajoutées ici démarrent toutes seules sur le site. La première photo sert de couverture.')}{' '}{directUpload ? tr('Vidéos jusqu’à 300 Mo.') : tr('Vidéos jusqu’à 2,5 Mo pour le moment.')}
        </p>
        {(photos.length > 0 || videos.length > 0) && (
          <ul className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-3">
            {[...photos.map((item) => [item, setPhotos]), ...videos.map((item) => [item, setVideos, true])].map(([item, setList, isVideo], i) => (
              <li key={item.id} className="relative aspect-square rounded-xl overflow-hidden bg-[#edf3f2]">
                {isVideo
                  ? <video src={`${item.preview}#t=0.5`} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                  : <img src={item.preview} alt={tr('Photo {0}', i + 1)} className="w-full h-full object-cover" />}
                <button type="button" onClick={() => remove(setList, item.id)} aria-label={isVideo ? tr('Retirer la vidéo') : tr('Retirer la photo {0}', i + 1)} className="absolute top-1.5 end-1.5 p-2 rounded-full bg-black/70 hover:bg-rose-700 text-white cursor-pointer">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <label htmlFor="social-link" className={LABEL}>{tr('Lien de la publication')}</label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="social-link"
            type="text"
            dir="ltr"
            inputMode="url"
            autoComplete="off"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
            placeholder="https://www.instagram.com/reel/…"
            className={FIELD}
          />
          <button type="button" onClick={() => addLink()} disabled={Boolean(busy) || !linkText.trim()} className={`dx-btn shrink-0 !min-h-11`}>
            <Link2 className="w-4 h-4" aria-hidden="true" />
            {tr('Ajouter le lien')}
          </button>
        </div>
        <p className="mt-2 text-sm text-[#4a5f5c]">{tr('Instagram, TikTok, YouTube ou Facebook. La publication doit être publique.')}</p>
        {videos.length === 0 && links.some((l) => l.provider !== 'youtube') && (
          <p className="mt-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
            {tr('Instagram, TikTok et Facebook peuvent afficher leur propre bouton au lieu de lancer la vidéo. Pour une lecture automatique, ajoutez aussi le fichier de la vidéo.')}
          </p>
        )}

        {links.length > 0 && (
          <ul className="mt-4 grid sm:grid-cols-2 gap-4">
            {links.map((link) => (
              <li key={link.url} className="rounded-xl border border-[#d9e3e2] overflow-hidden">
                <div className={link.vertical ? 'h-96' : 'h-56'}><VideoEmbed value={link.url} /></div>
                <div className="flex items-center justify-between gap-3 px-4 py-2 text-sm font-medium text-[#10211f]">
                  {PROVIDER_LABELS[link.provider]}
                  <button type="button" onClick={() => setLinks((prev) => prev.filter((l) => l.url !== link.url))} className="p-2 text-rose-700 hover:text-rose-900 cursor-pointer" aria-label={tr('Retirer le lien {0}', PROVIDER_LABELS[link.provider])}>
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
          <span className={LABEL}>{tr('Vente ou location')}</span>
          <select value={form.status} onChange={set('status')} className={FIELD}>
            <option value="for_sale">{tr('À vendre')}</option>
            <option value="for_rent">{tr('À louer')}</option>
            <option value="for_stay">{tr('Séjour à la nuit (réservation)')}</option>
          </select>
        </label>
        <label>
          <span className={LABEL}>{tr('Type de bien')}</span>
          <select value={form.type} onChange={set('type')} className={FIELD}>
            {TYPES.map(([value, label]) => <option key={value} value={value}>{tr(label)}</option>)}
          </select>
        </label>
        <label>
          <span className={LABEL}>{form.status === 'for_rent' ? tr('Loyer par mois (MAD)') : form.status === 'for_stay' ? tr('Prix par nuit (MAD)') : tr('Prix (MAD)')}</span>
          <input type="number" min="1" inputMode="numeric" value={form.price} onChange={set('price')} placeholder={tr('Vide : « Prix sur demande »')} className={FIELD} />
        </label>
        <label>
          <span className={LABEL}>{tr('Quartier')}</span>
          <input type="text" value={form.neighborhood} onChange={set('neighborhood')} placeholder="Hay El Qods" className={FIELD} />
        </label>
        {form.status === 'for_stay' && (
          <label>
            <span className={LABEL}>{tr('Personnes au maximum')}</span>
            <input type="number" min="1" max="50" inputMode="numeric" value={form.maxGuests} onChange={set('maxGuests')} placeholder="4" className={FIELD} />
          </label>
        )}
        <label className="sm:col-span-2">
          <span className={LABEL}>{tr('Titre')}</span>
          <input type="text" maxLength={140} dir="auto" value={form.title} onChange={set('title')} placeholder={suggestedTitle} className={FIELD} />
        </label>
      </section>

      {form.status === 'for_stay' && <StayFields value={stay} onChange={setStay} fieldClass={FIELD} />}

      <details className="group border-t border-[#d9e3e2] pt-5">
        <summary className="flex items-center justify-between cursor-pointer text-sm font-semibold text-[#10211f] list-none">
          {tr('Plus de détails (facultatif)')}
          <ChevronDown className="w-5 h-5 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-5 grid sm:grid-cols-3 gap-5">
          <label>
            <span className={LABEL}>{tr('Surface (m²)')}</span>
            <input type="number" min="1" inputMode="numeric" value={form.surface} onChange={set('surface')} className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>{tr('Chambres')}</span>
            <input type="number" min="0" inputMode="numeric" value={form.bedrooms} onChange={set('bedrooms')} className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>{tr('Salles de bain')}</span>
            <input type="number" min="0" inputMode="numeric" value={form.bathrooms} onChange={set('bathrooms')} className={FIELD} />
          </label>
          <label className="sm:col-span-3">
            <span className={LABEL}>{tr('Titre foncier')}</span>
            <select value={form.titleStatus} onChange={set('titleStatus')} className={FIELD}>
              <option value="">{tr('Non précisé')}</option>
              <option value="titled">{tr('Titré / محفظ')}</option>
              <option value="untitled">{tr('Non titré / غير محفظ')}</option>
            </select>
          </label>
          <label className="sm:col-span-3">
            <span className={LABEL}>{tr('Description')}</span>
            <textarea rows={4} dir="auto" value={form.description} onChange={set('description')} className={FIELD} />
          </label>
          <label className="sm:col-span-3">
            <span className={LABEL}>{tr('Équipements, séparés par des virgules')}</span>
            <input type="text" value={form.features} onChange={set('features')} placeholder="Garage, Climatisation, Ascenseur" className={FIELD} />
          </label>
        </div>
      </details>

      <div className="border-t border-[#d9e3e2] pt-5 space-y-4">
        {error && (
          <p role="alert" className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        <button type="submit" disabled={Boolean(busy)} className="w-full sm:w-auto px-8 py-3.5 bg-[#a33421] hover:bg-[#a33421] text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70">
          {busy ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> : <FilePlus2 className="w-4 h-4" aria-hidden="true" />}
          <span aria-live="polite">{busy || tr('Publier le bien')}</span>
        </button>
      </div>
    </form>
  );
}

export default PublishTab;
