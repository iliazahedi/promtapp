import React from 'react';
import { PromptQualityReport, UILocale } from '../core/types';
import { CheckCircle2, AlertTriangle, Lightbulb, Info } from 'lucide-react';

interface QualityReportPanelProps {
  report: PromptQualityReport;
  locale: UILocale;
  compact?: boolean;
}

export const QualityReportPanel: React.FC<QualityReportPanelProps> = ({
  report,
  locale,
  compact = false,
}) => {
  const isFa = locale === 'fa';
  const scoreColor =
    report.overallScore >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : report.overallScore >= 60
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400';

  const scoreLabel =
    report.overallScore >= 80
      ? isFa
        ? 'ساختار بسیار قوی'
        : 'Strong Structure'
      : report.overallScore >= 60
      ? isFa
        ? 'قابل قبول — قابل بهبود'
        : 'Solid — Room to Refine'
      : isFa
      ? 'نیازمند تکمیل ساختار'
      : 'Needs Refinement';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isFa ? 'ارزیابی ساختاری کیفیت پرامپت' : 'Prompt Quality Analysis'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {scoreLabel}
          </p>
        </div>
        <div className="flex items-baseline gap-1.5 tabular-nums">
          <span className={`text-3xl font-bold font-mono ${scoreColor}`}>
            {report.overallScore}
          </span>
          <span className="text-sm text-slate-400 font-mono">/ 100</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
        {report.criteria.map((c) => {
          const barColor =
            c.score >= 75
              ? 'bg-emerald-500'
              : c.score >= 55
              ? 'bg-amber-500'
              : 'bg-rose-500';
          return (
            <div key={c.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {isFa ? c.labelFa : c.labelEn}
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {c.score}/100
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${c.score}%` }}
                />
              </div>
              {!compact && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {c.note}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isFa ? 'نقاط قوت' : 'Strengths'}</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {report.strengths.map((s, idx) => (
                <li key={idx} className="leading-relaxed">
                  · {s}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{isFa ? 'نقاط ضعف' : 'Weaknesses'}</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {report.weaknesses.length > 0 ? (
                report.weaknesses.map((w, idx) => (
                  <li key={idx} className="leading-relaxed">
                    · {w}
                  </li>
                ))
              ) : (
                <li className="text-slate-400">
                  {isFa ? 'ضعف ساختاری عمده‌ای مشاهده نشد.' : 'No major structural gaps flagged.'}
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Lightbulb className="w-4 h-4 shrink-0" />
              <span>{isFa ? 'پیشنهادهای اصلاحی' : 'Actionable Fixes'}</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {report.suggestions.map((sg, idx) => (
                <li key={idx} className="leading-relaxed">
                  · {sg}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="flex items-start gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/70 text-[11px] text-slate-500 dark:text-slate-400">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
        <span>{report.disclaimer}</span>
      </div>
    </div>
  );
};
