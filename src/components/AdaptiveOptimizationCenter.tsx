import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  History,
  RotateCcw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ModelProfile,
  PromptEvolutionRecord,
  SavedPrompt,
  UILocale,
  WorkspaceLearningPreference,
} from '../core/types';
import { apiClient } from '../services/apiClient';

interface AdaptiveOptimizationCenterProps {
  locale: UILocale;
  models: ModelProfile[];
  prompts: SavedPrompt[];
  onRefreshParent?: () => void;
}

export const AdaptiveOptimizationCenter: React.FC<AdaptiveOptimizationCenterProps> = ({
  locale,
  models,
  prompts,
  onRefreshParent,
}) => {
  const isFa = locale === 'fa';
  const [evolutions, setEvolutions] = useState<PromptEvolutionRecord[]>([]);
  const [prefs, setPrefs] = useState<WorkspaceLearningPreference | null>(null);
  const [selectedPromptId, setSelectedPromptId] = useState('');
  const [promptTitle, setPromptTitle] = useState('');
  const [originalPrompt, setOriginalPrompt] = useState('');
  const [targetModelId, setTargetModelId] = useState('anthropic-claude');
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.getEvolutionOverview();
      setEvolutions(res.evolutions);
      setPrefs(res.learningPreference);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load evolution records');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activePrompts = prompts.filter((p) => !p.isDeleted);

  const handleSelectSaved = (id: string) => {
    setSelectedPromptId(id);
    const p = activePrompts.find((x) => x.id === id);
    if (p) {
      setPromptTitle(p.title);
      setOriginalPrompt(p.content);
      setTargetModelId(p.targetModelId);
    }
  };

  const handlePropose = async () => {
    if (!originalPrompt.trim()) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiClient.proposeEvolution({
        promptId: selectedPromptId || undefined,
        promptTitle: promptTitle || (isFa ? 'پرامپت تکاملی' : 'Evolved Prompt'),
        originalPrompt,
        targetModelId,
        feedbackNotes: feedbackNotes || undefined,
        locale,
      });
      setMsg(
        isFa
          ? 'نسخه پیشنهادی جدید تولید شد و منتظر تأیید انسانی شماست (جایگزینی خودکار انجام نشد).'
          : 'Candidate evolved prompt generated and staged for your explicit approval.'
      );
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to generate evolution candidate');
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (id: string, decision: 'approved' | 'rejected' | 'rolled_back') => {
    setBusy(true);
    try {
      await apiClient.decideEvolution(id, decision);
      await load();
      onRefreshParent?.();
    } finally {
      setBusy(false);
    }
  };

  const handleSavePrefs = async () => {
    if (!prefs) return;
    setBusy(true);
    try {
      const res = await apiClient.updateLearningPreferences({
        preferredStrategies: prefs.preferredStrategies,
        avoidPatterns: prefs.avoidPatterns,
        strictFormatPreference: prefs.strictFormatPreference,
        autoSuggestEvolution: prefs.autoSuggestEvolution,
      });
      setPrefs(res.learningPreference);
      setMsg(isFa ? 'ترجیحات یادگیری فضای کاری ذخیره شد.' : 'Workspace learning preferences saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-500" />
            <span>{isFa ? 'موتور تکامل تطبیقی پرامپت (Adaptive Evolution)' : 'Adaptive Prompt Evolution Engine'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'تشخیص ضعف‌ها -> تولید نسخه کاندیدا -> مقایسه کیفیت -> اعمال فقط پس از تأیید صریح کاربر (با امکان Rollback).'
              : 'Diagnose weaknesses, propose evolved candidate, compare Quality 3.0 scores, and apply only with explicit human approval.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={selectedPromptId}
            onChange={(e) => handleSelectSaved(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          >
            <option value="">{isFa ? 'انتخاب از کتابخانه یا متن سفارشی...' : 'Pick saved prompt or custom...'}</option>
            {activePrompts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <input
            value={promptTitle}
            onChange={(e) => setPromptTitle(e.target.value)}
            placeholder={isFa ? 'عنوان پرامپت' : 'Prompt title'}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          />
          <select
            value={targetModelId}
            onChange={(e) => setTargetModelId(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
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
          value={originalPrompt}
          onChange={(e) => setOriginalPrompt(e.target.value)}
          placeholder={isFa ? 'متن پرامپت فعلی را اینجا وارد کنید...' : 'Paste current prompt v1 here...'}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs font-mono"
        />

        <input
          value={feedbackNotes}
          onChange={(e) => setFeedbackNotes(e.target.value)}
          placeholder={
            isFa
              ? 'بازخورد تست یا مشکلات مشاهده‌شده (اختیاری، مثلاً: خروجی JSON نامعتبر می‌دهد)...'
              : 'Optional test feedback or observed failure notes...'
          }
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
        />

        {msg && <div className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="text-xs text-rose-500">{err}</div>}

        <button
          type="button"
          disabled={busy || originalPrompt.trim().length < 10}
          onClick={handlePropose}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{busy ? (isFa ? 'در حال تحلیل و تولید...' : 'Evolving...') : isFa ? 'تولید نسخه تکاملی (v2)' : 'Propose Evolved Candidate'}</span>
        </button>
      </div>

      {/* Workspace Controlled Learning Preferences */}
      {prefs && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isFa ? 'ترجیحات یادگیری کنترل‌شده فضای کاری (Workspace-Isolated)' : 'Controlled Workspace Learning Preferences'}
            </h2>
            <button
              type="button"
              onClick={handleSavePrefs}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isFa ? 'ذخیره ترجیحات' : 'Save Preferences'}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="text-slate-500">{isFa ? 'فرمت ساختاری ترجیحی' : 'Preferred Output Format'}</label>
              <select
                value={prefs.strictFormatPreference}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    strictFormatPreference: e.target.value as WorkspaceLearningPreference['strictFormatPreference'],
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2"
              >
                <option value="xml">XML Semantic Tags</option>
                <option value="markdown">Markdown Headings</option>
                <option value="json">Strict JSON Schema</option>
                <option value="auto">Auto (Target Model Native)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-500">{isFa ? 'الگوهای پرهیزشده (با ویرگول)' : 'Avoid Patterns (comma-separated)'}</label>
              <input
                value={prefs.avoidPatterns.join(', ')}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    avoidPatterns: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2"
              />
            </div>
          </div>
        </div>
      )}

      {/* Evolution Candidates List */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-400" />
          <span>{isFa ? 'تاریخچه پیشنهادهای تکامل و تأیید انسانی' : 'Evolution Proposals & Approval Queue'}</span>
        </h2>

        {evolutions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-6 text-xs text-slate-500 text-center">
            {isFa ? 'هنوز پیشنهادی ثبت نشده است.' : 'No evolution proposals yet.'}
          </div>
        ) : (
          evolutions.map((evo) => (
            <div
              key={evo.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {evo.promptTitle}
                  </div>
                  <div className="text-xs text-slate-500">
                    {evo.diagnosisSummary} · Score:{' '}
                    <span className="font-mono tabular-nums">
                      {evo.baselineScore} → {evo.candidateScore}
                    </span>{' '}
                    · Status: <span className="font-mono">{evo.status}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {evo.status === 'pending_approval' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDecision(evo.id, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isFa ? 'تأیید و اعمال' : 'Approve & Apply'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(evo.id, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{isFa ? 'رد' : 'Reject'}</span>
                      </button>
                    </>
                  )}
                  {evo.status === 'approved' && (
                    <button
                      type="button"
                      onClick={() => handleDecision(evo.id, 'rolled_back')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isFa ? 'بازگشت (Rollback)' : 'Rollback to v1'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-500 mb-1">
                    {isFa ? 'نسخه قبلی (Baseline)' : 'Original (Baseline)'}
                  </div>
                  <pre className="font-mono whitespace-pre-wrap bg-slate-50 dark:bg-[#0B0E14] p-3 rounded-lg border border-slate-200 dark:border-slate-800 max-h-48 overflow-y-auto">
                    {evo.originalPrompt}
                  </pre>
                </div>
                <div>
                  <div className="font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
                    {isFa ? 'نسخه پیشنهادی تکاملی (Candidate)' : 'Candidate Evolved Prompt'}
                  </div>
                  <pre className="font-mono whitespace-pre-wrap bg-slate-50 dark:bg-[#0B0E14] p-3 rounded-lg border border-emerald-500/40 max-h-48 overflow-y-auto">
                    {evo.candidatePrompt}
                  </pre>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
