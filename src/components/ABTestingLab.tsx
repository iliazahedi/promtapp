import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Award, Info, Play, Plus } from 'lucide-react';
import { ABExperiment, ABVariant, BenchmarkSuite, ModelProfile, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';

interface ABTestingLabProps {
  locale: UILocale;
  models: ModelProfile[];
}

export const ABTestingLab: React.FC<ABTestingLabProps> = ({ locale, models }) => {
  const isFa = locale === 'fa';
  const [experiments, setExperiments] = useState<ABExperiment[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkSuite[]>([]);
  const [title, setTitle] = useState(
    isFa ? 'آزمایش A/B ساختار پرامپت سیستم' : 'Prompt Structure A/B Experiment'
  );
  const [expectedFormat, setExpectedFormat] = useState<'markdown' | 'json' | 'xml' | 'text'>('markdown');
  const [minAcceptableScore, setMinAcceptableScore] = useState(70);
  const [inputsText, setInputsText] = useState(
    'Design an onboarding workflow for a B2B SaaS app.\nSpecify a fault-tolerant webhook retry architecture.'
  );
  const [variants, setVariants] = useState<ABVariant[]>([
    {
      id: 'var_a',
      label: 'Variant A (Structured XML)',
      targetModelId: 'anthropic-claude',
      promptText: `<role>Principal Systems Architect</role>\n<objective>Design {{input}} cleanly.</objective>\n<constraints>- Validate inputs.\n- Disclose assumptions.</constraints>\n<output_format>Structured Markdown with ## Architecture and ## Security.</output_format>`,
    },
    {
      id: 'var_b',
      label: 'Variant B (Minimalist)',
      targetModelId: 'openai-chatgpt',
      promptText: `Explain how to build {{input}} in Markdown.`,
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.getABTesting();
      setExperiments(res.experiments);
      setBenchmarks(res.benchmarks);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to load A/B lab');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRun = async (useTemplateFallback = false) => {
    const testInputs = inputsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (testInputs.length === 0 || variants.length < 2) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiClient.runABExperiment({
        title,
        testInputs,
        expectedFormat,
        variants,
        criteria: {
          accuracyWeight: 2,
          instructionFollowingWeight: 2,
          completenessWeight: 1.5,
          consistencyWeight: 1,
          formatComplianceWeight: 1.5,
          relevanceWeight: 1,
          minAcceptableScore,
        },
        useTemplateFallback,
      });
      await load();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Experiment failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Activity className="w-5 h-5 text-amber-500" />
            <span>{isFa ? 'موتور آزمایش A/B و بنچمارک پرامپت' : 'A/B Testing & Benchmark Engine'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'اجرای چند نسخه پرامپت روی ورودی‌های یکسان و سنجش دقت، پیروی از دستور، فرمت، تأخیر و مصرف توکن.'
              : 'Compare multiple prompt variants on identical test inputs across weighted rubric metrics, format compliance, latency, and tokens.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Experiment title"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          />
          <select
            value={expectedFormat}
            onChange={(e) => setExpectedFormat(e.target.value as typeof expectedFormat)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          >
            <option value="markdown">Expected Format: Markdown</option>
            <option value="json">Expected Format: Strict JSON</option>
            <option value="xml">Expected Format: XML</option>
            <option value="text">Expected Format: Plain Text</option>
          </select>
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 whitespace-nowrap">
              {isFa ? 'حداقل امتیاز:' : 'Min Score:'}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={minAcceptableScore}
              onChange={(e) => setMinAcceptableScore(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {isFa ? 'ورودی‌های تست یکسان (هر خط یک سناریو)' : 'Shared Test Inputs (one per line)'}
          </label>
          <textarea
            rows={2}
            value={inputsText}
            onChange={(e) => setInputsText(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2.5 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {variants.map((v, idx) => (
            <div
              key={v.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2 bg-slate-50 dark:bg-[#0B0E14]"
            >
              <div className="flex items-center gap-2">
                <input
                  value={v.label}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                    )
                  }
                  className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1 text-xs font-semibold"
                />
                <select
                  value={v.targetModelId}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, targetModelId: e.target.value } : x))
                    )
                  }
                  className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2 py-1 text-xs"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={4}
                value={v.promptText}
                onChange={(e) =>
                  setVariants((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, promptText: e.target.value } : x))
                  )
                }
                className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] p-2 text-xs font-mono"
              />
            </div>
          ))}
        </div>

        {errorMsg && <div className="text-xs text-rose-500">{errorMsg}</div>}

        <div className="flex flex-wrap items-center gap-2">
          {variants.length < 4 && (
            <button
              type="button"
              onClick={() =>
                setVariants((prev) => [
                  ...prev,
                  {
                    id: `var_${Date.now()}`,
                    label: `Variant ${String.fromCharCode(65 + prev.length)}`,
                    targetModelId: 'google-gemini',
                    promptText: 'Act as a domain specialist for {{input}}.',
                  },
                ])
              }
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'افزودن Variant' : 'Add Variant'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => handleRun(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{busy ? (isFa ? 'در حال آزمایش...' : 'Running Benchmark...') : isFa ? 'اجرای آزمایش A/B' : 'Run A/B Experiment'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleRun(true)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {isFa ? 'اجرای ساختاری سریع' : 'Fast Deterministic Check'}
          </button>
        </div>
      </div>

      {/* Results */}
      {experiments.map((exp) => (
        <div
          key={exp.id}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {exp.title}
              </h2>
              <div className="text-[11px] text-slate-500">
                Mode: {exp.mode} · Format: {exp.expectedFormat} · Min Threshold:{' '}
                {exp.criteria.minAcceptableScore}
              </div>
            </div>
            {exp.winnerVariantId && (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Award className="w-4 h-4" />
                <span>
                  {isFa ? 'برنده:' : 'Winner:'}{' '}
                  {exp.results.find((r) => r.variantId === exp.winnerVariantId)?.variantLabel}
                </span>
              </div>
            )}
          </div>

          {exp.results.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isFa ? 'هنوز اجرا نشده است.' : 'Experiment not yet executed.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2 pe-3 text-start">Variant</th>
                    <th className="py-2 px-2 text-start">Weighted</th>
                    <th className="py-2 px-2 text-start">Accuracy</th>
                    <th className="py-2 px-2 text-start">Format</th>
                    <th className="py-2 px-2 text-start">Latency</th>
                    <th className="py-2 px-2 text-start">Tokens</th>
                    <th className="py-2 ps-2 text-start">Threshold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums font-mono">
                  {exp.results.map((r) => (
                    <tr key={r.variantId}>
                      <td className="py-2.5 pe-3 font-sans font-medium text-slate-900 dark:text-slate-100">
                        {r.variantLabel}
                      </td>
                      <td className="py-2.5 px-2 font-bold text-blue-600 dark:text-blue-400">
                        {r.weightedScore}/100
                      </td>
                      <td className="py-2.5 px-2">{r.accuracy}</td>
                      <td className="py-2.5 px-2">{r.formatCompliance}%</td>
                      <td className="py-2.5 px-2">{r.avgLatencyMs}ms</td>
                      <td className="py-2.5 px-2">{r.totalInputTokens + r.totalOutputTokens}</td>
                      <td className="py-2.5 ps-2">
                        {r.passedThreshold ? (
                          <span className="text-emerald-600 dark:text-emerald-400">PASS</span>
                        ) : (
                          <span className="text-rose-600 dark:text-rose-400">FAIL</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-start gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{exp.judgeDisclaimer}</span>
          </div>
        </div>
      ))}

      {/* Benchmarks Reference */}
      {benchmarks.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {isFa ? 'مجموعه بنچمارک‌های ثبت‌شده' : 'Registered Benchmark Suites'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {benchmarks.map((b) => (
              <div
                key={b.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-medium text-slate-800 dark:text-slate-200">{b.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {b.domain} · {b.promptsCount} prompts
                  </div>
                </div>
                <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                  {b.lastAvgScore}/100
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
