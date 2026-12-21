import { useCallback, useEffect, useState } from 'react';
import { Check, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { StayFields, stayValues } from './StayFields';
import { STAY_AMENITIES } from './StayAmenities';
import { useLanguage } from '../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';
import { PhotoManager, uploadPhotos } from './AdminPhotos';
import { cleanPricingRule } from '../lib/stayPrice';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const API = API_BASE.endsWith('/') ? API_BASE.slice(0, -1) : API_BASE;

const FIELD = 'w-full px-3 py-2 bg-[#fcfaf7] border border-[#e7e2d8] rounded-xl text-sm text-[#19221f] focus:outline-none focus:border-[#bd6b46]';
const LABEL = 'text-xs font-semibold text-[#19221f]';
const BTN = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer disabled:opacity-50';
const BTN_MAIN = `${BTN} bg-[#19221f] text-white border-[#19221f] hover:bg-[#30403a]`;
const BTN_SOFT = `${BTN} bg-white text-[#19221f] border-[#e7e2d8] hover:border-[#bd6b46]`;
const BTN_DANGER = `${BTN} bg-white text-rose-700 border-rose-200 hover:bg-rose-50`;

export const UNIT_KINDS = [['ROOM', 'Chambre'], ['APARTMENT', 'Appartement'], ['SUITE', 'Suite'], ['STUDIO', 'Studio']];

async function call(token, path, method = 'GET', body) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Échec. Réessayez.');
  return j.data;
}

/** Price, guests, times, rules and equipment of a stay that is already on the site */
export function StayEditor({ listing, token, onSaved }) {
  const [price, setPrice] = useState(listing.price || '');
  const [maxGuests, setMaxGuests] = useState(listing.maxGuests || '');
  const [stay, setStay] = useState(() => stayValues(listing));
  const pinned = listing.latitude != null && listing.longitude != null;
  const [mapsLink, setMapsLink] = useState('');
  const [compare, setCompare] = useState(() => (Array.isArray(listing.priceCompare) ? listing.priceCompare : []).map(r => ({ ...r })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hasRooms = listing.unitCount > 0;

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await call(token, `/admin/listings/${listing.id}/stay`, 'PATCH', { ...(!hasRooms && { price, maxGuests }), ...stay, priceCompare: compare, ...(mapsLink.trim() && { mapsLink }) });
      setMapsLink('');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 mb-3 flex flex-col gap-3">
      {hasRooms ? (
        <p className="text-xs text-[#55605b]">Résidence avec plusieurs logements : le prix et le nombre de personnes se règlent sur chaque logement ci-dessous.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Prix par nuit (MAD)
            <input type="number" min="0" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value)} className={`${FIELD} mt-1`} />
          </label>
          <label className={LABEL}>Personnes au maximum
            <input type="number" min="1" max="50" inputMode="numeric" value={maxGuests} onChange={e => setMaxGuests(e.target.value)} className={`${FIELD} mt-1`} />
          </label>
        </div>
      )}
      <StayFields value={stay} onChange={setStay} fieldClass={FIELD} />

      <label className={LABEL}>Emplacement exact (lien Google Maps)
        <input type="url" value={mapsLink} onChange={e => setMapsLink(e.target.value)} placeholder="https://maps.app.goo.gl/…" className={`${FIELD} mt-1`} />
        <span className="block mt-1 text-[11px] font-normal text-[#7d8882]">
          {pinned ? `Position enregistrée : ${listing.latitude}, ${listing.longitude}. Collez un nouveau lien pour la changer.` : 'Aucune position : la carte montre seulement la ville. Dans Google Maps, touchez le bâtiment, « Partager », puis collez le lien ici.'}
        </span>
      </label>

      <fieldset className="p-3 rounded-xl bg-[#fcfaf7] border border-[#efeae1] flex flex-col gap-2">
        <legend className="px-1 text-xs font-semibold text-[#55605b]">Comparaison des prix (affichée sur la page)</legend>
        <p className="text-[11px] text-[#7d8882]">Prix par nuit du même logement sur un autre site, frais compris, avec la date où vous l’avez vu. Un prix vu il y a plus de 30 jours n’est plus affiché. Logement : un nom (401) ou plusieurs séparés par des virgules (101, 102, 103) ; vide = toute la résidence. Le nom du site s’affiche flouté sur la page.</p>
        {compare.map((r, i) => {
          const setRow = (key) => (e) => setCompare(list => list.map((x, j) => (j === i ? { ...x, [key]: e.target.value } : x)));
          return (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_7rem_9rem_auto] gap-2 items-end">
              <label className={LABEL}>Site<input value={r.site} onChange={setRow('site')} maxLength={40} placeholder="Nom du site" className={`${FIELD} mt-1`} /></label>
              <label className={LABEL}>Logement<input value={r.room || ''} onChange={setRow('room')} maxLength={80} placeholder="401" className={`${FIELD} mt-1`} /></label>
              <label className={LABEL}>Prix (MAD)<input type="number" min="1" inputMode="numeric" value={r.price} onChange={setRow('price')} className={`${FIELD} mt-1`} /></label>
              <label className={LABEL}>Vu le<input type="date" value={r.checkedOn} onChange={setRow('checkedOn')} className={`${FIELD} mt-1`} /></label>
              <button type="button" className={BTN_DANGER} onClick={() => setCompare(list => list.filter((_, j) => j !== i))}><Trash2 className="w-3.5 h-3.5" />Retirer</button>
            </div>
          );
        })}
        <div><button type="button" className={BTN_SOFT} onClick={() => setCompare(list => [...list, { site: '', room: '', price: '', checkedOn: new Date().toISOString().slice(0, 10) }])}><Plus className="w-3.5 h-3.5" />Ajouter un prix</button></div>
      </fieldset>

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div><button type="button" className={BTN_MAIN} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{busy ? 'Enregistrement…' : 'Enregistrer'}</button></div>
      <UnitsEditor listing={listing} token={token} onChanged={onSaved} />
    </div>
  );
}

