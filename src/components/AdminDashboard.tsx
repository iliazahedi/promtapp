import React, { useEffect, useState } from 'react';
import { ACTIVITY_LABELS } from '../core/i18n';
import {
  EngineSettings,
  FeatureFlags,
  ModelProfile,
  PromptTemplate,
  ProviderPricingConfig,
  SystemLogEntry,
  SystemUser,
  TaskActivityType,
  UILocale,
  UsageStats,
  UserRole,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import {
  Activity,
  AlertTriangle,
  Coins,
  Plus,
  Save,
  ShieldAlert,
  Sliders,
  Trash2,
} from 'lucide-react';

interface AdminDashboardProps {
  locale: UILocale;
  actorRole: UserRole;
  geminiConfigured: boolean;
  models: ModelProfile[];
  onRefreshParent: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  locale,
  actorRole,
  geminiConfigured,
  models,
  onRefreshParent,
}) => {
  const isFa = locale === 'fa';
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [logs, setLogs] = useState<SystemLogEntry[]>([]);
  const [settings, setSettings] = useState<EngineSettings | null>(null);
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags | null>(null);
  const [pricing, setPricing] = useState<ProviderPricingConfig[]>([]);
  const [pricingDrafts, setPricingDrafts] = useState<
    Record<string, { input: string; output: string }>
  >({});
  const [stats, setStats] = useState({
    totalPrompts: 0,
    archivedPrompts: 0,
    totalModels: 0,
    customModels: 0,
  });

  const [newCategory, setNewCategory] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplBody, setTplBody] = useState('');
  const [tplCategory, setTplCategory] = useState('Software Development');
  const [tplActivity, setTplActivity] = useState<TaskActivityType>('software_dev');
  const [tplModel, setTplModel] = useState('anthropic-claude');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOverview = async () => {
    try {
      const [data, analyticsData, devData] = await Promise.all([
        apiClient.getAdminOverview(),
        apiClient.getAnalytics(),
        apiClient.getDeveloperOverview(),
      ]);
      setUsers(data.users);
      setCategories(data.categories);
      setTemplates(data.templates);
      setLogs(data.logs);
      setSettings(data.settings);
      setUsage(data.usage);
      setStats(data.stats);
      setPricing(analyticsData.pricing);
      const drafts: Record<string, { input: string; output: string }> = {};
      for (const p of analyticsData.pricing) {
        drafts[p.modelId] = {
          input: p.inputPer1MTokensUsd === null ? '' : String(p.inputPer1MTokensUsd),
          output: p.outputPer1MTokensUsd === null ? '' : String(p.outputPer1MTokensUsd),
        };
      }
      setPricingDrafts(drafts);
      setFeatureFlags(devData.featureFlags);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load overview');
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.updateSettings(settings);
      setSettings(res.settings);
      setStatusMessage(isFa ? 'تنظیمات موتور ذخیره شد.' : 'Engine settings saved.');
      onRefreshParent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update settings');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    setErrorMessage(null);
    try {
      const res = await apiClient.addCategory(newCategory.trim());
      setCategories(res.categories);
      setNewCategory('');
      onRefreshParent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to add category');
    }
  };

  const handleDeleteCategory = async (cat: string) => {
    setErrorMessage(null);
    try {
      const res = await apiClient.deleteCategory(cat);
      setCategories(res.categories);
      onRefreshParent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to remove category');
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      await apiClient.createTemplate({
        title: tplTitle,
        description: tplDesc,
        category: tplCategory,
        activityType: tplActivity,
        recommendedModelId: tplModel,
        templateBody: tplBody,
      });
      setTplTitle('');
      setTplDesc('');
      setTplBody('');
      loadOverview();
      onRefreshParent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create template');
    }
  };

  const handleUpdateUserRole = async (id: string, role: UserRole) => {
    setErrorMessage(null);
    try {
      await apiClient.updateUser(id, { role });
      loadOverview();
      onRefreshParent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update role');
    }
  };

  const handleToggleFeatureFlag = async (key: keyof FeatureFlags) => {
    if (!featureFlags) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.updateFeatureFlags({ [key]: !featureFlags[key] });
      setFeatureFlags(res.featureFlags);
      setStatusMessage(isFa ? 'فلگ قابلیت به‌روزرسانی شد.' : 'Feature flag updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update feature flags');
    }
  };

  const handleSavePricingRow = async (modelId: string) => {
    const draft = pricingDrafts[modelId];
    if (!draft) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const inputVal = draft.input.trim() === '' ? null : Number(draft.input);
    const outputVal = draft.output.trim() === '' ? null : Number(draft.output);
    if (
      (inputVal !== null && (Number.isNaN(inputVal) || inputVal < 0)) ||
      (outputVal !== null && (Number.isNaN(outputVal) || outputVal < 0))
    ) {
      setErrorMessage(isFa ? 'تعرفه باید عدد غیرمنفی یا خالی باشد.' : 'Rates must be non-negative numbers or blank.');
      return;
    }
    try {
      const res = await apiClient.updatePricing({
        modelId,
        inputPer1MTokensUsd: inputVal,
        outputPer1MTokensUsd: outputVal,
      });
      setPricing(res.pricing);
      setStatusMessage(isFa ? 'تعرفه مدل ذخیره شد.' : 'Model pricing rate updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update pricing');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {isFa ? 'پنل مدیریت، تنظیمات موتور و کنترل مصرف' : 'Admin Console & Engine Settings'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isFa
                ? 'مدیریت تنظیمات موتور هوش مصنوعی، محدودیت‌ها، کاربران، دسته‌بندی‌ها و گزارش‌های سیستم'
                : 'Manage server AI engine configuration, quotas, RBAC users, categories, templates, and audit logs'}
            </p>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
            {isFa ? 'نقش فعال:' : 'Active Role:'}{' '}
            <span className="font-mono text-blue-600 dark:text-blue-400">{actorRole}</span>
          </div>
        </div>

        {actorRole !== 'admin' && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              {isFa
                ? 'شما با نقش غیرادمین وارد شده‌اید. سرور تغییرات مدیریتی را مسدود می‌کند (403 Forbidden).'
                : 'You are viewing with a non-admin role. Server-side RBAC blocks admin mutations (403 Forbidden).'}
            </span>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {statusMessage && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-700 dark:text-emerald-200">
            {statusMessage}
          </div>
        )}

        {/* Usage & Platform Stats */}
        {usage && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            {[
              [isFa ? 'پرامپت‌های فعال' : 'Active Prompts', stats.totalPrompts],
              [isFa ? 'کل تولیدها' : 'Generations', usage.totalGenerations],
              [isFa ? 'بهینه‌سازی‌ها' : 'Optimizations', usage.totalOptimizations],
              [isFa ? 'میانگین امتیاز کیفیت' : 'Avg Quality Score', `${usage.averageQualityScore}/100`],
            ].map(([label, val], idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-slate-800 space-y-1"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  {val}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Engine Settings (Read-only Provider Status, NO API key input UI) */}
      {settings && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'تنظیمات موتور تولید و تحلیل هوش مصنوعی' : 'AI Prompt Engine Configuration'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isFa
                  ? 'وضعیت اتصال سرور:'
                  : 'Server Provider Status:'}{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {geminiConfigured
                    ? isFa
                      ? 'متصل (پیکربندی سمت سرور فعال)'
                      : 'Connected (Server-side secret active)'
                    : isFa
                    ? 'پیکربندی نشده (استفاده از حالت قالب محدود)'
                    : 'Not Configured (Limited Template Fallback)'}
                </span>
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isFa ? 'ذخیره تنظیمات' : 'Save Settings'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cfg_engine_model" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'مدل موتور تولید پرامپت' : 'Engine Model'}
              </label>
              <select
                id="cfg_engine_model"
                value={settings.defaultEngineModel}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultEngineModel: e.target.value as EngineSettings['defaultEngineModel'],
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Fast Balanced)</option>
                <option value="gemini-4-neon">gemini-4-neon (Complex Reasoning)</option>
                <option value="gemini-4-carbon">gemini-4-carbon (Deep Architecture)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Ultra Lightweight)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cfg_thinking" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'سطح استدلال موتور' : 'Reasoning / Thinking Level'}
              </label>
              <select
                id="cfg_thinking"
                value={settings.thinkingLevel}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    thinkingLevel: e.target.value as EngineSettings['thinkingLevel'],
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>

            <div>
              <label htmlFor="cfg_length" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'محدودیت حجم خروجی' : 'Output Verbosity Preset'}
              </label>
              <select
                id="cfg_length"
                value={settings.maxOutputLengthPreset}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxOutputLengthPreset: e.target.value as EngineSettings['maxOutputLengthPreset'],
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="concise">Concise</option>
                <option value="balanced">Balanced</option>
                <option value="comprehensive">Comprehensive</option>
              </select>
            </div>

            <div>
              <label htmlFor="cfg_daily_limit" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'سقف مصرف روزانه' : 'Daily Request Limit'}
              </label>
              <input
                id="cfg_daily_limit"
                type="number"
                min={10}
                max={10000}
                value={settings.dailyRequestLimit}
                onChange={(e) =>
                  setSettings({ ...settings, dailyRequestLimit: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cfg_rate_limit" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'محدودیت درخواست در دقیقه' : 'Rate Limit (req/min)'}
              </label>
              <input
                id="cfg_rate_limit"
                type="number"
                min={5}
                max={300}
                value={settings.rateLimitPerMinute}
                onChange={(e) =>
                  setSettings({ ...settings, rateLimitPerMinute: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cfg_retention" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isFa ? 'سیاست نگهداری داده (روز)' : 'Data Retention Policy (days)'}
              </label>
              <input
                id="cfg_retention"
                type="number"
                min={7}
                max={3650}
                value={settings.retentionDays}
                onChange={(e) =>
                  setSettings({ ...settings, retentionDays: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cfg_global_inst" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {isFa ? 'دستورالعمل سراسری سیستم (Custom Instructions)' : 'Global Custom Instructions'}
            </label>
            <textarea
              id="cfg_global_inst"
              rows={2}
              value={settings.customGlobalInstructions}
              onChange={(e) =>
                setSettings({ ...settings, customGlobalInstructions: e.target.value })
              }
              placeholder={
                isFa
                  ? 'مثلاً: همیشه استانداردهای امنیتی OWASP را در پرامپت‌های نرم‌افزاری لحاظ کن.'
                  : 'e.g., Always enforce OWASP validation standards in software prompts.'
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.allowTemplateFallback}
              onChange={(e) =>
                setSettings({ ...settings, allowTemplateFallback: e.target.checked })
              }
              className="rounded border-slate-300 text-blue-600"
            />
            <span>
              {isFa
                ? 'اجازه استفاده از حالت محدود قالب در نبود اتصال موتور هوش مصنوعی'
                : 'Allow transparent Template Mode fallback when AI engine is unavailable'}
            </span>
          </label>
        </form>
      )}

      {/* Users & Categories Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'مدیریت کاربران و سطح دسترسی (RBAC)' : 'Users & Access Control'}
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {u.name}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">{u.email}</div>
                </div>
                <select
                  aria-label={`Role for ${u.name}`}
                  value={u.role}
                  onChange={(e) => handleUpdateUserRole(u.id, e.target.value as UserRole)}
                  className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="admin">admin</option>
                  <option value="architect">architect</option>
                  <option value="member">member</option>
                </select>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'مدیریت دسته‌بندی‌ها' : 'Categories Management'}
          </h2>
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder={isFa ? 'نام دسته‌بندی جدید...' : 'New category name...'}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'افزودن' : 'Add'}</span>
            </button>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
            {categories.map((cat) => (
              <div key={cat} className="py-2 flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300">{cat}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat)}
                  aria-label={`Delete category ${cat}`}
                  className="text-slate-400 hover:text-rose-500 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Template Manager + System Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'افزودن قالب آماده جدید' : 'Manage Reusable Templates'}
          </h2>
          <form onSubmit={handleCreateTemplate} className="space-y-3 text-xs">
            <input
              type="text"
              required
              value={tplTitle}
              onChange={(e) => setTplTitle(e.target.value)}
              placeholder={isFa ? 'عنوان قالب' : 'Template Title'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              placeholder={isFa ? 'توضیح کوتاه' : 'Short description'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-slate-900 dark:text-slate-100"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="Template category"
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Template activity"
                value={tplActivity}
                onChange={(e) => setTplActivity(e.target.value as TaskActivityType)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5"
              >
                {(Object.keys(ACTIVITY_LABELS) as TaskActivityType[]).map((a) => (
                  <option key={a} value={a}>
                    {isFa ? ACTIVITY_LABELS[a].fa : ACTIVITY_LABELS[a].en}
                  </option>
                ))}
              </select>
              <select
                aria-label="Template recommended model"
                value={tplModel}
                onChange={(e) => setTplModel(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={tplBody}
              onChange={(e) => setTplBody(e.target.value)}
              placeholder={isFa ? 'متن قالب (با {{variable}})...' : 'Template body (supports {{variable}})...'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2.5 font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
            >
              {isFa ? 'ایجاد قالب' : 'Create Template'}
            </button>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto text-xs">
            {templates.map((t) => (
              <div key={t.id} className="py-2 flex items-center justify-between">
                <span className="text-slate-700 dark:text-slate-300 truncate">{t.title}</span>
                {!t.isBuiltIn && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.deleteTemplate(t.id);
                      loadOverview();
                    }}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'گزارش فعالیت‌ها و خطاهای سیستم' : 'System Activity & Error Logs'}
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto text-xs">
            {logs.map((l) => (
              <div key={l.id} className="py-2 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono font-semibold ${
                      l.level === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : l.level === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {l.level.toUpperCase()} · {l.action}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {new Date(l.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{l.message}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 2.0 Feature Flags, Provider Pricing & System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {featureFlags && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'کنترل ماژول‌ها (Feature Flags)' : 'Platform Feature Flags'}
              </h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {(
                [
                  ['enableTestingLab', isFa ? 'آزمایشگاه تست پرامپت' : 'Prompt Testing Lab'],
                  ['enableWorkflowStudio', isFa ? 'استودیو گردش کار DAG' : 'Workflow Studio (DAG)'],
                  ['enableDeveloperApi', isFa ? 'API توسعه‌دهندگان (/api/v1)' : 'Developer Public API'],
                  ['enableWebhooks', isFa ? 'ارسال وب‌هوک‌ها (HMAC)' : 'Outbound Webhooks'],
                  ['enablePublicSharing', isFa ? 'اشتراک‌گذاری لینک عمومی' : 'Public Share Links'],
                  ['enableScheduledAutomation', isFa ? 'زمان‌بند خودکار اتوماسیون' : 'Scheduled Automations'],
                ] as Array<[keyof FeatureFlags, string]>
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="text-slate-700 dark:text-slate-300 font-medium">{label}</span>
                  <input
                    type="checkbox"
                    checked={featureFlags[key]}
                    onChange={() => handleToggleFeatureFlag(key)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                </label>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isFa ? 'سلامت سیستم و محدودیت‌ها' : 'System Health & Runtime Diagnostics'}
            </h2>
          </div>
          {usage && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">
                  {isFa ? 'درخواست‌های امروز' : 'Requests Today'}
                </div>
                <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  {usage.requestsToday} / {settings?.dailyRequestLimit || '-'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">
                  {isFa ? 'تراکم دقیقه اخیر' : 'Last Minute Rate'}
                </div>
                <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  {usage.requestsLastMinute} / {settings?.rateLimitPerMinute || '-'}
                </div>
              </div>
              <div className="col-span-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">
                  {isFa ? 'آخرین وضعیت موتور هوشمند' : 'Last Engine Status'}
                </div>
                <div className="font-mono text-xs text-slate-800 dark:text-slate-200 mt-1">
                  {usage.lastEngineError ? usage.lastEngineError : isFa ? 'سالم (بدون خطا)' : 'Healthy (No active upstream errors)'}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Configurable Provider Token Pricing (Leave blank for unknown) */}
      {pricing.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'پیکربندی تعرفه توکن مدل‌ها (USD / 1M Tokens)' : 'Provider Token Pricing Config (USD / 1M Tokens)'}
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              {isFa
                ? 'در صورت خالی بودن، هزینه در گزارش‌ها «نامشخص (unknown)» نمایش داده می‌شود.'
                : 'Leave blank to keep cost reporting strictly as "unknown" (no assumed rates).'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 text-start">{isFa ? 'مدل موتور' : 'Engine Model'}</th>
                  <th className="py-2 text-start">{isFa ? 'ورودی ($ / 1M)' : 'Input ($ / 1M)'}</th>
                  <th className="py-2 text-start">{isFa ? 'خروجی ($ / 1M)' : 'Output ($ / 1M)'}</th>
                  <th className="py-2 text-end">{isFa ? 'عملیات' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pricing.map((p) => {
                  const draft = pricingDrafts[p.modelId] || { input: '', output: '' };
                  return (
                    <tr key={p.modelId}>
                      <td className="py-2.5 font-mono font-medium text-slate-800 dark:text-slate-200">
                        {p.displayName}
                      </td>
                      <td className="py-2.5 pe-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="unknown"
                          aria-label={`${p.modelId} input rate`}
                          value={draft.input}
                          onChange={(e) =>
                            setPricingDrafts((prev) => ({
                              ...prev,
                              [p.modelId]: { ...draft, input: e.target.value },
                            }))
                          }
                          className="w-32 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="py-2.5 pe-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="unknown"
                          aria-label={`${p.modelId} output rate`}
                          value={draft.output}
                          onChange={(e) =>
                            setPricingDrafts((prev) => ({
                              ...prev,
                              [p.modelId]: { ...draft, output: e.target.value },
                            }))
                          }
                          className="w-32 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() => handleSavePricingRow(p.modelId)}
                          className="px-3 py-1 rounded bg-blue-600 text-white font-medium hover:bg-blue-700"
                        >
                          {isFa ? 'ذخیره تعرفه' : 'Save Rate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
