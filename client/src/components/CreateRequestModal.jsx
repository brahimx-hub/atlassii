import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, ArrowUpRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { requestsApi } from '../lib/api';
import { useLanguage } from '../lib/i18n';

export function CreateRequestModal({ onClose, currentUser, onRequestCreated, onShowToast, onOpenAuth }) {
  const { t, translateCity, translateType, isRtl } = useLanguage();

  const [formData, setFormData] = useState({
    purpose: 'BUY',
    type: 'VILLA',
    city: 'Laayoune',
    neighborhood: '',
    maxBudget: '',
    minBedrooms: '3',
    description: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const moroccanCities = ['Laayoune'];
  const moroccanTypes = ['Villa', 'Riad', 'Apartment', 'House', 'Studio', 'Land'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    if (!formData.description.trim()) {
      setError(isRtl ? 'يرجى تقديم وصف موجز عما تبحث عنه.' : 'Veuillez fournir une courte description de ce que vous recherchez.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const payload = {
        purpose: formData.purpose === 'BUY' ? 'SALE' : 'RENT',
        type: formData.type,
        city: formData.city,
        neighborhood: formData.neighborhood || null,
        maxBudget: formData.maxBudget ? Number(formData.maxBudget) : null,
        minBedrooms: formData.minBedrooms ? Number(formData.minBedrooms) : null,
        description: formData.description.trim()
      };

      const result = await requestsApi.create(payload);
      setSuccess(true);
      onShowToast({ type: 'success', message: t('toasts.requestPosted') });
      if (onRequestCreated) onRequestCreated(result.data);
    } catch (err) {
      setError(err.message || (isRtl ? 'فشل إرسال الطلب.' : 'Échec de la soumission de la demande.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-[#f4f7f6] rounded-3xl shadow-2xl border border-[#d9e3e2] p-6 sm:p-8 overflow-hidden my-auto"
        role="dialog"
      >
        <button
          onClick={onClose}
          className={`absolute top-5 ${isRtl ? 'left-5' : 'right-5'} p-2 rounded-full text-stone-500 hover:text-stone-800 hover:bg-stone-200 transition-colors cursor-pointer`}
          aria-label={t('modal.close')}
        >
          <X className="w-5 h-5" />
        </button>

        {success ? (
          <div className="py-8 text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-serif font-bold text-[#0d3d45] mb-2">
              {t('createRequest.successTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 max-w-sm mb-6 leading-relaxed">
              {t('createRequest.successDesc', translateCity(formData.city))}
            </p>
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-full bg-[#0d3d45] text-white text-xs font-semibold hover:bg-stone-800 transition-all cursor-pointer"
            >
              {t('createRequest.doneBtn')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-xs">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-[#c2412a] block mb-1">
                {t('createRequest.kicker')}
              </span>
              <h2 className="text-2xl font-serif font-bold text-[#0d3d45]">
                {t('createRequest.title')}
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                {t('createRequest.subtitle')}
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Purpose & Type */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">{t('createRequest.lookingToLabel')}</label>
                <div className="flex gap-1 bg-[#ddebeb] p-1 rounded-xl">
                  {['BUY', 'RENT'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setFormData({ ...formData, purpose: p })}
                      className={`flex-1 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                        formData.purpose === p ? 'bg-white text-[#0d3d45] shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {p === 'BUY' ? t('createRequest.buy') : t('createRequest.rent')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">{t('createRequest.typeLabel')}</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2 font-medium text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#c2412a] cursor-pointer"
                >
                  {moroccanTypes.map((typeName) => (
                    <option key={typeName} value={typeName.toUpperCase()}>{translateType(typeName)}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* City & Neighborhood */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">{t('createRequest.cityLabel')}</label>
                <select
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2 font-medium text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#c2412a] cursor-pointer"
                >
                  {moroccanCities.map((cityName) => (
                    <option key={cityName} value={cityName}>{translateCity(cityName)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">{t('createRequest.neighborhoodLabel')}</label>
                <input
                  type="text"
                  value={formData.neighborhood}
                  onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                  placeholder={t('createRequest.neighborhoodPlaceholder')}
                  className="w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2 text-xs text-[#0d3d45] focus:outline-none focus:ring-1 focus:ring-[#c2412a]"
                />
              </div>
            </div>

            {/* Budget & Bedrooms */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  {t('createRequest.maxBudgetLabel')}
                </label>
                <input
                  type="number"
                  value={formData.maxBudget}
                  onChange={(e) => setFormData({ ...formData, maxBudget: e.target.value })}
                  placeholder={t('createRequest.maxBudgetPlaceholder')}
                  className="w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2 font-mono text-xs text-[#0d3d45] focus:outline-none focus:ring-1 focus:ring-[#c2412a]"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  {t('createRequest.minBedroomsLabel')}
                </label>
                <input
                  type="number"
                  value={formData.minBedrooms}
                  onChange={(e) => setFormData({ ...formData, minBedrooms: e.target.value })}
                  className="w-full bg-white border border-[#d9e3e2] rounded-xl px-3 py-2 text-xs text-[#0d3d45] focus:outline-none focus:ring-1 focus:ring-[#c2412a]"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                {t('createRequest.criteriaLabel')}
              </label>
              <textarea
                required
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder={t('createRequest.criteriaPlaceholder')}
                className="w-full bg-white border border-[#d9e3e2] rounded-xl p-3 text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-[#c2412a] resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full py-3.5 rounded-xl bg-[#0d3d45] hover:bg-[#2a3832] text-white text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 active:scale-[0.99] cursor-pointer"
            >
              <span>{loading ? t('createRequest.submittingBtn') : t('createRequest.submitBtn')}</span>
              <ArrowUpRight className={`w-4 h-4 text-saffron ${isRtl ? 'rotate-[-90deg]' : ''}`} />
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}

export default CreateRequestModal;
