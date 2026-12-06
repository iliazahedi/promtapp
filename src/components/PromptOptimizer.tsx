import React, { useMemo, useState } from 'react';
import { ACTIVITY_LABELS, getUI, OPTIMIZATION_GOAL_LABELS } from '../core/i18n';
import { findModelProfile } from '../core/modelsRegistry';
import { computeLineDiff } from '../core/promptAnalyzer';
import {
  ModelProfile,
  OptimizationGoal,
  OptimizationResult,
  TaskActivityType,
  UILocale,
} from '../core/types';
import { apiClient, ApiError } from '../services/apiClient';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Check,
  Copy,
  Loader2,
  Wand2,
} from 'lucide-react';

interface PromptOptimizerProps {
  locale: UILocale;
  models: ModelProfile[];
  onPromptSaved: () => void;
}

export const PromptOptimizer: React.FC<PromptOptimizerProps> = ({
  locale,
  models,
  onPromptSaved,
}) => {
  const ui = getUI(locale);
  const isFa = locale === 'fa';

  const [originalPrompt, setOriginalPrompt] = useState('');
  const [goal, setGoal] = useState<OptimizationGoal>('precision');
  const [targetModelId, setTargetModelId] = useState('anthropic-claude');
  const [activityType, setActivityType] = useState<TaskActivityType>('software_dev');
  const [result, setResult] = useState<OptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canFallback, setCanFallback] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const diffLines = useMemo(() => {
    if (!result) return [];
    return computeLineDiff(result.originalPrompt, result.optimizedPrompt);
  }, [result]);

  const handleOptimize = async (forceFallback = false) => {
    if (!originalPrompt.trim()) {
      setErrorMsg(isFa ? 'لطفاً پرامپت اولیه را وارد کنید.' : 'Please paste a prompt to optimize.');
      return;
    }
    setErrorMsg(null);
    setCanFallback(false);
    setIsOptimizing(true);
    setSavedNotice(false);
    try {
      const res = await apiClient.optimizePrompt({
        originalPrompt: originalPrompt.trim(),
        goal,
        targetModelId,
        activityType,
        locale: isFa ? 'fa' : 'en',
        useTemplateFallback: forceFallback,
      });
      setResult(res);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrorMsg(err instanceof Error ? err.message : 'Optimization failed');
      setCanFallback(Boolean(apiErr && (apiErr.status === 503 || apiErr.status === 429 || apiErr.status === 403)));
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.optimizedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveOptimized = async () => {
    if (!result) return;
    const model = findModelProfile(targetModelId, models);
    await apiClient.savePrompt({
      title: `${isFa ? 'پرامپت بهینه‌شده' : 'Optimized'}: ${originalPrompt.trim().slice(0, 45)}`,
      rawRequest: originalPrompt.trim(),
      content: result.optimizedPrompt,
      targetModelId,
      activityType,
      category: 'Other',
      qualityTier: 'professional',
      outputLanguage: isFa ? 'fa' : 'en',
      tags: ['optimized', goal, model.vendor.toLowerCase()],
      changeNote: `Optimized via ${goal}`,
    });
    setSavedNotice(true);
    onPromptSaved();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 sm:p-6 space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {isFa ? 'سیستم بهینه‌سازی و رفع ابهام پرامپت' : 'Prompt Optimizer & Diagnostic Engine'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isFa
              ? 'پرامپت خام یا ضعیف خود را وارد کنید تا تناقض‌ها، ابهام‌ها و بخش‌های ناقص شناسایی و بازسازی شوند.'
              : 'Paste an existing prompt to diagnose ambiguities, resolve contradictions, and restructure it for your target model.'}
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="optimizer_source_prompt"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            {isFa ? 'پرامپت اولیه یا ضعیف' : 'Original Prompt'}
          </label>
          <textarea
            id="optimizer_source_prompt"
            rows={5}
            value={originalPrompt}
            onChange={(e) => setOriginalPrompt(e.target.value)}
            placeholder={
              isFa
                ? 'پرامپت فعلی خود را اینجا قرار دهید (مثلاً: یک مقاله خوب درباره هوش مصنوعی بنویس و کوتاه هم باشه و خیلی مفصل هم باشه)...'
                : 'Paste your draft prompt here...'
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-4 py-3 text-xs sm:text-sm font-mono leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="opt_goal" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {isFa ? 'نوع بهینه‌سازی' : 'Optimization Goal'}
            </label>
            <select
              id="opt_goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value as OptimizationGoal)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(OPTIMIZATION_GOAL_LABELS) as OptimizationGoal[]).map((g) => (
                <option key={g} value={g}>
                  {isFa ? OPTIMIZATION_GOAL_LABELS[g].fa : OPTIMIZATION_GOAL_LABELS[g].en}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="opt_model" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {ui.hero.targetModel}
            </label>
            <select
              id="opt_model"
              value={targetModelId}
              onChange={(e) => setTargetModelId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="opt_activity" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {ui.hero.activityType}
            </label>
            <select
              id="opt_activity"
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as TaskActivityType)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(ACTIVITY_LABELS) as TaskActivityType[]).map((k) => (
                <option key={k} value={k}>
                  {isFa ? ACTIVITY_LABELS[k].fa : ACTIVITY_LABELS[k].en}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={isOptimizing}
            onClick={() => handleOptimize(false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {isOptimizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            <span>{isFa ? 'تحلیل و بهینه‌سازی پرامپت' : 'Analyze & Optimize Prompt'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            {canFallback && (
              <button
                type="button"
                onClick={() => handleOptimize(true)}
                className="px-3 py-1.5 rounded-md bg-rose-700 text-white font-medium hover:bg-rose-800"
              >
                {isFa ? 'بهینه‌سازی با قالب محدود' : 'Optimize in Template Mode'}
              </button>
            )}
          </div>
        )}
      </section>

      {result && (
        <div className="space-y-5">
          {/* Score Delta & Diagnostics */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isFa ? 'گزارش عیب‌یابی و مقایسه کیفیت' : 'Diagnostic & Quality Comparison'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {result.mode === 'template-limited'
                    ? isFa
                      ? 'حالت محدود قالب'
                      : 'Limited Template Mode'
                    : `Engine: ${result.engineModelUsed}`}
                </p>
              </div>
              <div className="flex items-center gap-3 font-mono tabular-nums text-sm">
                <span className="text-slate-500 dark:text-slate-400">
                  {result.beforeQuality.overallScore}/100
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {result.afterQuality.overallScore}/100
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {isFa ? 'ابهام‌های شناسایی‌شده' : 'Ambiguities Detected'}
                </div>
                <ul className="text-slate-600 dark:text-slate-400 space-y-1">
                  {result.diagnostic.ambiguities.length > 0 ? (
                    result.diagnostic.ambiguities.map((a, i) => <li key={i}>· {a}</li>)
                  ) : (
                    <li>· {isFa ? 'مورد بحرانی یافت نشد' : 'None flagged'}</li>
                  )}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {isFa ? 'دستورالعمل‌های متناقض' : 'Contradictions Found'}
                </div>
                <ul className="text-slate-600 dark:text-slate-400 space-y-1">
                  {result.diagnostic.contradictions.length > 0 ? (
                    result.diagnostic.contradictions.map((c, i) => <li key={i}>· {c}</li>)
                  ) : (
                    <li>· {isFa ? 'تناقضی یافت نشد' : 'None found'}</li>
                  )}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {isFa ? 'بخش‌های ناقص افزوده‌شده' : 'Missing Parts Added'}
                </div>
                <ul className="text-slate-600 dark:text-slate-400 space-y-1">
                  {result.diagnostic.missingParts.length > 0 ? (
                    result.diagnostic.missingParts.map((m, i) => <li key={i}>· {m}</li>)
                  ) : (
                    <li>· {isFa ? 'ساختار پایه تکمیل شد' : 'Structure reinforced'}</li>
                  )}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {isFa ? 'اطلاعات غیرضروری / زوائد' : 'Redundant / Unnecessary Info'}
                </div>
                <ul className="text-slate-600 dark:text-slate-400 space-y-1">
                  {result.diagnostic.unnecessaryInfo.length > 0 ? (
                    result.diagnostic.unnecessaryInfo.map((u, i) => <li key={i}>· {u}</li>)
                  ) : (
                    <li>· {isFa ? 'مورد زائدی یافت نشد' : 'Minimal bloat'}</li>
                  )}
                </ul>
              </div>
            </div>
          </section>

          {/* Optimized Prompt + Line Diff */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isFa ? 'نسخه بهبودیافته نهایی' : 'Optimized Prompt'}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? ui.common.copied : ui.common.copy}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveOptimized}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{savedNotice ? ui.common.saved : ui.common.save}</span>
                  </button>
                </div>
              </div>
              <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0B0E14] p-4 rounded-lg border border-slate-200/80 dark:border-slate-800 max-h-[460px] overflow-y-auto">
                {result.optimizedPrompt}
              </pre>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isFa ? 'تفاوت خط‌به‌خط (Diff)' : 'Before / After Line Diff'}
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isFa ? 'قرمز: حذف‌شده · سبز: افزوده‌شده' : 'Red: Removed · Green: Added'}
                </span>
              </div>
              <div className="font-mono text-xs bg-slate-50 dark:bg-[#0B0E14] p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 max-h-[460px] overflow-y-auto space-y-0.5" dir="ltr">
                {diffLines.map((line, i) => (
                  <div
                    key={i}
                    className={`px-2 py-0.5 rounded whitespace-pre-wrap ${
                      line.type === 'added'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : line.type === 'removed'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 line-through'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span className="inline-block w-4 select-none opacity-60">
                      {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                    </span>
                    {line.text || ' '}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
