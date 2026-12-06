import React, { useMemo, useState } from 'react';
import { computeLineDiff } from '../core/promptAnalyzer';
import { DebugIssue, DebugReport, SecurityAuditReport, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';
import {
  AlertTriangle,
  Bug,
  Check,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

interface DebuggerAndSecurityProps {
  locale: UILocale;
  initialPrompt?: string;
}

export const DebuggerAndSecurity: React.FC<DebuggerAndSecurityProps> = ({
  locale,
  initialPrompt,
}) => {
  const isFa = locale === 'fa';
  const [promptText, setPromptText] = useState(initialPrompt || '');
  const [debugReport, setDebugReport] = useState<DebugReport | null>(null);
  const [securityReport, setSecurityReport] = useState<SecurityAuditReport | null>(null);
  const [issues, setIssues] = useState<DebugIssue[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAnalyze = async (useFallback = false) => {
    if (!promptText.trim()) return;
    setErrorMsg(null);
    setIsRunning(true);
    try {
      const res = await apiClient.runDebuggerAndSecurity({
        promptText,
        locale,
        useTemplateFallback: useFallback,
      });
      setDebugReport(res.debugReport);
      setSecurityReport(res.securityReport);
      setIssues(res.debugReport.issues);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Debug analysis failed');
    } finally {
      setIsRunning(false);
    }
  };

  const setIssueStatus = (id: string, status: 'accepted' | 'rejected') => {
    setIssues((prev) => prev.map((iss) => (iss.id === id ? { ...iss, status } : iss)));
  };

  const composedAfterPrompt = useMemo(() => {
    if (!debugReport) return promptText;
    let out = promptText;
    for (const iss of issues) {
      if (iss.status === 'accepted') {
        if (iss.originalText && out.includes(iss.originalText) && !iss.revisedText.startsWith('\n')) {
          out = out.replace(iss.originalText, iss.revisedText);
        } else if (!out.includes(iss.revisedText.trim())) {
          out = `${out.trim()}\n\n${iss.revisedText.trim()}`;
        }
      }
    }
    return issues.some((i) => i.status === 'accepted') ? out : debugReport.revisedPrompt;
  }, [debugReport, issues, promptText]);

  const diffLines = useMemo(() => {
    if (!debugReport) return [];
    return computeLineDiff(promptText, composedAfterPrompt);
  }, [debugReport, promptText, composedAfterPrompt]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Bug className="w-5 h-5 text-blue-500" />
            <span>
              {isFa
                ? 'دیباگر هوشمند پرامپت و تحلیلگر امنیتی'
                : 'Prompt Debugger & Security Analyzer'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isFa
              ? 'شناسایی ۱۰ نوع خطای ساختاری، نمایش تغییرات Before/After با امکان قبول یا رد تک‌تک اصلاحات، و ممیزی ریسک‌های امنیتی.'
              : 'Detects 10 structural prompt defect categories, interactive Before/After diff fixes, and heuristic security auditing.'}
          </p>
        </div>

        <textarea
          rows={6}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder={
            isFa
              ? 'پرامپت خود را برای خطایابی ساختاری و ممیزی امنیتی وارد کنید...'
              : 'Paste any prompt here to audit structural defects and security boundaries...'
          }
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-sm font-mono"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isRunning || promptText.trim().length < 3}
            onClick={() => handleAnalyze(false)}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bug className="w-4 h-4" />}
            <span>{isFa ? 'دیباگ و ممیزی امنیتی' : 'Run Debug & Security Audit'}</span>
          </button>
          <button
            type="button"
            disabled={isRunning || promptText.trim().length < 3}
            onClick={() => handleAnalyze(true)}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isFa ? 'تحلیل سریع قطعی (آفلاین)' : 'Deterministic Quick Audit'}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
            {errorMsg}
          </div>
        )}
      </div>

      {securityReport && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              {securityReport.overallRisk === 'low' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-rose-500" />
              )}
              <span>{isFa ? 'گزارش تحلیل امنیتی پرامپت' : 'Prompt Security Audit'}</span>
            </h2>
            <span
              className={`text-xs font-bold uppercase ${
                securityReport.overallRisk === 'critical' || securityReport.overallRisk === 'high'
                  ? 'text-rose-500'
                  : securityReport.overallRisk === 'medium'
                  ? 'text-amber-500'
                  : 'text-emerald-500'
              }`}
            >
              {isFa ? 'سطح ریسک:' : 'Risk Level:'} {securityReport.overallRisk}
            </span>
          </div>

          <p className="text-[11px] text-slate-500">{securityReport.advisoryDisclaimer}</p>

          {securityReport.findings.length === 0 ? (
            <div className="text-xs text-emerald-600 dark:text-emerald-400">
              {isFa
                ? 'الگوی آشکار تزریق دستور، افشای اسرار یا PII در این متن شناسایی نشد.'
                : 'No obvious prompt injection, secret exfiltration, or PII exposure patterns found.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {securityReport.findings.map((f) => (
                <div
                  key={f.id}
                  className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-rose-600 dark:text-rose-400">
                      {f.category} ({f.severity})
                    </span>
                    <code className="text-[11px] text-slate-500">{f.matchedSnippet}</code>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200">{f.explanation}</p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {isFa ? 'راهکار:' : 'Remediation:'} {f.remediation}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {isFa ? 'توصیه‌های جداسازی مرز داده:' : 'Boundary Separation Recommendations:'}
            </div>
            <ul className="list-disc list-inside text-xs text-slate-500 space-y-0.5">
              {securityReport.boundaryRecommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {debugReport && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'ایرادهای ساختاری شناسایی‌شده' : 'Detected Structural Issues'}
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">{debugReport.summary}</span>
            </div>

            {issues.length === 0 ? (
              <div className="text-xs text-emerald-600 dark:text-emerald-400">
                {isFa ? 'ایراد ساختاری بارزی یافت نشد.' : 'No significant structural defects detected.'}
              </div>
            ) : (
              <div className="space-y-3">
                {issues.map((iss) => (
                  <div
                    key={iss.id}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                        <span>{iss.issueType}</span>
                        <span className="text-slate-400">· {iss.severity}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIssueStatus(iss.id, 'accepted')}
                          className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 ${
                            iss.status === 'accepted'
                              ? 'bg-emerald-600 text-white'
                              : 'border border-slate-200 dark:border-slate-700 hover:bg-emerald-500/10'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isFa ? 'پذیرش' : 'Accept'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIssueStatus(iss.id, 'rejected')}
                          className={`px-2.5 py-1 rounded text-xs flex items-center gap-1 ${
                            iss.status === 'rejected'
                              ? 'bg-rose-600 text-white'
                              : 'border border-slate-200 dark:border-slate-700 hover:bg-rose-500/10'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isFa ? 'رد' : 'Reject'}</span>
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{iss.reason}</p>
                    <p className="text-xs text-blue-600 dark:text-blue-400">{iss.suggestion}</p>
                    {iss.revisedText && (
                      <pre className="p-2 rounded bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-[11px] whitespace-pre-wrap">
                        {iss.revisedText}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'مقایسه قبل و بعد اصلاح (Before / After Diff)' : 'Before / After Line Diff'}
              </h3>
              <button
                type="button"
                onClick={() => setPromptText(composedAfterPrompt)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                {isFa ? 'اعمال نسخه اصلاح‌شده' : 'Apply Revised Prompt'}
              </button>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-3 font-mono text-xs space-y-0.5 max-h-80 overflow-y-auto">
              {diffLines.map((line, i) => (
                <div
                  key={i}
                  className={
                    line.type === 'added'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2'
                      : line.type === 'removed'
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 px-2 line-through'
                      : 'text-slate-600 dark:text-slate-400 px-2'
                  }
                >
                  {line.type === 'added' ? '+ ' : line.type === 'removed' ? '- ' : '  '}
                  {line.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
