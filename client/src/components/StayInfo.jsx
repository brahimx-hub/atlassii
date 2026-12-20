import { Check, Clock, ScrollText } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { amenityIcon } from './StayAmenities';

const H3 = 'text-xs font-bold text-stone-400 tracking-wider mb-3';

/** Equipment and house rules of a stay */
export function StayInfo({ property }) {
  const { t, translateAmenity } = useLanguage();
  const amenities = property.amenities || [];

  return (
    <>
      {amenities.length > 0 && (
        <div>
          <h3 className={H3}>{t('stay.amenitiesTitle')}</h3>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {amenities.map((key) => {
              const Icon = amenityIcon(key) || Check;
              const label = t(`stay.amenity.${key}`);
              return (
                <li key={key} className="flex items-center gap-2 text-sm text-stone-700">
                  <Icon className="w-5 h-5 text-[#0d3d45] shrink-0" aria-hidden="true" />
                  <span>{label === `stay.amenity.${key}` ? translateAmenity(key) : label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(property.checkInTime || property.checkOutTime || property.houseRules) && (
        <div>
          <h3 className={H3}>{t('stay.rulesTitle')}</h3>
          <div className="flex flex-col gap-2 text-sm text-stone-700">
            {property.checkInTime && <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#0d3d45]" aria-hidden="true" />{t('stay.checkInFrom', property.checkInTime)}</p>}
            {property.checkOutTime && <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-[#0d3d45]" aria-hidden="true" />{t('stay.checkOutBefore', property.checkOutTime)}</p>}
            {property.houseRules && <p className="flex items-start gap-2 whitespace-pre-line"><ScrollText className="w-4 h-4 mt-0.5 text-[#0d3d45] shrink-0" aria-hidden="true" />{property.houseRules}</p>}
          </div>
        </div>
      )}

    </>
  );
}

export default StayInfo;