const blankUnit = (sortOrder) => ({ name: '', kind: 'ROOM', maxGuests: 2, basePrice: '', bedrooms: '', bathrooms: '', amenities: [], images: [], sortOrder, longStayNights: '', longStayPrice: '', callFromNights: '' });
const formOf = (u) => {
  const rule = cleanPricingRule(u.pricingRule) || {};
  return { ...u, basePrice: u.basePrice || '', bedrooms: u.bedrooms ?? '', bathrooms: u.bathrooms ?? '', images: (u.images || []).map(i => i.url), longStayNights: rule.longStayNights || '', longStayPrice: rule.longStayPrice || '', callFromNights: rule.callFromNights || '' };
};
/** The form's three price-rule fields become the room's pricingRule */
const withRule = ({ longStayNights, longStayPrice, callFromNights, pricingRule: _old, ...rest }) => ({ ...rest, pricingRule: { longStayNights, longStayPrice, callFromNights } });

/** One room: its name, type, price, capacity, equipment and photos */
function UnitForm({ value, photos, onSave, onCancel, busy }) {
  const { t } = useLanguage();
  const [own, setOwn] = useState(() => value.images.map((url) => ({ id: url, url })));
  const others = photos.filter((url) => !own.some((p) => p.url === url));
  const [form, setForm] = useState(value);
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));
  const toggle = (key, item) => setForm(f => ({ ...f, [key]: f[key].includes(item) ? f[key].filter(x => x !== item) : [...f[key], item] }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form, own); }} className="flex flex-col gap-3 p-3 rounded-xl border border-[#e7e2d8] bg-white">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <label className={LABEL}>Nom
          <input required maxLength={80} value={form.name} onChange={set('name')} placeholder="Chambre 101" className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>Type
          <select value={form.kind} onChange={set('kind')} className={`${FIELD} mt-1 cursor-pointer`}>
            {UNIT_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className={LABEL}>Prix par nuit (MAD)
          <input type="number" min="0" inputMode="numeric" value={form.basePrice} onChange={set('basePrice')} placeholder="0 = sur demande" className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>Personnes au maximum
          <input type="number" min="1" max="50" required inputMode="numeric" value={form.maxGuests} onChange={set('maxGuests')} className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>Chambres à coucher
          <input type="number" min="0" max="50" inputMode="numeric" value={form.bedrooms} onChange={set('bedrooms')} className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>Salles de bain
          <input type="number" min="0" max="50" inputMode="numeric" value={form.bathrooms} onChange={set('bathrooms')} className={`${FIELD} mt-1`} />
        </label>
      </div>
      <fieldset className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-2.5 rounded-xl bg-[#fcfaf7] border border-[#efeae1]">
        <legend className="px-1 text-xs font-semibold text-[#55605b]">Séjour long (facultatif)</legend>
        <label className={LABEL}>À partir de (nuits)
          <input type="number" min="2" max="365" inputMode="numeric" value={form.longStayNights} onChange={set('longStayNights')} placeholder="7" className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>Prix par nuit alors (MAD)
          <input type="number" min="1" inputMode="numeric" value={form.longStayPrice} onChange={set('longStayPrice')} placeholder="350" className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>Sur appel à partir de (nuits)
          <input type="number" min="2" max="365" inputMode="numeric" value={form.callFromNights} onChange={set('callFromNights')} placeholder="30" className={`${FIELD} mt-1`} />
        </label>
        <p className="col-span-full text-[11px] text-[#7d8882]">Exemple : 7 nuits et plus à 350 MAD la nuit ; à partir de 30 nuits, le client appelle pour négocier (pas de réservation en ligne). Laissez vide pour ne rien changer.</p>
      </fieldset>
      <div>
        <span className={`${LABEL} block mb-1`}>Équipements du logement</span>
        <div className="flex flex-wrap gap-1.5">
          {STAY_AMENITIES.map(([key, Icon]) => {
            const on = form.amenities.includes(key);
            return (
              <button key={key} type="button" aria-pressed={on} onClick={() => toggle('amenities', key)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer ${on ? 'bg-[#0d3d45] border-[#0d3d45] text-white' : 'bg-white border-[#e7e2d8] text-[#30403a]'}`}>
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />{t(`stay.amenity.${key}`)}
              </button>
            );
          })}
        </div>
      </div>
      <fieldset>
        <legend className={`${LABEL} mb-1`}>Photos de ce logement ({own.length}) — la première est la photo principale</legend>
        <PhotoManager photos={own} setPhotos={setOwn} />
        <p className="text-[11px] text-[#7d8882] mt-2">Une photo retirée d’ici retourne dans les photos de la résidence.</p>
        {others.length > 0 && (
          <details className="mt-2">
            <summary className="text-xs font-semibold text-[#19221f] cursor-pointer">Choisir parmi les photos déjà sur le site ({others.length})</summary>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 mt-2">
              {others.map((url, i) => (
                <button key={url} type="button" aria-label={`Ajouter la photo ${i + 1} à ce logement`} onClick={() => setOwn((list) => [...list, { id: url, url }])}
                  className="relative aspect-square rounded-lg overflow-hidden border-2 border-transparent hover:border-[#bd6b46] cursor-pointer">
                  {isImageMedia(url) ? <img src={resolveMediaUrl(url)} alt="" className="w-full h-full object-cover" loading="lazy" /> : <span className="text-[10px]">vidéo</span>}
                </button>
              ))}
            </div>
          </details>
        )}
      </fieldset>
      <div className="flex gap-2">
        <button type="submit" className={BTN_MAIN} disabled={busy}><Check className="w-3.5 h-3.5" />{busy ? 'Enregistrement…' : 'Enregistrer le logement'}</button>
        <button type="button" className={BTN_SOFT} onClick={onCancel}><X className="w-3.5 h-3.5" />Annuler</button>
      </div>
    </form>
  );
}

/** The rooms of a residence. A stay without rooms is booked as a whole, as before. */
export function UnitsEditor({ listing, token, onChanged }) {
  const [units, setUnits] = useState([]);
  const [editing, setEditing] = useState(null); // a room id, or 'new'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setUnits(await call(token, `/admin/listings/${listing.id}/units`)); } catch (err) { setError(err.message); }
  }, [listing.id, token]);
  useEffect(() => { load(); }, [load]);

  // Every photo of the residence and of its rooms can be given to a room
  const photos = [...new Set([...(listing.images || []).map(i => i.url), ...units.flatMap(u => (u.images || []).map(i => i.url))])];

  const run = async (job) => {
    setBusy(true);
    setError('');
    try {
      await job();
      setEditing(null);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const save = (form, own) => run(async () => {
    const body = withRule({ ...form, images: await uploadPhotos(token, own) });
    return editing === 'new'
      ? call(token, `/admin/listings/${listing.id}/units`, 'POST', body)
      : call(token, `/admin/listings/${listing.id}/units/${editing}`, 'PATCH', body);
  });
  const setStatus = (u, status) => run(() => call(token, `/admin/listings/${listing.id}/units/${u.id}`, 'PATCH', { status }));
  const remove = (u) => {
    if (!window.confirm(`Supprimer « ${u.name} » ? Ses photos restent sur la résidence.`)) return;
    run(() => call(token, `/admin/listings/${listing.id}/units/${u.id}`, 'DELETE'));
  };
  const kindLabel = (k) => UNIT_KINDS.find(([key]) => key === k)?.[1] || k;

  return (
    <div className="flex flex-col gap-2 pt-3 border-t border-[#e7e2d8]">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm text-[#19221f]">Logements ({units.length})</strong>
        {editing !== 'new' && (
          <button type="button" className={BTN_SOFT} onClick={() => setEditing('new')}><Plus className="w-3.5 h-3.5" />Ajouter un logement</button>
        )}
      </div>
      {units.length === 0 && editing !== 'new' && (
        <p className="text-xs text-[#7d8882]">Aucun logement ajouté : le bien se réserve en entier. Pour une résidence, ajoutez ses chambres ou appartements (chacun a son prix, sa capacité et son calendrier).</p>
      )}
      {editing === 'new' && <UnitForm value={blankUnit(units.length)} photos={photos} busy={busy} onSave={save} onCancel={() => setEditing(null)} />}
      {units.map((u) => (editing === u.id ? (
        <UnitForm key={u.id} value={formOf(u)} photos={photos} busy={busy} onSave={save} onCancel={() => setEditing(null)} />
      ) : (
        <div key={u.id} className={`flex flex-wrap items-center gap-3 p-2.5 rounded-xl border border-[#e7e2d8] ${u.status === 'PAUSED' ? 'bg-[#f0ede6] opacity-75' : 'bg-white'}`}>
          {u.images?.[0] && isImageMedia(u.images[0].url)
            ? <img src={resolveMediaUrl(u.images[0].url)} alt="" className="w-12 h-12 rounded-lg object-cover" />
            : <span className="w-12 h-12 rounded-lg bg-[#f0ede6]" />}
          <div className="flex-1 min-w-40 text-sm">
            <strong className="text-[#19221f]">{u.name}</strong>
            <span className="text-xs text-[#55605b]"> · {kindLabel(u.kind)}{u.status === 'PAUSED' && ' · en pause'}</span>
            <div className="text-xs text-[#55605b]" dir="ltr">
              {u.basePrice > 0 ? `${new Intl.NumberFormat('fr-MA').format(u.basePrice)} MAD / nuit` : 'Prix sur demande'}{u.pricingRule?.longStayNights ? ` (${new Intl.NumberFormat('fr-MA').format(u.pricingRule.longStayPrice)} dès ${u.pricingRule.longStayNights} nuits)` : ''}{u.pricingRule?.callFromNights ? ` · sur appel dès ${u.pricingRule.callFromNights} nuits` : ''} · {u.maxGuests} pers. · {u.images?.length || 0} photos · {u.bookingCount} réservations
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={BTN_SOFT} disabled={busy} onClick={() => setEditing(u.id)}>Modifier</button>
            {u.status === 'ACTIVE'
              ? <button type="button" className={BTN_SOFT} disabled={busy} onClick={() => setStatus(u, 'PAUSED')}><Pause className="w-3.5 h-3.5" />Pause</button>
              : <button type="button" className={BTN_SOFT} disabled={busy} onClick={() => setStatus(u, 'ACTIVE')}><Play className="w-3.5 h-3.5" />Réactiver</button>}
            {u.bookingCount === 0 && <button type="button" className={BTN_DANGER} disabled={busy} onClick={() => remove(u)}><Trash2 className="w-3.5 h-3.5" />Supprimer</button>}
          </div>
        </div>
      )))}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  );
}
