import React, { useEffect, useState } from 'react';
import {
  ModelProfile,
  TestCase,
  TestScenarioCategory,
  TestSuite,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import {
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  Plus,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';

interface TestingLabProps {
  locale: UILocale;
  models: ModelProfile[];
  geminiConfigured: boolean;
  initialPromptDraft?: string;
}

const CATEGORY_LABELS: Record<TestScenarioCategory, { fa: string; en: string }> = {
  normal: { fa: 'ورودی عادی', en: 'Normal' },
  complex: { fa: 'ورودی پیچیده', en: 'Complex' },
  incomplete: { fa: 'ورودی ناقص', en: 'Incomplete' },
  contradictory: { fa: 'ورودی متناقض', en: 'Contradictory' },
  out_of_scope: { fa: 'خارج از محدوده', en: 'Out of Scope' },
};

export const TestingLab: React.FC<TestingLabProps> = ({
  locale,
  models,
  geminiConfigured,
  initialPromptDraft,
}) => {
  const isFa = locale === 'fa';
  const [suites, setSuites] = useState<TestSuite[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [promptTemplate, setPromptTemplate] = useState('');
  const [targetModelId, setTargetModelId] = useState('anthropic-claude');
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSuites = async () => {
    try {
      const res = await apiClient.getTestSuites();
      setSuites(res.suites);
      if (res.suites.length > 0 && !selectedId) {
        selectSuite(res.suites[0]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load suites');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSuites();
  }, []);

  useEffect(() => {
    if (initialPromptDraft && initialPromptDraft.trim()) {
      setSelectedId('');
      setTitle(isFa ? 'مجموعه تست پرامپت جدید' : 'New Prompt Test Suite');
      setPromptTemplate(initialPromptDraft);
      setTestCases([
        {
          id: `tc_${Date.now()}_1`,
          name: isFa ? 'سناریوی عادی' : 'Normal Case',
          category: 'normal',
          input: 'Provide a sample standard user input.',
          expectedCriteria: 'Follows structure, fulfills objective cleanly without hallucinations.',
          expectedFormat: 'markdown',
        },
      ]);
    }
  }, [initialPromptDraft]);

  const selectSuite = (s: TestSuite) => {
    setSelectedId(s.id);
    setTitle(s.title);
    setPromptTemplate(s.promptTemplate);
    setTargetModelId(s.targetModelId);
    setTestCases(s.testCases);
  };

  const handleNewSuite = () => {
    setSelectedId('');
    setTitle(isFa ? 'مجموعه تست جدید' : 'Untitled Test Suite');
    setPromptTemplate('');
    setTestCases([
      {
        id: `tc_${Date.now()}`,
        name: isFa ? 'سناریوی عادی' : 'Standard Input',
        category: 'normal',
        input: '',
        expectedCriteria: '',
        expectedFormat: 'markdown',
      },
    ]);
  };

  const addCase = () => {
    setTestCases((prev) => [
      ...prev,
      {
        id: `tc_${Date.now()}_${prev.length}`,
        name: isFa ? `سناریوی ${prev.length + 1}` : `Case ${prev.length + 1}`,
        category: 'complex',
        input: '',
        expectedCriteria: '',
        expectedFormat: 'markdown',
      },
    ]);
  };

  const updateCase = (idx: number, patch: Partial<TestCase>) => {
    setTestCases((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const removeCase = (idx: number) => {
    if (testCases.length <= 1) return;
    setTestCases((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsSaving(true);
    try {
      const res = await apiClient.saveTestSuite({
        id: selectedId || undefined,
        title,
        promptTemplate,
        targetModelId,
        testCases,
      });
      await loadSuites();
      selectSuite(res.suite);
      setStatusMsg(isFa ? 'مجموعه تست ذخیره شد.' : 'Test suite saved.');
      return res.suite;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleRun = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsRunning(true);
    try {
      const saved = await handleSave();
      const targetId = saved?.id || selectedId;
      if (!targetId) return;
      const res = await apiClient.runTestSuite(targetId, locale);
      setSuites((prev) => prev.map((s) => (s.id === res.suite.id ? res.suite : s)));
      selectSuite(res.suite);
      setStatusMsg(
        isFa
          ? `تست‌ها اجرا شدند (نرخ موفقیت: ${res.suite.passRate}%).`
          : `Tests completed (Pass Rate: ${res.suite.passRate}%).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Test run failed');
    } finally {
      setIsRunning(false);
    }
  };

  const activeSuite = suites.find((s) => s.id === selectedId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Saved Test Suites */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-blue-500" />
              <span>{isFa ? 'مجموعه‌های تست' : 'Test Suites'}</span>
            </h2>
            <button
              type="button"
              onClick={handleNewSuite}
              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'جدید' : 'New'}</span>
            </button>
          </div>

          {isLoading ? (
            <div className="text-xs text-slate-400">{isFa ? 'در حال بارگذاری...' : 'Loading...'}</div>
          ) : (
            <div className="space-y-2">
              {suites.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectSuite(s)}
                  className={`w-full text-start p-3 rounded-lg border transition-colors ${
                    selectedId === s.id
                      ? 'border-blue-500 bg-blue-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {s.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {s.testCases.length} {isFa ? 'سناریو' : 'cases'} · {isFa ? 'موفقیت:' : 'Pass:'} {s.passRate}%
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Builder & Results */}
      <div className="lg:col-span-8 space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'عنوان مجموعه تست' : 'Suite Title'}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'مدل مرجع' : 'Target Model'}
              </label>
              <select
                value={targetModelId}
                onChange={(e) => setTargetModelId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isFa ? 'متن پرامپت تحت آزمون' : 'Prompt Under Test'}
            </label>
            <textarea
              rows={5}
              value={promptTemplate}
              onChange={(e) => setPromptTemplate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isFa ? 'سناریوهای تست (Test Cases)' : 'Test Cases'}
              </h3>
              <button
                type="button"
                onClick={addCase}
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isFa ? 'افزودن سناریو' : 'Add Case'}</span>
              </button>
            </div>

            {testCases.map((tc, idx) => (
              <div
                key={tc.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={tc.name}
                    onChange={(e) => updateCase(idx, { name: e.target.value })}
                    placeholder={isFa ? 'نام سناریو' : 'Case name'}
                    className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={tc.category}
                    onChange={(e) =>
                      updateCase(idx, { category: e.target.value as TestScenarioCategory })
                    }
                    className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  >
                    {(Object.keys(CATEGORY_LABELS) as TestScenarioCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {isFa ? CATEGORY_LABELS[cat].fa : CATEGORY_LABELS[cat].en}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <select
                      value={tc.expectedFormat || 'markdown'}
                      onChange={(e) =>
                        updateCase(idx, {
                          expectedFormat: e.target.value as TestCase['expectedFormat'],
                        })
                      }
                      className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                    >
                      <option value="markdown">Markdown</option>
                      <option value="json">JSON</option>
                      <option value="xml">XML</option>
                      <option value="text">Text</option>
                    </select>
                    {testCases.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeCase(idx)}
                        className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded"
                        aria-label="Remove test case"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <textarea
                    rows={2}
                    value={tc.input}
                    onChange={(e) => updateCase(idx, { input: e.target.value })}
                    placeholder={isFa ? 'ورودی تست...' : 'Test input...'}
                    className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={tc.expectedCriteria}
                    onChange={(e) => updateCase(idx, { expectedCriteria: e.target.value })}
                    placeholder={isFa ? 'معیار قبولی مورد انتظار...' : 'Expected acceptance criteria...'}
                    className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isFa ? 'ذخیره مجموعه' : 'Save Suite'}</span>
            </button>
            <button
              type="button"
              disabled={isRunning || !geminiConfigured}
              onClick={handleRun}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5"
            >
              {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{isFa ? 'اجرای زنده تست‌ها با روبریک' : 'Run Live Rubric Evaluation'}</span>
            </button>
            {!geminiConfigured && (
              <span className="text-xs text-amber-600 dark:text-amber-400">
                {isFa
                  ? 'اجرای زنده نیازمند اتصال فعال موتور Gemini در سرور است.'
                  : 'Live test execution requires an active server AI provider.'}
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300">
              {statusMsg}
            </div>
          )}
        </div>

        {/* Last Run Results */}
        {activeSuite && activeSuite.lastRunResults.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'گزارش نتایج اجرا' : 'Execution & Rubric Report'}
              </h3>
              <span className="text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                {isFa ? `نرخ قبولی: ${activeSuite.passRate}%` : `Pass Rate: ${activeSuite.passRate}%`}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {isFa
                ? 'توجه: بررسی فرمت (JSON/XML) قطعی است، اما امتیاز روبریک (۰–۱۰۰) یک ارزیابی خودکار کمکی با مدل زبان است.'
                : 'Note: Format compliance is checked deterministically; rubric score (0–100) is an automated LLM evaluation.'}
            </p>

            <div className="space-y-3">
              {activeSuite.lastRunResults.map((r) => (
                <div
                  key={r.testCaseId}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {r.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500" />
                      )}
                      <span>{r.testName}</span>
                    </div>
                    <span className="text-xs tabular-nums text-slate-500">
                      {isFa ? 'امتیاز روبریک:' : 'Rubric:'} {r.rubricScore}/100 ·{' '}
                      {r.formatCompliant
                        ? isFa ? 'فرمت معتبر' : 'Format OK'
                        : isFa ? 'خطای فرمت' : 'Format Failed'}
                    </span>
                  </div>
                  {!r.passed && r.failureReason && (
                    <div className="text-xs text-rose-600 dark:text-rose-400">
                      {isFa ? 'دلیل خطا:' : 'Failure:'} {r.failureReason}
                    </div>
                  )}
                  {r.improvementSuggestion && (
                    <div className="text-xs text-amber-700 dark:text-amber-300">
                      {isFa ? 'پیشنهاد اصلاح:' : 'Suggestion:'} {r.improvementSuggestion}
                    </div>
                  )}
                  <details className="text-xs">
                    <summary className="cursor-pointer text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                      {isFa ? 'مشاهده خروجی واقعی مدل' : 'Inspect Actual Model Output'}
                    </summary>
                    <pre className="mt-2 p-3 rounded bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 whitespace-pre-wrap text-[11px] max-h-60 overflow-y-auto">
                      {r.actualOutput}
                    </pre>
                  </details>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
