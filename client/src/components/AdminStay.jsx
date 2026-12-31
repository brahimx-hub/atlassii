import { useCallback, useEffect, useState } from 'react';
import { Check, Lock, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { StayFields, stayValues } from './StayFields';
import { STAY_AMENITIES } from './StayAmenities';
import { useLanguage } from '../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../lib/mediaUrl';
import { PhotoManager, uploadPhotos } from './AdminPhotos';
import { cleanPricingRule } from '../lib/stayPrice';
import { cash, tr, trn } from '../lib/adminText';
import { editPath } from '../lib/api';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const API = API_BASE.endsWith('/') ? API_BASE.slice(0, -1) : API_BASE;

const FIELD = 'w-full px-3 py-2 bg-[#f6faf9] border border-[#d9e3e2] rounded-xl text-sm text-[#10211f] focus:outline-none focus:border-[#c2412a]';
const LABEL = 'text-xs font-semibold text-[#10211f]';
const BTN = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer disabled:opacity-50';
const BTN_MAIN = 'dx-btn';
const BTN_SOFT = `${BTN} bg-white text-[#10211f] border-[#d9e3e2] hover:border-[#c2412a]`;
const BTN_DANGER = `${BTN} bg-white text-rose-700 border-rose-200 hover:bg-rose-50`;

export const UNIT_KINDS = [['ROOM', 'Chambre'], ['APARTMENT', 'Appartement'], ['SUITE', 'Suite'], ['STUDIO', 'Studio']];

async function call(token, path, method = 'GET', body) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(tr(j.error) || tr('Échec. Réessayez.'));
  return j.data;
}

