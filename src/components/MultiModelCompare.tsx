import React, { useState } from 'react';
import { ACTIVITY_LABELS } from '../core/i18n';
import {
  ModelProfile,
  MultiModelComparisonResult,
  OutputLanguage,
  TaskActivityType,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import { ArrowLeftRight, Award, Columns3, Copy, Loader2 } from 'lucide-react';

interface MultiModelCompareProps {
  locale: UILocale;
  models: ModelProfile[];
}

export const MultiModelCompare: React.FC<MultiModelCompareProps> = ({ locale, models }) => {
  const isFa = locale === 'fa';
  const [mode, setMode] = useState<'compare' | 'convert'>('compare');

  // Compare state
  const [rawRequest, setRawRequest] = useState('');
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([
    'anthropic-claude',
    'openai-chatgpt',
    'google-gemini',
  ]);
  const [activityType, setActivityType] = useState<TaskActivityType>('software_dev');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('fa');
  const [comparison, setComparison] = useState<MultiModelComparisonResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Convert state
  const [sourcePrompt, setSourcePrompt] = useState('');
  const [convertTargetId, setConvertTargetId] = useState('midjourney');
  const [convertedOutput, setConvertedOutput] = useState('');
  const [convertNotes, setConvertNotes] = useState('');
  const [isConverting, setIsConverting] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleModel = (id: string) => {
    setSelectedModelIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev;
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleRunCompare = async (useFallback = false) => {
    if (!rawRequest.trim()) return;
    setErrorMsg(null);
    setIsComparing(true);
    try {
      const res = await apiClient.runMultiModelComparison({
        rawRequest,
        modelIds: selectedModelIds,
        activityType,
        outputLanguage,
        useTemplateFallback: useFallback,
      });
      setComparison(res.result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setIsComparing(false);
    }
  };

  const handleConvert = async () => {
    if (!sourcePrompt.trim()) return;
    setErrorMsg(null);
    setIsConverting(true);
    try {
      const res = await apiClient.transformPrompt({
        promptText: sourcePrompt,
        action: 'rewrite_for_model',
        targetModelId: convertTargetId,
        locale,
      });
      setConvertedOutput(res.resultText);
      setConvertNotes(res.explanation || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Conversion failed');
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setMode('compare')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 ${
            mode === 'compare'
              ? 'bg-blue-600 text-white'
              : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Columns3 className="w-4 h-4" />
          <span>{isFa ? 'مقایسه هم‌زمان ۲ تا ۴ مدل' : 'Side-by-Side Comparison (2–4 Models)'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('convert')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 ${
            mode === 'convert'
              ? 'bg-blue-600 text-white'
              : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>{isFa ? 'تبدیل پرامپت از یک مدل به مدل دیگر' : 'Prompt Model Converter'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          {mode === 'compare' && (
            <button
              type="button"
              onClick={() => handleRunCompare(true)}
              className="px-3 py-1 rounded bg-amber-600 text-white font-medium"
            >
              {isFa ? 'مقایسه با حالت قالب' : 'Use Template Mode'}
            </button>
          )}
        </div>
      )}

      {mode === 'compare' ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'حوزه فعالیت' : 'Activity Domain'}
                </label>
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as TaskActivityType)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
                >
                  {(Object.keys(ACTIVITY_LABELS) as TaskActivityType[]).map((k) => (
                    <option key={k} value={k}>
                      {isFa ? ACTIVITY_LABELS[k].fa : ACTIVITY_LABELS[k].en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'زبان پرامپت خروجی' : 'Prompt Language'}
                </label>
                <select
                  value={outputLanguage}
                  onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
                >
                  <option value="fa">{isFa ? 'فارسی' : 'Persian'}</option>
                  <option value="en">{isFa ? 'انگلیسی' : 'English'}</option>
                  <option value="bilingual">{isFa ? 'دوزبانه' : 'Bilingual'}</option>
                </select>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                {isFa ? 'انتخاب ۲ تا ۴ مدل برای مقایسه ساختاری:' : 'Select 2 to 4 target models:'}
              </div>
              <div className="flex flex-wrap gap-2">
                {models.map((m) => {
                  const active = selectedModelIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleModel(m.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <textarea
                rows={3}
                value={rawRequest}
                onChange={(e) => setRawRequest(e.target.value)}
                placeholder={
                  isFa
                    ? 'درخواست خود را بنویسید تا برای هر مدل به‌طور اختصاصی مهندسی و مقایسه شود...'
                    : 'Enter a task brief to generate tailored prompts across the selected models...'
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-sm"
              />
            </div>

            <button
              type="button"
              disabled={isComparing || rawRequest.trim().length < 3}
              onClick={() => handleRunCompare(false)}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {isComparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Columns3 className="w-4 h-4" />}
              <span>{isFa ? 'اجرای مقایسه چندمدلی' : 'Run Multi-Model Comparison'}</span>
            </button>
          </div>

          {comparison && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  <Award className="w-4 h-4" />
                  <span>
                    {isFa ? 'پیشنهاد بهترین مدل:' : 'Recommended Best Fit:'}{' '}
                    {comparison.items.find((i) => i.modelId === comparison.recommendedModelId)?.modelName ||
                      comparison.recommendedModelId}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {comparison.recommendationReason}
                </p>
                {comparison.keyDifferences.length > 0 && (
                  <ul className="list-disc list-inside text-xs text-slate-500 space-y-0.5">
                    {comparison.keyDifferences.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {comparison.items.map((item) => (
                  <div
                    key={item.modelId}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {item.modelName}
                          </h3>
                          <div className="text-[11px] text-slate-500">
                            {item.vendor} · {item.outputFormatSpec}
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                          {item.qualityReport.overallScore}/100
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500">{item.structureNotes}</div>

                      <pre className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap max-h-64 overflow-y-auto font-mono">
                        {item.promptText}
                      </pre>
                    </div>

                    <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(item.promptText)}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{isFa ? 'کپی پرامپت' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isFa ? 'پرامپت مبدأ (هر ساختار یا مدلی)' : 'Source Prompt (Any Model)'}
            </label>
            <textarea
              rows={5}
              value={sourcePrompt}
              onChange={(e) => setSourcePrompt(e.target.value)}
              placeholder={
                isFa
                  ? 'پرامپت نوشته‌شده برای یک مدل (مثلاً ChatGPT) را وارد کنید تا ساختار آن برای مدل جدید بازطراحی شود...'
                  : 'Paste a prompt designed for one model to convert its structure & directives for another...'
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'تبدیل به ساختار مدل مقصد:' : 'Convert To Target Model:'}
              </label>
              <select
                value={convertTargetId}
                onChange={(e) => setConvertTargetId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.vendor})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={isConverting || !sourcePrompt.trim()}
              onClick={handleConvert}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {isConverting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeftRight className="w-4 h-4" />}
              <span>{isFa ? 'تبدیل و بازطراحی ساختار' : 'Convert Prompt Structure'}</span>
            </button>
          </div>

          {convertedOutput && (
            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              {convertNotes && <p className="text-xs text-slate-500">{convertNotes}</p>}
              <pre className="p-4 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap font-mono">
                {convertedOutput}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
