import React, { useEffect, useState } from 'react';
import { ProviderPricingConfig, UILocale, UsageLedgerEntry } from '../core/types';
import { apiClient } from '../services/apiClient';
import { BarChart3, Coins, RefreshCw } from 'lucide-react';

interface AnalyticsAndCostProps {
  locale: UILocale;
  onGoToAdmin?: () => void;
}

export const AnalyticsAndCost: React.FC<AnalyticsAndCostProps> = ({ locale, onGoToAdmin }) => {
  const isFa = locale === 'fa';
  const [summary, setSummary] = useState<{
    totalPrompts: number;
    totalGenerations: number;
    totalOptimizations: number;
    totalTestsRun: number;
    totalTestsPassed: number;
    testPassRate: number;
    workflowsCount: number;
    workflowSuccessRate: number;
    modelsUsedCount: number;
    averageQualityScore: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCostUsd: number | null;
  } | null>(null);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [modelCounts, setModelCounts] = useState<Record<string, number>>({});
  const [pricing, setPricing] = useState<ProviderPricingConfig[]>([]);
  const [ledger, setLedger] = useState<UsageLedgerEntry[]>([]);
  const [versionPerformance, setVersionPerformance] = useState<
    Array<{ id: string; title: string; versions: Array<{ version: string; score: number }> }>
  >([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAnalytics = async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.getAnalytics();
      setSummary(res.summary);
      setCategoryCounts(res.categoryCounts);
      setModelCounts(res.modelCounts);
      setPricing(res.pricing);
      setLedger(res.ledger);
      setVersionPerformance(res.versionPerformance);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (isLoading || !summary) {
    return (
      <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] text-xs text-slate-500">
        {isFa ? 'در حال بارگذاری آمار واقعی سامانه...' : 'Loading database analytics...'}
      </div>
    );
  }

  const maxCat = Math.max(1, ...Object.values(categoryCounts));
  const maxModel = Math.max(1, ...Object.values(modelCounts));
  const hasConfiguredPricing = pricing.some(
    (p) => p.inputPer1MTokensUsd !== null && p.outputPer1MTokensUsd !== null
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-500" />
            <span>
              {isFa
                ? 'تحلیلگر عملکرد، کیفیت و هوش هزینه توکن'
                : 'Prompt Analytics & Token Cost Intelligence'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isFa
              ? 'تمامی شاخص‌ها مستقیماً از دیتابیس واقعی و دفتر کل مصرف توکن محاسبه می‌شوند.'
              : 'All metrics are computed strictly from persistent storage and real provider token usage.'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadAnalytics}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isFa ? 'به‌روزرسانی' : 'Refresh'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500">{isFa ? 'پرامپت‌های فعال' : 'Active Prompts'}</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">{summary.totalPrompts}</div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {summary.totalGenerations} {isFa ? 'تولید' : 'gen'} · {summary.totalOptimizations}{' '}
            {isFa ? 'بهینه‌سازی' : 'opt'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500">{isFa ? 'میانگین امتیاز کیفیت' : 'Avg Quality Score'}</div>
          <div className="text-2xl font-bold mt-1 tabular-nums text-blue-600 dark:text-blue-400">
            {summary.averageQualityScore}/100
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {summary.modelsUsedCount} {isFa ? 'مدل استفاده‌شده' : 'models used'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500">{isFa ? 'آزمایشگاه تست و گردش کار' : 'Tests & Workflows'}</div>
          <div className="text-2xl font-bold mt-1 tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary.testPassRate}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {summary.totalTestsPassed}/{summary.totalTestsRun} {isFa ? 'تست موفق' : 'tests passed'} ·{' '}
            {summary.workflowSuccessRate}% WF
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Coins className="w-3.5 h-3.5" />
            <span>{isFa ? 'هزینه کل ثبت‌شده' : 'Estimated Token Cost'}</span>
          </div>
          <div className="text-2xl font-bold mt-1 tabular-nums">
            {summary.totalCostUsd !== null
              ? `$${summary.totalCostUsd.toFixed(4)}`
              : isFa ? 'نامشخص (unknown)' : 'unknown'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {(summary.totalInputTokens + summary.totalOutputTokens).toLocaleString()}{' '}
            {isFa ? 'توکن ثبت‌شده' : 'tokens logged'}
          </div>
        </div>
      </div>

      {!hasConfiguredPricing && (
        <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            {isFa
              ? 'تعرفه رسمی توکن برای مدل‌های موتور هنوز پیکربندی نشده است؛ به جای حدس غیرواقعی، هزینه به صورت unknown نمایش داده می‌شود.'
              : 'Provider token rates are unconfigured (null). Costs display as "unknown" instead of fabricated estimates until configured by Admin.'}
          </span>
          {onGoToAdmin && (
            <button
              type="button"
              onClick={onGoToAdmin}
              className="px-3 py-1 rounded bg-amber-600 text-white font-medium"
            >
              {isFa ? 'تنظیم تعرفه در پنل ادمین' : 'Configure Pricing'}
            </button>
          )}
        </div>
      )}

      {/* Breakdown Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'توزیع بر اساس دسته‌بندی' : 'Prompts by Category'}
          </h2>
          <div className="space-y-2.5">
            {Object.entries(categoryCounts).map(([cat, count]) => (
              <div key={cat} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span>{cat}</span>
                  <span className="tabular-nums font-semibold">{count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600"
                    style={{ width: `${Math.round((count / maxCat) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'پراکندگی بر اساس مدل مقصد' : 'Prompts by Target Model'}
          </h2>
          <div className="space-y-2.5">
            {Object.entries(modelCounts).map(([modelId, count]) => (
              <div key={modelId} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-mono">{modelId}</span>
                  <span className="tabular-nums font-semibold">{count}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600"
                    style={{ width: `${Math.round((count / maxModel) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Version Quality Trajectory */}
      {versionPerformance.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isFa ? 'روند کیفیت نسخه‌های پرامپت' : 'Prompt Version Quality Trajectory'}
          </h2>
          <div className="space-y-2">
            {versionPerformance.map((vp) => (
              <div
                key={vp.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F131C] text-xs"
              >
                <span className="font-medium truncate max-w-xs">{vp.title}</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {vp.versions.map((v) => `${v.version}: ${v.score}`).join(' → ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Token Usage Ledger */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {isFa ? 'دفتر کل مصرف توکن و هزینه (Usage Ledger)' : 'Real Token Usage & Cost Ledger'}
        </h2>
        {ledger.length === 0 ? (
          <div className="text-xs text-slate-500">
            {isFa
              ? 'هنوز تراکنش هوش مصنوعی جدیدی ثبت نشده است. با تولید، تحلیل، تست یا اجرای ابزارهای تخصصی، رکوردها در این جدول ثبت می‌شوند.'
              : 'No live AI ledger entries recorded yet. Run generation, intelligence, tests, or expert tools to log real token metrics.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 text-start">{isFa ? 'زمان' : 'Time'}</th>
                  <th className="py-2 text-start">{isFa ? 'عملیات' : 'Action'}</th>
                  <th className="py-2 text-start">{isFa ? 'مدل موتور' : 'Engine'}</th>
                  <th className="py-2 text-start">{isFa ? 'ورودی / خروجی' : 'In / Out Tokens'}</th>
                  <th className="py-2 text-start">{isFa ? 'هزینه برآوردی' : 'Cost Basis'}</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2 text-slate-400 tabular-nums">
                      {new Date(e.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 font-medium">{e.actionType}</td>
                    <td className="py-2 font-mono">{e.engineModelId}</td>
                    <td className="py-2 tabular-nums">
                      {e.inputTokens} / {e.outputTokens}
                    </td>
                    <td className="py-2 tabular-nums">
                      {e.estimatedCostUsd !== null
                        ? `$${e.estimatedCostUsd.toFixed(5)} (configured)`
                        : 'unknown'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