/** Price, guests, times, rules and equipment of a stay that is already on the site. With `owner`, no prices and no rooms. */
export function StayEditor({ listing, token, onSaved, owner = false }) {
  const [price, setPrice] = useState(listing.price || '');
  const [maxGuests, setMaxGuests] = useState(listing.maxGuests || '');
  const [stay, setStay] = useState(() => stayValues(listing));
  const pinned = listing.latitude != null && listing.longitude != null;
  const [mapsLink, setMapsLink] = useState('');
  const [happyNight, setHappyNight] = useState(Boolean(listing.happyNight));
  const [compare, setCompare] = useState(() => (Array.isArray(listing.priceCompare) ? listing.priceCompare : []).map(r => ({ ...r })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const hasRooms = listing.unitCount > 0;

  const save = async () => {
    setBusy(true);
    setError('');
    setDone(false);
    try {
      await call(token, `${editPath(listing.id, owner)}/stay`, 'PATCH', { ...(!hasRooms && { maxGuests, ...(!owner && { price }) }), ...stay, ...(!owner && { priceCompare: compare, happyNight }), ...(mapsLink.trim() && { mapsLink }) });
      setMapsLink('');
      setDone(true);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 mb-3 flex flex-col gap-3">
      {hasRooms ? !owner && (
        <p className="text-xs text-[#4a5f5c]">{tr('Résidence avec plusieurs logements : le prix et le nombre de personnes se règlent sur chaque logement ci-dessous.')}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {!owner && <label className={LABEL}>{tr('Prix par nuit (MAD)')}
            <input type="number" min="0" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value)} className={`${FIELD} mt-1`} />
          </label>}
          <label className={LABEL}>{tr('Personnes au maximum')}
            <input type="number" min="1" max="50" inputMode="numeric" value={maxGuests} onChange={e => setMaxGuests(e.target.value)} className={`${FIELD} mt-1`} />
          </label>
        </div>
      )}
      <StayFields value={stay} onChange={setStay} fieldClass={FIELD} />

      <label className={LABEL}>{tr('Emplacement exact (lien Google Maps)')}
        <input type="url" dir="ltr" value={mapsLink} onChange={e => setMapsLink(e.target.value)} placeholder="https://maps.app.goo.gl/…" className={`${FIELD} mt-1`} />
        <span className="block mt-1 text-[11px] font-normal text-[#566b68]">
          {pinned ? tr('Position enregistrée : {0}, {1}. Collez un nouveau lien pour la changer.', listing.latitude, listing.longitude) : tr('Aucune position : la carte montre seulement la ville. Dans Google Maps, touchez le bâtiment, « Partager », puis collez le lien ici.')}
        </span>
      </label>

      {!owner && <label className="flex items-start gap-3 p-3 rounded-xl bg-[#f6faf9] border border-[#e3ebea] text-sm cursor-pointer">
        <input type="checkbox" checked={happyNight} onChange={e => setHappyNight(e.target.checked)} className="mt-0.5 w-5 h-5 accent-[#0d3d45]" />
        <span><strong className="block font-semibold">{tr('Proposer « Happy Night »')}</strong><span className="text-xs text-[#4a5f5c]">{tr('Un formulaire sur la page : événement, date, budget et téléphone. Vous appelez ensuite le client.')}</span></span>
      </label>}

      {!owner && <fieldset className="p-3 rounded-xl bg-[#f6faf9] border border-[#e3ebea] flex flex-col gap-2">
        <legend className="px-1 text-xs font-semibold text-[#4a5f5c]">{tr('Comparaison des prix (affichée sur la page)')}</legend>
        <p className="text-[11px] text-[#566b68]">{tr('Prix par nuit du même logement sur un autre site, frais compris, avec la date où vous l’avez vu. Un prix vu il y a plus de 30 jours n’est plus affiché. Logement : un nom (401) ou plusieurs séparés par des virgules (101, 102, 103) ; vide = toute la résidence. Le nom du site s’affiche flouté sur la page.')}</p>
        {compare.map((r, i) => {
          const setRow = (key) => (e) => setCompare(list => list.map((x, j) => (j === i ? { ...x, [key]: e.target.value } : x)));
          return (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_7rem_9rem_auto] gap-2 items-end">
              <label className={LABEL}>{tr('Site')}<input value={r.site} onChange={setRow('site')} maxLength={40} placeholder={tr('Nom du site')} className={`${FIELD} mt-1`} /></label>
              <label className={LABEL}>{tr('Logement')}<input value={r.room || ''} onChange={setRow('room')} maxLength={80} placeholder="401" className={`${FIELD} mt-1`} /></label>
              <label className={LABEL}>{tr('Prix (MAD)')}<input type="number" min="1" inputMode="numeric" value={r.price} onChange={setRow('price')} className={`${FIELD} mt-1`} /></label>
              <label className={LABEL}>{tr('Vu le')}<input type="date" value={r.checkedOn} onChange={setRow('checkedOn')} className={`${FIELD} mt-1`} /></label>
              <button type="button" className={BTN_DANGER} onClick={() => setCompare(list => list.filter((_, j) => j !== i))}><Trash2 className="w-3.5 h-3.5" />{tr('Retirer')}</button>
            </div>
          );
        })}
        <div><button type="button" className={BTN_SOFT} onClick={() => setCompare(list => [...list, { site: '', room: '', price: '', checkedOn: new Date().toISOString().slice(0, 10) }])}><Plus className="w-3.5 h-3.5" />{tr('Ajouter un prix')}</button></div>
      </fieldset>}

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div><button type="button" className={BTN_MAIN} disabled={busy} onClick={save}><Check className="w-3.5 h-3.5" />{busy ? tr('Enregistrement…') : tr('Enregistrer')}</button></div>
      {done && !busy && <p role="status" className="text-sm font-medium text-[#1f7a4d]">{tr('Enregistré. Le site est à jour.')}</p>}
      {!owner && <UnitsEditor listing={listing} token={token} onChanged={onSaved} />}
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
function UnitForm({ value, photos, onSave, onCancel, busy, owner, error }) {
  const { t } = useLanguage();
  const [own, setOwn] = useState(() => value.images.map((url) => ({ id: url, url })));
  const others = photos.filter((url) => !own.some((p) => p.url === url));
  const [form, setForm] = useState(value);
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));
  const toggle = (key, item) => setForm(f => ({ ...f, [key]: f[key].includes(item) ? f[key].filter(x => x !== item) : [...f[key], item] }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(form, own); }} className="flex flex-col gap-3 p-3 rounded-xl border border-[#d9e3e2] bg-white">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <label className={LABEL}>{tr('Nom')}
          <input required maxLength={80} value={form.name} onChange={set('name')} placeholder={tr('Chambre 101')} className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>{tr('Type')}
          <select value={form.kind} onChange={set('kind')} className={`${FIELD} mt-1 cursor-pointer`}>
            {UNIT_KINDS.map(([k, l]) => <option key={k} value={k}>{tr(l)}</option>)}
          </select>
        </label>
        {!owner && <label className={LABEL}>{tr('Prix par nuit (MAD)')}
          <input type="number" min="0" inputMode="numeric" value={form.basePrice} onChange={set('basePrice')} placeholder={tr('0 = sur demande')} className={`${FIELD} mt-1`} />
        </label>}
        <label className={LABEL}>{tr('Personnes au maximum')}
          <input type="number" min="1" max="50" required inputMode="numeric" value={form.maxGuests} onChange={set('maxGuests')} className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>{tr('Chambres à coucher')}
          <input type="number" min="0" max="50" inputMode="numeric" value={form.bedrooms} onChange={set('bedrooms')} className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>{tr('Salles de bain')}
          <input type="number" min="0" max="50" inputMode="numeric" value={form.bathrooms} onChange={set('bathrooms')} className={`${FIELD} mt-1`} />
        </label>
      </div>
      {owner ? (
        <p className="flex items-start gap-1.5 text-xs text-[#4a5f5c]"><Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />{form.basePrice > 0
          ? tr('Prix : {0} la nuit, fixé par l’équipe Atlassi.', cash(form.basePrice))
          : tr('L’équipe Atlassi fixera le prix. En attendant, ce logement s’affiche « prix sur demande ».')}</p>
      ) : <fieldset className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-2.5 rounded-xl bg-[#f6faf9] border border-[#e3ebea]">
        <legend className="px-1 text-xs font-semibold text-[#4a5f5c]">{tr('Séjour long (facultatif)')}</legend>
        <label className={LABEL}>{tr('À partir de (nuits)')}
          <input type="number" min="2" max="365" inputMode="numeric" value={form.longStayNights} onChange={set('longStayNights')} placeholder="7" className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>{tr('Prix par nuit alors (MAD)')}
          <input type="number" min="1" inputMode="numeric" value={form.longStayPrice} onChange={set('longStayPrice')} placeholder="350" className={`${FIELD} mt-1`} />
        </label>
        <label className={LABEL}>{tr('Sur appel à partir de (nuits)')}
          <input type="number" min="2" max="365" inputMode="numeric" value={form.callFromNights} onChange={set('callFromNights')} placeholder="30" className={`${FIELD} mt-1`} />
        </label>
        <p className="col-span-full text-[11px] text-[#566b68]">{tr('Exemple : 7 nuits et plus à 350 MAD la nuit ; à partir de 30 nuits, le client appelle pour négocier (pas de réservation en ligne). Laissez vide pour ne rien changer.')}</p>
      </fieldset>}
      <div>
        <span className={`${LABEL} block mb-1`}>{tr('Équipements du logement')}</span>
        <div className="flex flex-wrap gap-1.5">
          {STAY_AMENITIES.map(([key, Icon]) => {
            const on = form.amenities.includes(key);
            return (
              <button key={key} type="button" aria-pressed={on} onClick={() => toggle('amenities', key)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer ${on ? 'bg-[#10211f] border-[#10211f] text-white' : 'bg-white border-[#d9e3e2] text-[#2b4744]'}`}>
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />{t(`stay.amenity.${key}`)}
              </button>
            );
          })}
        </div>
      </div>
      <fieldset>
        <legend className={`${LABEL} mb-1`}>{tr('Photos de ce logement ({0}) — la première est la photo principale', own.length)}</legend>
        <PhotoManager photos={own} setPhotos={setOwn} />
        <p className="text-[11px] text-[#566b68] mt-2">{tr('Une photo retirée d’ici retourne dans les photos de la résidence.')}</p>
        {others.length > 0 && (
          <details className="mt-2">
            <summary className="text-xs font-semibold text-[#10211f] cursor-pointer">{tr('Choisir parmi les photos déjà sur le site ({0})', others.length)}</summary>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 mt-2">
              {others.map((url, i) => (
                <button key={url} type="button" aria-label={tr('Ajouter la photo {0} à ce logement', i + 1)} onClick={() => setOwn((list) => [...list, { id: url, url }])}
                  className="relative aspect-square rounded-lg overflow-hidden border-2 border-transparent hover:border-[#c2412a] cursor-pointer">
                  {isImageMedia(url) ? <img src={resolveMediaUrl(url)} alt="" className="w-full h-full object-cover" loading="lazy" /> : <span className="text-[10px]">{tr('vidéo')}</span>}
                </button>
              ))}
            </div>
          </details>
        )}
      </fieldset>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className={BTN_MAIN} disabled={busy}><Check className="w-3.5 h-3.5" />{busy ? tr('Enregistrement…') : tr('Enregistrer le logement')}</button>
        <button type="button" className={BTN_SOFT} onClick={onCancel}><X className="w-3.5 h-3.5" />{tr('Annuler')}</button>
      </div>
    </form>
  );
}

/** The rooms of a residence. A stay without rooms is booked as a whole, as before. `onlyUnit` shows one room. */
export function UnitsEditor({ listing, token, onChanged, owner = false, onlyUnit = null }) {
  const path = `${editPath(listing.id, owner)}/units`;
  const [units, setUnits] = useState([]);
  const [editing, setEditing] = useState(null); // a room id, or 'new'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setUnits(await call(token, path)); } catch (err) { setError(err.message); }
  }, [path, token]);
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
      ? call(token, path, 'POST', body)
      : call(token, `${path}/${editing}`, 'PATCH', body);
  });
  const setStatus = (u, status) => run(() => call(token, `${path}/${u.id}`, 'PATCH', { status }));
  const remove = (u) => {
    if (!window.confirm(tr('Supprimer « {0} » ? Ses photos restent sur la résidence.', u.name))) return;
    run(() => call(token, `${path}/${u.id}`, 'DELETE'));
  };
  const kindLabel = (k) => tr(UNIT_KINDS.find(([key]) => key === k)?.[1]) || k;

  return (
    <div className={`flex flex-col gap-2 ${owner ? '' : 'pt-3 border-t border-[#d9e3e2]'}`}>
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm text-[#10211f]">{tr('Logements ({0})', units.length)}</strong>
        {editing !== 'new' && (
          <button type="button" className={BTN_SOFT} onClick={() => setEditing('new')}><Plus className="w-3.5 h-3.5" />{tr('Ajouter un logement')}</button>
        )}
      </div>
      {units.length === 0 && editing !== 'new' && (
        <p className="text-xs text-[#566b68]">{tr('Aucun logement ajouté : le bien se réserve en entier. Pour une résidence, ajoutez ses chambres ou appartements (chacun a son prix, sa capacité et son calendrier).')}</p>
      )}
      {editing === 'new' && <UnitForm value={blankUnit(units.length)} photos={photos} busy={busy} error={error} owner={owner} onSave={save} onCancel={() => { setEditing(null); setError(''); }} />}
      {units.filter((u) => !onlyUnit || u.id === onlyUnit).map((u) => (editing === u.id ? (
        <UnitForm key={u.id} value={formOf(u)} photos={photos} busy={busy} error={error} owner={owner} onSave={save} onCancel={() => { setEditing(null); setError(''); }} />
      ) : (
        <div key={u.id} className={`flex flex-wrap items-center gap-3 p-2.5 rounded-xl border border-[#d9e3e2] ${u.status === 'PAUSED' ? 'bg-[#edf3f2] opacity-75' : 'bg-white'}`}>
          {u.images?.[0] && isImageMedia(u.images[0].url)
            ? <img src={resolveMediaUrl(u.images[0].url)} alt="" className="w-12 h-12 rounded-lg object-cover" />
            : <span className="w-12 h-12 rounded-lg bg-[#edf3f2]" />}
          <div className="flex-1 min-w-40 text-sm">
            <strong className="text-[#10211f]">{u.name}</strong>
            <span className="text-xs text-[#4a5f5c]"> · {kindLabel(u.kind)}{u.status === 'PAUSED' && <> · {tr('en pause')}</>}</span>
            <div className="text-xs text-[#4a5f5c]">
              {u.basePrice > 0 ? tr('{0} / nuit', cash(u.basePrice)) : tr('Prix sur demande')}{u.pricingRule?.longStayNights ? tr(' ({0} dès {1} nuits)', cash(u.pricingRule.longStayPrice), u.pricingRule.longStayNights) : ''}{u.pricingRule?.callFromNights ? tr(' · sur appel dès {0} nuits', u.pricingRule.callFromNights) : ''} · {tr('{0} pers.', u.maxGuests)} · {trn('photo', u.images?.length || 0)} · {trn('réservation', u.bookingCount)}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={BTN_SOFT} disabled={busy} onClick={() => setEditing(u.id)}>{tr('Modifier')}</button>
            {u.status === 'ACTIVE'
              ? <button type="button" className={BTN_SOFT} disabled={busy} onClick={() => setStatus(u, 'PAUSED')}><Pause className="w-3.5 h-3.5" />{tr('Pause')}</button>
              : <button type="button" className={BTN_SOFT} disabled={busy} onClick={() => setStatus(u, 'ACTIVE')}><Play className="w-3.5 h-3.5" />{tr('Réactiver')}</button>}
            {u.bookingCount === 0 && (!owner || units.length > 1) && <button type="button" className={BTN_DANGER} disabled={busy} onClick={() => remove(u)}><Trash2 className="w-3.5 h-3.5" />{tr('Supprimer')}</button>}
          </div>
        </div>
      )))}
      {error && !editing && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  );
}
