import React, { useMemo, useState } from 'react';
import { MODEL_CATEGORY_META } from '../core/modelsRegistry';
import { ModelCategory, ModelProfile, UILocale, UserRole } from '../core/types';
import { apiClient } from '../services/apiClient';
import { Cpu, Plus, Trash2, X } from 'lucide-react';

interface ModelRegistryProps {
  locale: UILocale;
  models: ModelProfile[];
  actorRole: UserRole;
  onRefresh: () => void;
}

export const ModelRegistry: React.FC<ModelRegistryProps> = ({
  locale,
  models,
  actorRole,
  onRefresh,
}) => {
  const isFa = locale === 'fa';
  const [selectedCategory, setSelectedCategory] = useState<ModelCategory | 'all'>('all');
  const [selectedModelId, setSelectedModelId] = useState<string>(models[0]?.id || '');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [name, setName] = useState('');
  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState<ModelCategory>('text_reasoning');
  const [recommendedFormat, setRecommendedFormat] = useState('');
  const [useCases, setUseCases] = useState('');
  const [directives, setDirectives] = useState('');
  const [limitations, setLimitations] = useState('');
  const [paramsList, setParamsList] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredModels = useMemo(() => {
    if (selectedCategory === 'all') return models;
    return models.filter((m) => m.category === selectedCategory);
  }, [models, selectedCategory]);

  const activeModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || filteredModels[0] || null,
    [models, selectedModelId, filteredModels]
  );

  const handleCreateCustomModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      const created = await apiClient.saveCustomModel({
        name: name.trim(),
        vendor: vendor.trim(),
        category,
        recommendedFormat: recommendedFormat.trim(),
        primaryUseCases: useCases
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        promptingDirectives: directives
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        knownLimitations: limitations
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        dedicatedParameters: paramsList
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        verifiedCapabilities: ['User-Defined Profile'],
        version: 'Custom Profile',
      });
      setShowCreateForm(false);
      setName('');
      setVendor('');
      setRecommendedFormat('');
      setUseCases('');
      setDirectives('');
      setLimitations('');
      setParamsList('');
      setSelectedModelId(created.model.id);
      onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create model profile');
    }
  };

  const handleDeleteCustom = async (id: string) => {
    try {
      await apiClient.deleteCustomModel(id);
      onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {isFa ? 'مرجع مدل‌ها و پروفایل‌های مهندسی پرامپت' : 'AI Model Profiles Registry'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isFa
                ? 'دسته‌بندی A تا E شامل قابلیت‌های تأییدشده، محدودیت‌ها و قالب پیشنهادی هر مدل مقصد'
                : 'Verified capabilities, known limitations, and formatting rules across Categories A–E'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap"
          >
            {showCreateForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {showCreateForm
                ? isFa
                  ? 'بستن فرم'
                  : 'Close Form'
                : isFa
                ? 'تعریف مدل اختصاصی'
                : 'Add Custom Model'}
            </span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {isFa ? 'همه دسته‌ها' : 'All Categories'} ({models.length})
          </button>
          {(Object.keys(MODEL_CATEGORY_META) as ModelCategory[]).map((cat) => {
            const meta = MODEL_CATEGORY_META[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {meta.code}. {isFa ? meta.labelFa : meta.labelEn}
              </button>
            );
          })}
        </div>
      </section>

      {showCreateForm && (
        <form
          onSubmit={handleCreateCustomModel}
          className="rounded-xl border border-blue-500/40 bg-white dark:bg-[#131822] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'ایجاد Model Profile اختصاصی' : 'Create Custom Model Profile'}
          </h2>
          {formError && <p className="text-xs text-rose-500">{formError}</p>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cm_name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'نام مدل' : 'Model Name'} *
              </label>
              <input
                id="cm_name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Internal FinTech LLM v2"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cm_vendor" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'سازنده / ارائه‌دهنده' : 'Vendor / Provider'} *
              </label>
              <input
                id="cm_vendor"
                required
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g., Self-Hosted vLLM"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cm_cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'دسته‌بندی' : 'Category'}
              </label>
              <select
                id="cm_cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ModelCategory)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {(Object.keys(MODEL_CATEGORY_META) as ModelCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {isFa ? MODEL_CATEGORY_META[cat].labelFa : MODEL_CATEGORY_META[cat].labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cm_format" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'قالب پیشنهادی پرامپت' : 'Recommended Prompt Format'} *
              </label>
              <input
                id="cm_format"
                required
                value={recommendedFormat}
                onChange={(e) => setRecommendedFormat(e.target.value)}
                placeholder="e.g., Strict JSON Schema + System Role"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cm_params" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'پارامترهای اختصاصی (با کاما)' : 'Dedicated Parameters (comma-separated)'}
              </label>
              <input
                id="cm_params"
                value={paramsList}
                onChange={(e) => setParamsList(e.target.value)}
                placeholder="max_tokens, json_schema"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cm_usecases" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'کاربردهای اصلی (هر خط یک مورد)' : 'Primary Use Cases (one per line)'} *
              </label>
              <textarea
                id="cm_usecases"
                required
                rows={3}
                value={useCases}
                onChange={(e) => setUseCases(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cm_directives" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'دستورالعمل‌های تولید پرامپت (هر خط یک مورد)' : 'Prompting Directives (one per line)'} *
              </label>
              <textarea
                id="cm_directives"
                required
                rows={3}
                value={directives}
                onChange={(e) => setDirectives(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cm_limits" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'محدودیت‌های شناخته‌شده (هر خط یک مورد)' : 'Known Limitations (one per line)'}
              </label>
              <textarea
                id="cm_limits"
                rows={3}
                value={limitations}
                onChange={(e) => setLimitations(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              {isFa ? 'ذخیره پروفایل مدل' : 'Save Model Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Registry Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
          {filteredModels.map((m) => {
            const active = activeModel?.id === m.id;
            const meta = MODEL_CATEGORY_META[m.category];
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedModelId(m.id)}
                className={`w-full text-start p-4 transition-colors ${
                  active
                    ? 'bg-blue-50/70 dark:bg-blue-950/25'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {m.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {meta.code} {m.isCustom ? '· Custom' : ''}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {m.vendor} · {isFa ? meta.labelFa : meta.labelEn}
                </div>
              </button>
            );
          })}
        </div>

        {activeModel && (
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                    {activeModel.name}
                  </h2>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeModel.vendor} · {activeModel.version} ·{' '}
                  {isFa ? 'به‌روزرسانی:' : 'Updated:'} {activeModel.lastUpdated}
                </div>
              </div>
              {activeModel.isCustom && actorRole === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleDeleteCustom(activeModel.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-300 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isFa ? 'حذف مدل' : 'Remove'}</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isFa ? 'قالب پیشنهادی پرامپت' : 'Recommended Prompt Format'}
              </div>
              <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0B0E14] p-3.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
                {activeModel.recommendedFormat}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div className="space-y-2">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {isFa ? 'کاربردهای اصلی' : 'Primary Use Cases'}
                </div>
                <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                  {activeModel.primaryUseCases.map((u, i) => (
                    <li key={i}>· {u}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {isFa ? 'قابلیت‌های تأییدشده' : 'Verified Capabilities'}
                </div>
                <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                  {activeModel.verifiedCapabilities.map((c, i) => (
                    <li key={i}>· {c}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {isFa ? 'دستورالعمل‌های اختصاصی مهندسی پرامپت' : 'Prompting Directives'}
                </div>
                <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                  {activeModel.promptingDirectives.map((d, i) => (
                    <li key={i}>· {d}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {isFa ? 'محدودیت‌های شناخته‌شده' : 'Known Limitations'}
                </div>
                <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                  {activeModel.knownLimitations.length > 0 ? (
                    activeModel.knownLimitations.map((l, i) => <li key={i}>· {l}</li>)
                  ) : (
                    <li>· {isFa ? 'مورد ثبت‌شده‌ای وجود ندارد' : 'None documented'}</li>
                  )}
                </ul>
              </div>
            </div>

            {activeModel.dedicatedParameters.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isFa ? 'پارامترهای اختصاصی: ' : 'Dedicated Parameters: '}
                </span>
                <span className="font-mono text-slate-600 dark:text-slate-400">
                  {activeModel.dedicatedParameters.join(' · ')}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
