import React, { useEffect, useState } from 'react';
import {
  AutomationRule,
  ModelProfile,
  OutputLanguage,
  PersonalAIProfile,
  PromptQualityTier,
  TaskActivityType,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import { Clock, Play, Plus, Save, UserCog } from 'lucide-react';

interface PersonalizationAndAutomationProps {
  locale: UILocale;
  models: ModelProfile[];
}

export const PersonalizationAndAutomation: React.FC<PersonalizationAndAutomationProps> = ({
  locale,
  models,
}) => {
  const isFa = locale === 'fa';
  const [profile, setProfile] = useState<PersonalAIProfile | null>(null);
  const [automations, setAutomations] = useState<AutomationRule[]>([]);

  // New Automation form
  const [autoName, setAutoName] = useState('');
  const [autoPrompt, setAutoPrompt] = useState(
    'Generate a structured prompt for {{topic}} targeting {{audience}}.'
  );
  const [autoModel, setAutoModel] = useState('openai-chatgpt');
  const [autoInterval, setAutoInterval] = useState(0);
  const [autoDefaults, setAutoDefaults] = useState('topic=AI Launch, audience=CTOs');

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [pRes, aRes] = await Promise.all([
        apiClient.getPersonalProfile(),
        apiClient.getAutomations(),
      ]);
      setProfile(pRes.profile);
      setAutomations(aRes.automations);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load profile & automations');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiClient.updatePersonalProfile({
        enabled: profile.enabled,
        specialty: profile.specialty,
        defaultLanguage: profile.defaultLanguage,
        favoriteModelIds: profile.favoriteModelIds,
        writingStyle: profile.writingStyle,
        detailLevel: profile.detailLevel,
        defaultOutputFormat: profile.defaultOutputFormat,
        personalInstructions: profile.personalInstructions,
        personalConstraints: profile.personalConstraints,
      });
      setProfile(res.profile);
      setStatusMsg(
        isFa
          ? 'پروفایل شخصی AI ذخیره شد و هنگام تولید پرامپت اعمال می‌شود.'
          : 'Personal AI profile saved and active for generation.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save profile failed');
    }
  };

  const handleCreateAutomation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const defaultsObj: Record<string, string> = {};
    for (const pair of autoDefaults.split(',')) {
      const [k, v] = pair.split('=').map((s) => s.trim());
      if (k && v) defaultsObj[k] = v;
    }
    try {
      await apiClient.createAutomation({
        name: autoName,
        templatePrompt: autoPrompt,
        targetModelId: autoModel,
        activityType: 'business_marketing' as TaskActivityType,
        defaultInputs: defaultsObj,
        scheduleIntervalMinutes: autoInterval,
      });
      setAutoName('');
      await loadData();
      setStatusMsg(isFa ? 'قانون اتوماسیون جدید ثبت شد.' : 'Automation rule created.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Create automation failed');
    }
  };

  const handleRunAutomation = async (id: string) => {
    setErrorMsg(null);
    try {
      const res = await apiClient.runAutomation(id);
      setAutomations((prev) => prev.map((a) => (a.id === id ? res.automation : a)));
      setStatusMsg(isFa ? 'اجرای خودکار با موفقیت انجام شد.' : 'Automation executed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Run automation failed');
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Personal AI Profile */}
        {profile && (
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <UserCog className="w-4 h-4 text-blue-500" />
                <span>{isFa ? 'پروفایل شخصی هوش مصنوعی' : 'Personal AI Profile'}</span>
              </h2>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.enabled}
                  onChange={(e) => setProfile({ ...profile, enabled: e.target.checked })}
                />
                <span>{isFa ? 'فعال هنگام تولید' : 'Active in Generation'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'تخصص اصلی شما' : 'Your Specialty'}
                </label>
                <input
                  type="text"
                  value={profile.specialty}
                  onChange={(e) => setProfile({ ...profile, specialty: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'سبک نگارش ترجیحی' : 'Preferred Style'}
                </label>
                <input
                  type="text"
                  value={profile.writingStyle}
                  onChange={(e) => setProfile({ ...profile, writingStyle: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'زبان پیش‌فرض' : 'Default Language'}
                </label>
                <select
                  value={profile.defaultLanguage}
                  onChange={(e) =>
                    setProfile({ ...profile, defaultLanguage: e.target.value as OutputLanguage })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                >
                  <option value="fa">Persian (fa)</option>
                  <option value="en">English (en)</option>
                  <option value="bilingual">Bilingual</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'فرمت خروجی ترجیحی' : 'Output Format'}
                </label>
                <select
                  value={profile.defaultOutputFormat}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      defaultOutputFormat: e.target.value as PersonalAIProfile['defaultOutputFormat'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                >
                  <option value="markdown">Markdown</option>
                  <option value="xml">XML</option>
                  <option value="json">JSON</option>
                  <option value="plain">Plain Text</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'سطح جزئیات' : 'Detail Tier'}
                </label>
                <select
                  value={profile.detailLevel}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      detailLevel: e.target.value as PromptQualityTier,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                >
                  <option value="quick">Quick</option>
                  <option value="professional">Professional</option>
                  <option value="expert">Expert</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'دستورالعمل‌های دائمی شخصی' : 'Personal Instructions'}
              </label>
              <textarea
                rows={2}
                value={profile.personalInstructions}
                onChange={(e) => setProfile({ ...profile, personalInstructions: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'محدودیت‌های دائمی شخصی' : 'Personal Constraints'}
              </label>
              <textarea
                rows={2}
                value={profile.personalConstraints}
                onChange={(e) => setProfile({ ...profile, personalConstraints: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isFa ? 'ذخیره پروفایل شخصی' : 'Save Personal Profile'}</span>
            </button>
          </form>
        )}

        {/* Automations & Scheduler */}
        <div className="lg:col-span-6 space-y-4">
          <form
            onSubmit={handleCreateAutomation}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-500" />
              <span>{isFa ? 'اتوماسیون تولید پرامپت و زمان‌بندی' : 'Prompt Automations & Scheduler'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={autoName}
                onChange={(e) => setAutoName(e.target.value)}
                placeholder={isFa ? 'نام قانون اتوماسیون' : 'Automation rule name'}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
              <select
                value={autoModel}
                onChange={(e) => setAutoModel(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={2}
              required
              value={autoPrompt}
              onChange={(e) => setAutoPrompt(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs font-mono"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={autoDefaults}
                onChange={(e) => setAutoDefaults(e.target.value)}
                placeholder="key=val, key2=val2"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
              <select
                value={autoInterval}
                onChange={(e) => setAutoInterval(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              >
                <option value={0}>{isFa ? 'اجرای دستی' : 'Manual Only'}</option>
                <option value={5}>{isFa ? 'هر ۵ دقیقه' : 'Every 5 minutes'}</option>
                <option value={60}>{isFa ? 'هر ۱ ساعت' : 'Hourly'}</option>
                <option value={1440}>{isFa ? 'روزانه' : 'Daily'}</option>
              </select>
            </div>

            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'ایجاد اتوماسیون' : 'Create Automation'}</span>
            </button>
          </form>

          <div className="space-y-3">
            {automations.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{a.name}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {a.scheduleIntervalMinutes > 0
                        ? isFa
                          ? `زمان‌بندی: هر ${a.scheduleIntervalMinutes} دقیقه`
                          : `Every ${a.scheduleIntervalMinutes}m`
                        : isFa
                        ? 'فقط اجرای دستی'
                        : 'Manual trigger'}
                      {a.lastRunAt ? ` · Last: ${new Date(a.lastRunAt).toLocaleTimeString()}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRunAutomation(a.id)}
                    className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isFa ? 'اجرای فوری' : 'Run Now'}</span>
                  </button>
                </div>

                {a.history.length > 0 && (
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-[11px] space-y-1 max-h-32 overflow-y-auto">
                    {a.history.slice(0, 3).map((h) => (
                      <div key={h.id}>
                        <span className={h.status === 'success' ? 'text-emerald-500' : 'text-rose-500'}>
                          [{h.status}]
                        </span>{' '}
                        {new Date(h.timestamp).toLocaleTimeString()} —{' '}
                        {h.error || h.outputPreview.slice(0, 140)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
