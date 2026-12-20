import { useLanguage } from '../lib/i18n';
import { STAY_AMENITIES } from './StayAmenities';

export const EMPTY_STAY = { checkInTime: '15:00', checkOutTime: '12:00', houseRules: '', stayAmenities: [] };

/** Turns a listing into the values these fields edit */
export const stayValues = (l) => ({
  checkInTime: l?.checkInTime || '',
  checkOutTime: l?.checkOutTime || '',
  houseRules: l?.houseRules || '',
  stayAmenities: (l?.amenities || []).filter((a) => STAY_AMENITIES.some(([k]) => k === a)),
});

/** The stay-only part of a listing form: times, rules and equipment */
export function StayFields({ value, onChange, fieldClass }) {
  const { t } = useLanguage();
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  const toggle = (key) => onChange({
    ...value,
    stayAmenities: value.stayAmenities.includes(key) ? value.stayAmenities.filter((k) => k !== key) : [...value.stayAmenities, key],
  });
  const label = 'block text-xs font-semibold text-stone-700 mb-1';

  return (
    <fieldset className="flex flex-col gap-3 p-3.5 rounded-2xl border border-[#d9e3e2] bg-[#f8fbfb]">
      <legend className="px-1.5 text-xs font-bold text-[#0d3d45]">{t('stay.form.title')}</legend>
      <div className="grid grid-cols-2 gap-2.5">
        <label className={label}>{t('stay.form.checkInTime')}
          <input type="time" value={value.checkInTime} onChange={set('checkInTime')} className={`${fieldClass} mt-1`} />
        </label>
        <label className={label}>{t('stay.form.checkOutTime')}
          <input type="time" value={value.checkOutTime} onChange={set('checkOutTime')} className={`${fieldClass} mt-1`} />
        </label>
      </div>
      <label className={label}>{t('stay.form.houseRules')}
        <textarea rows={2} maxLength={2000} value={value.houseRules} onChange={set('houseRules')} placeholder={t('stay.form.houseRulesHint')} className={`${fieldClass} mt-1`} />
      </label>
      <div>
        <span className={label}>{t('stay.form.amenities')}</span>
        <div className="flex flex-wrap gap-1.5">
          {STAY_AMENITIES.map(([key, Icon]) => {
            const on = value.stayAmenities.includes(key);
            return (
              <button key={key} type="button" aria-pressed={on} onClick={() => toggle(key)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer ${on ? 'bg-[#0d3d45] border-[#0d3d45] text-white' : 'bg-white border-[#d9e3e2] text-stone-700'}`}>
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />{t(`stay.amenity.${key}`)}
              </button>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}

export default StayFields;
