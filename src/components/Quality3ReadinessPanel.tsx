import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lightbulb,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ModelProfile, PromptReadinessIndex, TaskActivityType, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';

interface Quality3ReadinessPanelProps {
  locale: UILocale;
  models: ModelProfile[];
  initialPrompt?: string;
  initialModelId?: string;
  readiness?: PromptReadinessIndex | null;
}

export const Quality3ReadinessPanel: React.FC<Quality3ReadinessPanelProps> = ({
  locale,
  models,
  initialPrompt = '',
  initialModelId = 'anthropic-claude',
  readiness: externalReadiness = null,
}) => {
  const isFa = locale === 'fa';
  const [promptText, setPromptText] = useState(initialPrompt);
  const [targetModelId, setTargetModelId] = useState(initialModelId);
  const [activityType, setActivityType] = useState<TaskActivityType>('software_dev');
  const [readiness, setReadiness] = useState<PromptReadinessIndex | null>(externalReadiness);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeResult = externalReadiness || readiness;

  const runAnalysis = async () => {
    if (!promptText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.analyzeQuality3({
        promptText,
        targetModelId,
        activityType,
        locale,
      });
      setReadiness(res.readiness);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quality 3.0 analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {!externalReadiness && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-500" />
                <span>
                  {isFa
                    ? 'هوش سنجش کیفیت ۳.۰ و شاخص آمادگی پرامپت'
                    : 'Prompt Quality Intelligence 3.0 & Readiness Index'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isFa
                  ? 'ارزیابی ۸ معیار مستقل ساختاری، امنیتی و سازگاری با مدل مقصد.'
                  : 'Evaluates 8 independent structural, compatibility, reliability, and security criteria.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              value={targetModelId}
              onChange={(e) => setTargetModelId(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.vendor})
                </option>
              ))}
            </select>
            <select
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as TaskActivityType)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value="software_dev">Software Engineering</option>
              <option value="web_design">Web & UI Design</option>
              <option value="cybersecurity">Cybersecurity</option>
              <option value="research_analysis">Research & Academic</option>
              <option value="image_generation">Image Generation</option>
              <option value="business_marketing">Business & Marketing</option>
            </select>
          </div>

          <textarea
            rows={5}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder={
              isFa
                ? 'متن پرامپت خود را برای محاسبه شاخص آمادگی ۳.۰ وارد کنید...'
                : 'Paste your prompt here to compute the 8-criteria Prompt Readiness Index...'
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />

          {error && <div className="text-xs text-rose-500">{error}</div>}

          <button
            type="button"
            disabled={loading || !promptText.trim()}
            onClick={runAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {loading
                ? isFa
                  ? 'در حال محاسبه...'
                  : 'Analyzing...'
                : isFa
                ? 'محاسبه شاخص آمادگی ۳.۰'
                : 'Compute Readiness Index'}
            </span>
          </button>
        </div>
      )}

      {activeResult && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isFa ? 'شاخص آمادگی پرامپت (Quality 3.0)' : 'Prompt Readiness Index (Quality 3.0)'}
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {activeResult.readinessTier === 'production_candidate'
                  ? isFa
                    ? 'کاندیدای آماده بهره‌برداری (با تست نهایی)'
                    : 'Production Candidate (Verify with Runtime Tests)'
                  : activeResult.readinessTier === 'review_recommended'
                  ? isFa
                    ? 'ساختار مناسب — نیازمند بازبینی جزئی'
                    : 'Solid Draft — Review Recommended'
                  : isFa
                  ? 'نیازمند مهندسی و رفع موارد بحرانی'
                  : 'Needs Prompt Engineering'}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {isFa ? 'استراتژی پیشنهادی:' : 'Recommended Strategy:'}{' '}
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  {activeResult.recommendedStrategy}
                </span>
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span
                className={`text-3xl font-bold font-mono ${
                  activeResult.overallScore >= 80
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : activeResult.overallScore >= 60
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {activeResult.overallScore}
              </span>
              <span className="text-sm text-slate-400 font-mono">/ 100</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
            {activeResult.criteria.map((c) => (
              <div key={c.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {isFa ? c.labelFa : c.labelEn}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {c.score}/100
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      c.score >= 75
                        ? 'bg-emerald-500'
                        : c.score >= 55
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${c.score}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.explanation}</p>
              </div>
            ))}
          </div>

          {activeResult.criticalIssues.length > 0 && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3.5 space-y-1">
              <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>{isFa ? 'مسائل بحرانی شناسایی‌شده' : 'Critical Issues Flagged'}</span>
              </div>
              {activeResult.criticalIssues.map((ci, i) => (
                <div key={i} className="text-xs text-rose-700/90 dark:text-rose-300/90">
                  · {ci}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isFa ? 'نقاط قوت' : 'Strengths'}</span>
              </div>
              {activeResult.strengths.map((s, i) => (
                <div key={i} className="text-slate-600 dark:text-slate-300">
                  · {s}
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{isFa ? 'نقاط ضعف' : 'Weaknesses'}</span>
              </div>
              {activeResult.weaknesses.length > 0 ? (
                activeResult.weaknesses.map((w, i) => (
                  <div key={i} className="text-slate-600 dark:text-slate-300">
                    · {w}
                  </div>
                ))
              ) : (
                <div className="text-slate-400">
                  {isFa ? 'ضعف بحرانی مشاهده نشد.' : 'No major structural gaps.'}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{isFa ? 'پیشنهادهای اصلاحی' : 'Improvements'}</span>
              </div>
              {activeResult.improvementSuggestions.map((sg, i) => (
                <div key={i} className="text-slate-600 dark:text-slate-300">
                  · {sg}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{activeResult.disclaimer}</span>
          </div>
        </div>
      )}
    </div>
  );
};
