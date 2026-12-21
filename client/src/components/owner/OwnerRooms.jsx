import { BedDouble, Lock } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { resolveMediaUrl, isImageMedia } from '../../lib/mediaUrl';
import { CARD } from './shared';

function RoomCard({ name, kind, cover, maxGuests, price, rule, status, sub }) {
  const { t, formatPrice } = useLanguage();
  return (
    <article className={`${CARD} overflow-hidden flex flex-col`}>
      {cover && isImageMedia(cover)
        ? <img src={resolveMediaUrl(cover)} alt="" className="w-full aspect-[4/3] object-cover" loading="lazy" />
        : <div className="w-full aspect-[4/3] bg-[#f4f7f6] grid place-items-center"><BedDouble className="w-8 h-8 text-[#0d3d45]/40" aria-hidden="true" /></div>}
      <div className="p-4 flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <strong className="text-sm text-[#0d3d45]">{name}</strong>
          <span className={`shrink-0 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${status === 'PAUSED' ? 'bg-stone-100 text-stone-600 border-stone-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
            {status === 'PAUSED' ? t('owner.paused') : t('owner.active')}
          </span>
        </div>
        {sub && <span className="text-xs text-stone-500">{sub}</span>}
        <span className="text-xs text-stone-600">{[kind && t(`stay.unitKind.${kind}`), maxGuests && t('owner.guestsMax', maxGuests)].filter(Boolean).join(' · ')}</span>
        <span className="mt-1 text-base font-bold text-[#0d3d45] tabular-nums">{formatPrice(price, 'STAY')}</span>
        {rule?.longStayNights && <span className="text-xs text-stone-600">{t('stay.longStay', formatPrice(rule.longStayPrice), rule.longStayNights)}</span>}
        {rule?.callFromNights && <span className="text-xs text-stone-600">{t('stay.callFrom', rule.callFromNights)}</span>}
        <span className="inline-flex items-center gap-1 text-[11px] text-stone-500"><Lock className="w-3 h-3" aria-hidden="true" />{t('owner.priceFixed')}</span>
      </div>
    </article>
  );
}

/** The owner's rooms with their price, which only the team can change */
export function OwnerRooms({ places, scope }) {
  const { localizeListing } = useLanguage();
  const shown = places.filter((p) => !scope.listingId || p.id === scope.listingId);
  return (
    <div className="flex flex-col gap-6">
      {shown.map((p) => {
        const title = localizeListing(p).title;
        const units = p.units.filter((u) => !scope.unitId || u.id === scope.unitId);
        return (
          <section key={p.id}>
            <h2 className="text-sm font-bold text-[#0d3d45] mb-3">{title}</h2>
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {p.units.length
                ? units.map((u) => <RoomCard key={u.id} name={u.name} kind={u.kind} cover={u.cover} maxGuests={u.maxGuests} price={u.basePrice} rule={u.pricingRule} status={u.status} />)
                : <RoomCard name={title} cover={p.cover} maxGuests={p.maxGuests} price={p.price} status={p.status === 'PUBLISHED' ? 'ACTIVE' : 'PAUSED'} />}
            </div>
          </section>
        );
      })}
    </div>
  );
}
