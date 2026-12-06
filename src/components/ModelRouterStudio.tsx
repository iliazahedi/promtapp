import React, { useState } from 'react';
import { Cpu, Route, Sparkles } from 'lucide-react';
import { ModelRouterMode, ModelRouterResult, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';

interface ModelRouterStudioProps {
  locale: UILocale;
  onUseModelInStudio: (params: { rawRequest: string; targetModelId: string }) => void;
}

export const ModelRouterStudio: React.FC<ModelRouterStudioProps> = ({
  locale,
  onUseModelInStudio,
}) => {
  const isFa = locale === 'fa';
  const [requestText, setRequestText] = useState(
    'Design a multi-service TypeScript API with strict validation and PostgreSQL migrations.'
  );
  const [mode, setMode] = useState<ModelRouterMode>('best_balanced');
  const [requireTools, setRequireTools] = useState(true);
  const [requireMultimodal, setRequireMultimodal] = useState(false);
  const [result, setResult] = useState<ModelRouterResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleRoute = async () => {
    if (!requestText.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await apiClient.recommendModels({
        requestText,
        mode,
        requireTools,
        requireMultimodal,
      });
      setResult(res.result);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Routing failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Route className="w-5 h-5 text-cyan-500" />
            <span>{isFa ? 'مسیریاب هوشمند مدل (Intelligent Model Router)' : 'Intelligent Model Router'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'تحلیل درخواست و رتبه‌بندی مدل‌ها بر اساس ۵ استراتژی، محدودیت بودجه و سیاست‌های حاکمیت سازمانی.'
              : 'Analyze task requirements and rank optimal target models across 5 routing strategies and enterprise policies.'}
          </p>
        </div>

        <textarea
          rows={3}
          value={requestText}
          onChange={(e) => setRequestText(e.target.value)}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs"
        />

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as ModelRouterMode)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          >
            <option value="best_balanced">{isFa ? 'بهترین تعادل (Best Balanced)' : 'Best Balanced'}</option>
            <option value="cheapest">{isFa ? 'اقتصادی‌ترین (Cheapest)' : 'Cheapest'}</option>
            <option value="fastest">{isFa ? 'سریع‌ترین (Fastest)' : 'Fastest'}</option>
            <option value="highest_capability">{isFa ? 'بالاترین توانمندی (Highest Capability)' : 'Highest Capability'}</option>
            <option value="user_preferred">{isFa ? 'ترجیح شخصی کاربر (User Preferred)' : 'User Preferred'}</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={requireTools}
              onChange={(e) => setRequireTools(e.target.checked)}
            />
            <span>{isFa ? 'نیازمند Tool Calling' : 'Require Tool Support'}</span>
          </label>

          <label className="flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={requireMultimodal}
              onChange={(e) => setRequireMultimodal(e.target.checked)}
            />
            <span>{isFa ? 'نیازمند چندرسانه‌ای' : 'Require Multimodal'}</span>
          </label>

          <button
            type="button"
            disabled={busy || !requestText.trim()}
            onClick={handleRoute}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isFa ? 'انتخاب بهترین مدل' : 'Route & Rank Models'}</span>
          </button>
        </div>
        {err && <div className="text-xs text-rose-500">{err}</div>}
      </div>

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isFa ? 'مدل پیشنهادی اول:' : 'Primary Recommended Model:'}{' '}
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  {result.recommendedModelId}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {result.explanation} (Fallback: <span className="font-mono">{result.fallbackModelId}</span>)
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUseModelInStudio({
                  rawRequest: requestText,
                  targetModelId: result.recommendedModelId,
                })
              }
              className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              {isFa ? 'ساخت پرامپت با مدل منتخب' : 'Use in Architect Studio'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2 pe-3 text-start">Model</th>
                  <th className="py-2 px-2 text-start">Score</th>
                  <th className="py-2 px-2 text-start">Cost Tier</th>
                  <th className="py-2 px-2 text-start">Latency</th>
                  <th className="py-2 px-2 text-start">Policy</th>
                  <th className="py-2 ps-2 text-start">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.rankings.map((r) => (
                  <tr key={r.modelId}>
                    <td className="py-2.5 pe-3 font-medium flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.modelName}</span>
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400">
                      {r.score}/100
                    </td>
                    <td className="py-2.5 px-2 font-mono">
                      {r.configuredInputPer1M !== null
                        ? `$${r.configuredInputPer1M}/1M`
                        : r.estimatedCostTier}
                    </td>
                    <td className="py-2.5 px-2 font-mono">{r.latencyTier}</td>
                    <td className="py-2.5 px-2 font-mono">
                      {r.availableByPolicy ? (
                        <span className="text-emerald-600 dark:text-emerald-400">Allowed</span>
                      ) : (
                        <span className="text-rose-500">Blocked</span>
                      )}
                    </td>
                    <td className="py-2.5 ps-2 text-slate-500">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
