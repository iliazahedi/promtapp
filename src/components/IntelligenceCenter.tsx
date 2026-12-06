import React, { useMemo, useState } from 'react';
import { ACTIVITY_LABELS, STRATEGY_LABELS } from '../core/i18n';
import {
  DeepIntelligenceReport,
  ModelProfile,
  TaskActivityType,
  UILocale,
  WorkspaceContextItem,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Loader2,
  RefreshCw,
  SkipForward,
} from 'lucide-react';

interface IntelligenceCenterProps {
  locale: UILocale;
  models: ModelProfile[];
  contexts: WorkspaceContextItem[];
  onSendToStudio: (params: {
    rawRequest: string;
    targetModelId: string;
    activityType: TaskActivityType;
    clarifications: Record<string, string>;
  }) => void;
}

export const IntelligenceCenter: React.FC<IntelligenceCenterProps> = ({
  locale,
  models,
  contexts,
  onSendToStudio,
}) => {
  const isFa = locale === 'fa';
  const [rawRequest, setRawRequest] = useState('');
  const [targetModelId, setTargetModelId] = useState(models[0]?.id || 'anthropic-claude');
  const [activityType, setActivityType] = useState<TaskActivityType>('software_dev');
  const [selectedContextIds, setSelectedContextIds] = useState<string[]>(
    contexts.filter((c) => c.isActive).map((c) => c.id)
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [skippedIds, setSkippedIds] = useState<Record<string, boolean>>({});
  const [report, setReport] = useState<DeepIntelligenceReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canFallback, setCanFallback] = useState(false);

  const visibleQuestions = useMemo(() => {
    if (!report) return [];
    return report.adaptiveQuestions.filter((q) => {
      if (!q.dependsOnQuestionId) return true;
      const parentAns = (answers[q.dependsOnQuestionId] || '').toLowerCase();
      if (!parentAns) return false;
      if (!q.dependsOnValue) return true;
      return parentAns.includes(q.dependsOnValue.toLowerCase());
    });
  }, [report, answers]);

  const effectiveCompleteness = useMemo(() => {
    if (!report) return 0;
    const totalQ = visibleQuestions.length;
    if (totalQ === 0) return report.completenessPercent;
    const answeredCount = visibleQuestions.filter((q) => (answers[q.id] || '').trim().length > 0).length;
    const boost = Math.round((answeredCount / totalQ) * (100 - report.completenessPercent));
    return Math.min(100, report.completenessPercent + boost);
  }, [report, visibleQuestions, answers]);

  const handleAnalyze = async (useTemplateFallback = false, isReanalyze = false) => {
    if (!rawRequest.trim()) return;
    setIsAnalyzing(true);
    setErrorMsg(null);
    setCanFallback(false);
    try {
      const res = await apiClient.runDeepIntelligence({
        rawRequest,
        targetModelId,
        activityType,
        locale,
        previousAnswers: isReanalyze ? answers : undefined,
        contextIds: selectedContextIds,
        useTemplateFallback,
      });
      setReport(res.report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed');
      setCanFallback(true);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleCtx = (id: string) => {
    setSelectedContextIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Brain className="w-5 h-5 text-blue-500" />
              <span>
                {isFa
                  ? 'هوش تحلیل عمیق درخواست و پرسش‌گری تطبیقی'
                  : 'Smart Prompt Intelligence & Adaptive Question Engine'}
              </span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isFa
                ? 'تحلیل ۸بخشی پیش از تولید پرامپت: کشف نیازهای ضمنی، تناقض‌ها، ریسک‌ها و سؤالات هوشمند وابسته به پاسخ.'
                : '8-part pre-generation analysis: implicit requirements, contradictions, risks, and adaptive follow-up questions.'}
            </p>
          </div>
          {report && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {report.mode === 'ai-engine'
                ? isFa ? 'حالت موتور هوشمند' : 'AI Engine Mode'
                : isFa ? 'حالت قالب محدود' : 'Template Mode'}
              {' · '}
              {isFa ? `تکمیل اطلاعات: ${effectiveCompleteness}%` : `Completeness: ${effectiveCompleteness}%`}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="intel_model"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
            >
              {isFa ? 'مدل مقصد' : 'Target AI Model'}
            </label>
            <select
              id="intel_model"
              value={targetModelId}
              onChange={(e) => setTargetModelId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.vendor})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="intel_activity"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
            >
              {isFa ? 'نوع فعالیت' : 'Activity Domain'}
            </label>
            <select
              id="intel_activity"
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
        </div>

        {contexts.filter((c) => c.isActive).length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {isFa ? 'تزریق کانتکست‌های فعال فضای کاری:' : 'Inject Active Workspace Contexts:'}
            </div>
            <div className="flex flex-wrap gap-2">
              {contexts
                .filter((c) => c.isActive)
                .map((c) => {
                  const checked = selectedContextIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCtx(c.id)}
                      className={`px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                        checked
                          ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {c.title}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="intel_request"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
          >
            {isFa ? 'درخواست خام یا ایده اولیه پروژه' : 'Raw User Request or Project Brief'}
          </label>
          <textarea
            id="intel_request"
            rows={4}
            value={rawRequest}
            onChange={(e) => setRawRequest(e.target.value)}
            placeholder={
              isFa
                ? 'برای مثال: می‌خواهم یک پلتفرم آموزش آنلاین با سیستم آزمون، پرداخت و داشبورد مدرس بسازم که برای ۵۰ هزار کاربر مقیاس‌پذیر باشد...'
                : 'e.g., I want to build an AI-assisted SaaS analytics platform for retail teams with role-based permissions...'
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isAnalyzing || rawRequest.trim().length < 3}
            onClick={() => handleAnalyze(false, false)}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            <span>{isFa ? 'اجرای تحلیل عمیق ۸بخشی' : 'Run 8-Part Deep Intelligence'}</span>
          </button>

          {report && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => handleAnalyze(false, true)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isFa ? 'تحلیل مجدد با پاسخ‌های جدید' : 'Re-analyze with Answers'}</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
            <span>{errorMsg}</span>
            {canFallback && (
              <button
                type="button"
                onClick={() => handleAnalyze(true, false)}
                className="px-3 py-1 rounded bg-amber-600 text-white font-medium"
              >
                {isFa ? 'تحلیل با حالت قالب محدود' : 'Use Template Mode'}
              </button>
            )}
          </div>
        )}
      </div>

      {report && (
        <div className="space-y-6">
          {/* Completeness Progress Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {isFa ? 'شاخص تکمیل اطلاعات درخواست' : 'Request Completeness Meter'}
              </span>
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                {effectiveCompleteness}% · {report.requiredExpertiseLevel} · {report.projectComplexity}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${effectiveCompleteness}%` }}
              />
            </div>
          </div>

          {/* 8-Part Structured Analysis Report */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                1 · {isFa ? 'خلاصه درخواست و دامنه تخصصی' : 'Request Summary & Domain'}
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200">{report.requestSummary}</p>
              <div className="text-xs text-slate-500">
                {isFa ? 'حوزه:' : 'Domain:'} {report.domainSpecialty}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                2 · {isFa ? 'هدف اصلی و اهداف فرعی' : 'Detected Goal & Sub-Goals'}
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{report.detectedGoal}</p>
              <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-1">
                {report.subGoals.map((sg, i) => (
                  <li key={i}>{sg}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                3 · {isFa ? 'نیازمندی‌های صریح و ضمنی استخراج‌شده' : 'Extracted Explicit & Implicit Info'}
              </div>
              <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {isFa ? 'صریح:' : 'Explicit:'}
              </div>
              <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                {report.explicitRequirements.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
              <div className="text-xs font-medium text-blue-600 dark:text-blue-400 pt-1">
                {isFa ? 'ضمنی:' : 'Implicit:'}
              </div>
              <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                {report.implicitRequirements.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                4 · {isFa ? 'اطلاعات ناقص و محدودیت‌های فنی' : 'Missing Info & Technical Constraints'}
              </div>
              <ul className="list-disc list-inside text-xs text-amber-700 dark:text-amber-300 space-y-0.5">
                {report.missingInfo.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
              {report.technicalConstraints.length > 0 && (
                <ul className="list-disc list-inside text-xs text-slate-500 space-y-0.5 pt-1">
                  {report.technicalConstraints.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                5 · {isFa ? 'تناقض‌ها و ریسک‌های احتمالی' : 'Contradictions & Potential Risks'}
              </div>
              {report.contradictions.length === 0 ? (
                <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isFa ? 'تناقض صریحی یافت نشد.' : 'No direct contradictions detected.'}</span>
                </div>
              ) : (
                <ul className="list-disc list-inside text-xs text-rose-600 dark:text-rose-400 space-y-0.5">
                  {report.contradictions.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              )}
              {report.potentialRisks.length > 0 && (
                <ul className="list-disc list-inside text-xs text-amber-600 dark:text-amber-300 space-y-0.5">
                  {report.potentialRisks.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                6 · {isFa ? 'فرضیات احتمالی و خروجی مورد انتظار' : 'Assumptions & Expected Output'}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 font-medium">
                {report.expectedOutput}
              </p>
              <ul className="list-disc list-inside text-xs text-slate-500 space-y-0.5">
                {report.assumptions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                7 · {isFa ? 'پیشنهادهای اصلاحی' : 'Improvement Suggestions'}
              </div>
              <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-1">
                {report.improvementSuggestions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase">
                8 · {isFa ? 'ساختار و استراتژی پیشنهادی پرامپت' : 'Recommended Prompt Structure'}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200">
                {report.recommendedPromptStructure}
              </p>
              <div className="text-xs text-slate-500">
                {report.recommendedStrategies
                  .map((s) => (STRATEGY_LABELS[s] ? (isFa ? STRATEGY_LABELS[s].fa : STRATEGY_LABELS[s].en) : s))
                  .join(' · ')}
              </div>
            </div>
          </div>

          {/* Adaptive Question Engine */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'موتور پرسش‌گری تطبیقی (Adaptive Question Engine)' : 'Adaptive Question Engine'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  onSendToStudio({
                    rawRequest,
                    targetModelId,
                    activityType,
                    clarifications: answers,
                  })
                }
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 flex items-center gap-1.5"
              >
                <span>{isFa ? 'انتقال با پاسخ‌ها به استودیو ساخت پرامپت' : 'Send with Answers to Studio'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {visibleQuestions.length === 0 ? (
              <div className="text-xs text-slate-500">
                {isFa
                  ? 'اطلاعات اولیه برای ساخت پرامپت کافی به نظر می‌رسد.'
                  : 'Request information looks sufficient for direct prompt synthesis.'}
              </div>
            ) : (
              <div className="space-y-4">
                {visibleQuestions.map((q) => {
                  const isSkipped = Boolean(skippedIds[q.id]);
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {q.question}
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={
                              q.isRequired
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'text-slate-400'
                            }
                          >
                            {q.isRequired ? (isFa ? 'ضروری' : 'Required') : isFa ? 'اختیاری' : 'Optional'}
                          </span>
                          {!q.isRequired && (
                            <button
                              type="button"
                              onClick={() =>
                                setSkippedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                              }
                              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1"
                            >
                              <SkipForward className="w-3.5 h-3.5" />
                              <span>{isSkipped ? (isFa ? 'بازگشایی' : 'Unskip') : isFa ? 'رد کردن' : 'Skip'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-xs text-slate-500 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                        <span>{q.whyImportant}</span>
                      </div>

                      {!isSkipped && (
                        <>
                          {q.suggestedOptions && q.suggestedOptions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {q.suggestedOptions.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                                  }
                                  className={`px-2.5 py-1 rounded border text-xs transition-colors ${
                                    answers[q.id] === opt
                                      ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-300 font-medium'
                                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          )}
                          <input
                            type="text"
                            value={answers[q.id] || ''}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder={isFa ? 'پاسخ یا انتخاب خود را بنویسید...' : 'Type your answer...'}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
