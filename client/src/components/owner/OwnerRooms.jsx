import { useCallback, useEffect, useState } from 'react';
import { BedDouble, ExternalLink, Lock } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../../lib/mediaUrl';
import { ownerApi } from '../../lib/api';
import { StayEditor, UnitsEditor } from '../AdminStay';
import { ListingEditor } from '../AdminListingEdit';
import { CARD, LoadError } from './shared';

/** A place booked as a whole */
function RoomCard({ name, cover, maxGuests, price, status }) {
  const { t, formatPrice } = useLanguage();
  return (
    <article className={`${CARD} overflow-hidden flex flex-col`}>
      {cover && isImageMedia(cover)
        ? <img src={resolveMediaUrl(cover)} alt="" className="w-full aspect-[4/3] object-cover" loading="lazy" />
        : <div className="w-full aspect-[4/3] bg-[#eef5f4] grid place-items-center"><BedDouble className="w-8 h-8 text-[#10211f]/40" aria-hidden="true" /></div>}
      <div className="p-4 flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <strong className="text-sm text-[#10211f]">{name}</strong>
          <span className={`shrink-0 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${status === 'PAUSED' ? 'bg-stone-100 text-stone-600 border-stone-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
            {status === 'PAUSED' ? t('owner.paused') : t('owner.active')}
          </span>
        </div>
        <span className="text-xs text-stone-600">{maxGuests ? t('owner.guestsMax', maxGuests) : ''}</span>
        <span className="mt-1 text-base font-bold text-[#10211f] tabular-nums">{formatPrice(price, 'STAY')}</span>
        <span className="inline-flex items-center gap-1 text-[11px] text-stone-500"><Lock className="w-3 h-3" aria-hidden="true" />{t('owner.priceFixed')}</span>
      </div>
    </article>
  );
}

/** One place of the owner: its rooms, its photos and words, its rules. The prices stay with the team. */
function PlaceEditor({ place, unitId, onChanged }) {
  const { t, localizeListing } = useLanguage();
  const [part, setPart] = useState('rooms');
  const [listing, setListing] = useState(null);
  const [failed, setFailed] = useState(false);
  const token = localStorage.getItem('atlassi-token');
  const title = localizeListing(place).title;

  const load = useCallback(async () => {
    try { setListing((await ownerApi.place(place.id)).data); setFailed(false); } catch { setFailed(true); }
  }, [place.id]);
  useEffect(() => { load(); }, [load]);
  const saved = () => { load(); onChanged(); };

  return (
    <section>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-bold text-[#10211f]">{title}</h2>
        {place.status === 'PUBLISHED' && (
          <a href={`/sejour/${place.id}`} target="_blank" rel="noreferrer" className="shrink-0 inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold text-[#c2412a]">
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />{t('owner.seePage')}
          </a>
        )}
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {['rooms', 'photos', 'rules'].map((key) => (
          <button key={key} type="button" aria-pressed={part === key} onClick={() => setPart(key)}
            className={`min-h-10 px-4 rounded-full border text-sm font-semibold cursor-pointer ${part === key ? 'bg-[#0d3d45] border-[#0d3d45] text-white' : 'bg-white border-[#d9e3e2] text-[#2b4744]'}`}>
            {t(`owner.edit.${key}`)}
          </button>
        ))}
      </div>
      {failed && !listing && <LoadError onRetry={load} />}
      {/* Hidden, not removed: what was typed in one part survives a look at another */}
      {listing && (
        <>
          <div hidden={part !== 'rooms'}>
            {place.units.length
              ? <UnitsEditor owner listing={listing} token={token} onlyUnit={unitId} onChanged={saved} />
              : <div className="max-w-sm"><RoomCard name={title} cover={place.cover} maxGuests={place.maxGuests} price={place.price} status={place.status === 'PUBLISHED' ? 'ACTIVE' : 'PAUSED'} /></div>}
          </div>
          <div hidden={part !== 'photos'}><ListingEditor owner listing={listing} token={token} onSaved={saved} /></div>
          <div hidden={part !== 'rules'}><StayEditor owner listing={listing} token={token} onSaved={saved} /></div>
        </>
      )}
    </section>
  );
}

/** Where the owner edits their places */
export function OwnerRooms({ places, scope, onChanged }) {
  return (
    <div className="flex flex-col gap-8">
      {places.filter((p) => !scope.listingId || p.id === scope.listingId)
        .map((p) => <PlaceEditor key={p.id} place={p} unitId={scope.unitId} onChanged={onChanged} />)}
    </div>
  );
}
