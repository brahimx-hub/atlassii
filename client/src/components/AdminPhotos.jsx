import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2, Video } from 'lucide-react';
import { isImageMedia, resolveMediaUrl } from '../lib/mediaUrl';
import { shrinkPhoto } from './PublishTab';
import { tr } from '../lib/adminText';

const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const ICON_BTN = 'w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white/95 text-[#10211f] shadow-sm hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2412a]';

/** Sends the new photos and returns every address, in order */
export async function uploadPhotos(token, photos, onProgress) {
  const urls = [];
  const fresh = photos.filter((p) => p.file).length;
  let sent = 0;
  for (const p of photos) {
    if (p.url) { urls.push(p.url); continue; }
    onProgress?.(tr('Envoi des photos… {0}/{1}', ++sent, fresh));
    const body = new FormData();
    body.append('file', p.file);
    const res = await fetch(`${API}/upload`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.url) throw new Error(tr(json.error) || tr('Une photo n’a pas pu être envoyée. Réessayez.'));
    urls.push(json.url);
  }
  return urls;
}

/** Photos in order, the first is the cover. An item is { id, url } once saved, { id, file, preview } when new. */
export function PhotoManager({ photos, setPhotos }) {
  const [note, setNote] = useState('');
  const [reading, setReading] = useState(false);
  const previews = useRef([]);
  useEffect(() => () => previews.current.forEach((address) => URL.revokeObjectURL(address)), []);

  const move = (index, to) => setPhotos((list) => {
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    return next;
  });

  const addFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setNote('');
    setReading(true);
    const added = [];
    for (const file of files) {
      const small = file.type.startsWith('image/') ? await shrinkPhoto(file) : null;
      if (!small) continue;
      const preview = URL.createObjectURL(small);
      previews.current.push(preview);
      added.push({ id: crypto.randomUUID(), file: small, preview });
    }
    setReading(false);
    if (added.length < files.length) setNote(tr('Certains fichiers ne sont pas des photos lisibles et n’ont pas été ajoutés.'));
    setPhotos((list) => [...list, ...added]);
  };

  return (
    <>
        <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mt-1">
          {photos.map((p, i) => {
            const src = p.preview || resolveMediaUrl(p.url);
            const image = p.file || isImageMedia(p.url);
            return (
              <li key={p.id} className={`relative aspect-[4/3] rounded-lg overflow-hidden bg-[#e3ebea] ${i === 0 ? 'ring-2 ring-[#c2412a]' : ''}`}>
                {image
                  ? <img src={src} alt={tr('Photo {0}', i + 1)} className="w-full h-full object-cover" loading="lazy" />
                  : <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[11px] text-[#4a5f5c]"><Video className="w-5 h-5" aria-hidden="true" />{tr('Vidéo / lien')}</div>}
                {i === 0 && <span className="absolute top-1.5 start-1.5 px-2 py-0.5 rounded-full bg-[#c2412a] text-white text-[10px] font-bold">{tr('Couverture')}</span>}
                {p.file && <span className="absolute top-1.5 end-1.5 px-2 py-0.5 rounded-full bg-[#10211f] text-white text-[10px] font-bold">{tr('Nouvelle')}</span>}
                <div className="absolute inset-x-0 bottom-0 p-1.5 flex justify-between gap-1 bg-gradient-to-t from-black/50 to-transparent" dir="ltr">
                  <button type="button" className={ICON_BTN} onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={tr('Photo {0} : avancer', i + 1)}><ArrowLeft className="w-4 h-4" /></button>
                  <button type="button" className={ICON_BTN} onClick={() => move(i, 0)} disabled={i === 0} aria-label={tr('Photo {0} : mettre en couverture', i + 1)}><Star className="w-4 h-4" /></button>
                  <button type="button" className={`${ICON_BTN} text-[#b3261e]`} onClick={() => setPhotos((list) => list.filter((x) => x.id !== p.id))} aria-label={tr('Photo {0} : retirer', i + 1)}><Trash2 className="w-4 h-4" /></button>
                  <button type="button" className={ICON_BTN} onClick={() => move(i, i + 1)} disabled={i === photos.length - 1} aria-label={tr('Photo {0} : reculer', i + 1)}><ArrowRight className="w-4 h-4" /></button>
                </div>
              </li>
            );
          })}
          <li>
            <label className="aspect-[4/3] rounded-lg border-2 border-dashed border-[#cfdcdb] hover:border-[#c2412a] flex flex-col items-center justify-center gap-1 text-xs font-semibold text-[#4a5f5c] cursor-pointer focus-within:ring-2 focus-within:ring-[#c2412a]">
              <ImagePlus className="w-5 h-5 text-[#c2412a]" aria-hidden="true" />
              {reading ? tr('Préparation…') : tr('Ajouter des photos')}
              <input type="file" accept="image/*" multiple className="sr-only" onChange={addFiles} />
            </label>
          </li>
        </ul>
      {note && <p role="alert" className="text-xs text-[#b3261e] mt-2">{note}</p>}
    </>
  );
}
