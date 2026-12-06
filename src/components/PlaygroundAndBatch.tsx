import React, { useMemo, useState } from 'react';
import { ACTIVITY_LABELS, getUI } from '../core/i18n';
import { extractPromptVariables, interpolateVariables } from '../core/promptAnalyzer';
import {
  ModelProfile,
  PromptGenerationResult,
  PromptTemplate,
  TaskActivityType,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import {
  AlertCircle,
  Check,
  Copy,
  Keyboard,
  Layers,
  Loader2,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';

interface PlaygroundAndBatchProps {
  locale: UILocale;
  initialPrompt: string;
  models: ModelProfile[];
  templates: PromptTemplate[];
  geminiConfigured: boolean;
  activeEngineModel: string;
}

interface BatchItemRow {
  rawRequest: string;
  targetModelId: string;
  activityType: TaskActivityType;
}

export const PlaygroundAndBatch: React.FC<PlaygroundAndBatchProps> = ({
  locale,
  initialPrompt,
  models,
  templates,
  geminiConfigured,
  activeEngineModel,
}) => {
  const ui = getUI(locale);
  const isFa = locale === 'fa';

  const [subTab, setSubTab] = useState<'playground' | 'batch' | 'templates'>('playground');

  // Playground & Variables State
  const [promptInput, setPromptInput] = useState(
    initialPrompt ||
      templates[0]?.templateBody ||
      'Analyze {{project_goal}} for {{target_users}} and list 3 actionable milestones.'
  );
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [pgOutput, setPgOutput] = useState<string | null>(null);
  const [pgModelUsed, setPgModelUsed] = useState<string | null>(null);
  const [isRunningPg, setIsRunningPg] = useState(false);
  const [pgError, setPgError] = useState<string | null>(null);
  const [copiedInterpolated, setCopiedInterpolated] = useState(false);

  // Batch Generation State
  const [batchRows, setBatchRows] = useState<BatchItemRow[]>([
    {
      rawRequest: isFa ? 'پرامپت طراحی صفحه فرود SaaS' : 'Design a SaaS landing page',
      targetModelId: 'anthropic-claude',
      activityType: 'web_design',
    },
    {
      rawRequest: isFa ? 'تصویر استودیویی هدفون مینیمال' : 'Minimalist studio product photo of headphones',
      targetModelId: 'midjourney',
      activityType: 'image_generation',
    },
  ]);
  const [batchResults, setBatchResults] = useState<PromptGenerationResult[]>([]);
  const [isRunningBatch, setIsRunningBatch] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);

  const detectedVariables = useMemo(
    () => extractPromptVariables(promptInput),
    [promptInput]
  );

  const interpolatedPrompt = useMemo(
    () => interpolateVariables(promptInput, varValues),
    [promptInput, varValues]
  );

  const handleRunPlayground = async () => {
    if (!interpolatedPrompt.trim()) return;
    setIsRunningPg(true);
    setPgError(null);
    try {
      const res = await apiClient.runPlayground(interpolatedPrompt);
      setPgOutput(res.outputText);
      setPgModelUsed(res.engineModelUsed);
    } catch (err) {
      setPgError(err instanceof Error ? err.message : 'Playground execution failed');
    } finally {
      setIsRunningPg(false);
    }
  };

  const handleRunBatch = async (forceFallback = false) => {
    const valid = batchRows.filter((r) => r.rawRequest.trim().length >= 2);
    if (valid.length === 0) return;
    setIsRunningBatch(true);
    setBatchError(null);
    try {
      const res = await apiClient.batchGenerate({
        items: valid,
        outputLanguage: isFa ? 'fa' : 'en',
        qualityTier: 'professional',
        useTemplateFallback: forceFallback,
      });
      setBatchResults(res.results);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Batch generation failed');
    } finally {
      setIsRunningBatch(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {ui.nav.playground}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'مدیریت متغیرهای قالب ({{var}})، تست اجرای پرامپت و تولید دسته‌ای'
              : 'Prompt variables interpolation, live engine execution playground, templates, and batch generation'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
          {(
            [
              ['playground', isFa ? 'آزمایشگاه و متغیرها' : 'Playground & Variables'],
              ['templates', isFa ? 'قالب‌های آماده' : 'Templates'],
              ['batch', isFa ? 'تولید دسته‌ای' : 'Batch Generator'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {subTab === 'playground' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <label htmlFor="pg_prompt_input" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isFa ? 'پرامپت (پشتیبانی از متغیرهای {{variable}})' : 'Prompt Source (supports {{variable}} placeholders)'}
              </label>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(interpolatedPrompt);
                  setCopiedInterpolated(true);
                  setTimeout(() => setCopiedInterpolated(false), 1500);
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600"
              >
                {copiedInterpolated ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{isFa ? 'کپی خروجی نهایی' : 'Copy Interpolated'}</span>
              </button>
            </div>

            <textarea
              id="pg_prompt_input"
              rows={8}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3.5 text-xs font-mono leading-relaxed text-slate-900 dark:text-slate-100"
            />

            {detectedVariables.length > 0 && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isFa ? 'مقداردهی متغیرهای شناسایی‌شده' : 'Detected Prompt Variables'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {detectedVariables.map((v) => (
                    <div key={v} className="space-y-1">
                      <label htmlFor={`var_${v}`} className="block text-[11px] font-mono text-blue-600 dark:text-blue-400">
                        {`{{${v}}}`}
                      </label>
                      <input
                        id={`var_${v}`}
                        type="text"
                        value={varValues[v] || ''}
                        onChange={(e) =>
                          setVarValues((prev) => ({ ...prev, [v]: e.target.value }))
                        }
                        placeholder={v}
                        className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {isFa
                  ? `اجرای آزمایشی روی موتور سرور (${activeEngineModel}) انجام می‌شود.`
                  : `Live test runs on configured server engine (${activeEngineModel}).`}
              </span>
              <button
                type="button"
                disabled={isRunningPg || !geminiConfigured}
                onClick={handleRunPlayground}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {isRunningPg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>{isFa ? 'اجرای پرامپت در آزمایشگاه' : 'Run Prompt'}</span>
              </button>
            </div>

            {!geminiConfigured && (
              <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {isFa
                    ? 'برای اجرای زنده در آزمایشگاه، کلید موتور هوش مصنوعی سرور باید پیکربندی شده باشد.'
                    : 'Server AI engine must be configured to execute live playground runs.'}
                </span>
              </div>
            )}
            {pgError && <div className="text-xs text-rose-500">{pgError}</div>}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isFa ? 'خروجی اجرای آزمایشگاه' : 'Playground Execution Output'}
                </h2>
                {pgModelUsed && (
                  <span className="text-[11px] font-mono text-slate-500">{pgModelUsed}</span>
                )}
              </div>
              {pgOutput ? (
                <pre className="text-xs whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200 max-h-[400px] overflow-y-auto">
                  {pgOutput}
                </pre>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  {isFa
                    ? 'پس از پر کردن متغیرها و کلیک روی «اجرا»، پاسخ موتور هوش مصنوعی اینجا نمایش داده می‌شود.'
                    : 'Fill variables and click Run to test your prompt against the server engine.'}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Keyboard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{isFa ? 'میانبرهای صفحه‌کلید' : 'Keyboard Shortcuts'}</span>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span>{isFa ? 'تولید سریع در استودیو' : 'Generate in Studio'}</span>
                  <span>Ctrl / Cmd + Enter</span>
                </div>
                <div className="flex justify-between">
                  <span>{isFa ? 'جایگذاری متغیرها' : 'Variable Syntax'}</span>
                  <span>{'{{variable_name}}'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {tpl.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tpl.category} · {tpl.variables.length} {isFa ? 'متغیر' : 'variables'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {tpl.description}
                </p>
                <pre className="text-[11px] font-mono bg-slate-50 dark:bg-[#0B0E14] p-2.5 rounded border border-slate-200/80 dark:border-slate-800 whitespace-pre-wrap max-h-32 overflow-y-auto text-slate-700 dark:text-slate-300">
                  {tpl.templateBody}
                </pre>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPromptInput(tpl.templateBody);
                  setVarValues({});
                  setSubTab('playground');
                }}
                className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                {isFa ? 'بارگذاری در آزمایشگاه متغیرها' : 'Load in Variable Playground'}
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === 'batch' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'تولید دسته‌ای پرامپت (حداکثر ۵ درخواست هم‌زمان)' : 'Batch Prompt Generator (up to 5 items)'}
              </h2>
              {batchRows.length < 5 && (
                <button
                  type="button"
                  onClick={() =>
                    setBatchRows((prev) => [
                      ...prev,
                      {
                        rawRequest: '',
                        targetModelId: 'openai-chatgpt',
                        activityType: 'software_dev',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isFa ? 'افزودن ردیف' : 'Add Row'}</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              {batchRows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
                >
                  <input
                    type="text"
                    aria-label={`Batch request ${idx + 1}`}
                    value={row.rawRequest}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBatchRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, rawRequest: val } : r))
                      );
                    }}
                    placeholder={isFa ? 'توضیح درخواست...' : 'Request description...'}
                    className="md:col-span-6 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <select
                    aria-label={`Batch model ${idx + 1}`}
                    value={row.targetModelId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBatchRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, targetModelId: val } : r))
                      );
                    }}
                    className="md:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Batch activity ${idx + 1}`}
                    value={row.activityType}
                    onChange={(e) => {
                      const val = e.target.value as TaskActivityType;
                      setBatchRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, activityType: val } : r))
                      );
                    }}
                    className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {(Object.keys(ACTIVITY_LABELS) as TaskActivityType[]).map((k) => (
                      <option key={k} value={k}>
                        {isFa ? ACTIVITY_LABELS[k].fa : ACTIVITY_LABELS[k].en}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label={`Remove row ${idx + 1}`}
                    onClick={() =>
                      setBatchRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="md:col-span-1 p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {batchError && <p className="text-xs text-rose-500">{batchError}</p>}

            <div className="flex justify-end gap-2">
              {!geminiConfigured && (
                <button
                  type="button"
                  disabled={isRunningBatch}
                  onClick={() => handleRunBatch(true)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  {isFa ? 'تولید دسته‌ای با قالب محدود' : 'Run Batch (Template Mode)'}
                </button>
              )}
              <button
                type="button"
                disabled={isRunningBatch}
                onClick={() => handleRunBatch(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {isRunningBatch ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                <span>{isFa ? 'اجرای تولید دسته‌ای' : 'Generate Batch'}</span>
              </button>
            </div>
          </div>

          {batchResults.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {batchResults.map((res, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs border-b border-slate-200 dark:border-slate-800 pb-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      #{idx + 1} · {res.targetModelId}
                    </span>
                    <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      {res.variants[0]?.qualityReport.overallScore}/100
                    </span>
                  </div>
                  <pre className="text-xs font-mono whitespace-pre-wrap bg-slate-50 dark:bg-[#0B0E14] p-3 rounded border border-slate-200/80 dark:border-slate-800 max-h-60 overflow-y-auto text-slate-800 dark:text-slate-200">
                    {res.variants[0]?.fullPrompt}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
