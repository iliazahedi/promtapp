import React, { useState } from 'react';
import { ExpertToolId, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';
import { Copy, Loader2, Wrench } from 'lucide-react';

interface ExpertToolsProps {
  locale: UILocale;
  geminiConfigured: boolean;
}

const TOOLS: Array<{ id: ExpertToolId; fa: string; en: string; descFa: string; descEn: string }> = [
  { id: 'compressor', fa: 'A · فشرده‌ساز هوشمند (Compressor)', en: 'A · Prompt Compressor', descFa: 'کاهش توکن بدون حذف دستورالعمل‌ها', descEn: 'Shrink tokens without losing instructions' },
  { id: 'expander', fa: 'B · بسط‌دهنده پرامپت (Expander)', en: 'B · Prompt Expander', descFa: 'تکمیل جزئیات و معیارهای پرامپت ناقص', descEn: 'Expand brief drafts into full specifications' },
  { id: 'translator', fa: 'C · مترجم تخصصی پرامپت', en: 'C · Technical Translator', descFa: 'ترجمه دقیق با حفظ تگ‌ها و متغیرها', descEn: 'Translate preserving tags & {{variables}}' },
  { id: 'rewriter', fa: 'D · بازنویسی با لحن و سبک', en: 'D · Tone/Style Rewriter', descFa: 'تغییر لحن به رسمی، فنی یا آموزشی', descEn: 'Rewrite in desired voice and style' },
  { id: 'structurer', fa: 'E · ساختاردهی خودکار (Structurer)', en: 'E · Auto Structurer', descFa: 'تبدیل متن خام به بخش‌های استاندارد', descEn: 'Convert raw prose into clean sections' },
  { id: 'merger', fa: 'F · ادغام چند پرامپت (Merger)', en: 'F · Prompt Merger', descFa: 'ترکیب دو پرامپت و رفع تناقض‌ها', descEn: 'Merge two prompts resolving conflicts' },
  { id: 'splitter', fa: 'G · تفکیک به زنجیره (Splitter)', en: 'G · Prompt Splitter', descFa: 'شکستن پرامپت بزرگ به مراحل کوچک', descEn: 'Split giant prompt into modular stages' },
  { id: 'explainer', fa: 'H · مفسر بخش‌به‌بخش (Explainer)', en: 'H · Prompt Explainer', descFa: 'توضیح منطق مهندسی هر بخش پرامپت', descEn: 'Explain how each section guides the AI' },
  { id: 'from_example', fa: 'I · ساخت پرامپت از روی نمونه', en: 'I · Prompt From Example', descFa: 'مهندسی معکوس پرامپت از خروجی مطلوب', descEn: 'Reverse-engineer prompt from sample output' },
  { id: 'format_converter', fa: 'J · مبدل فرمت (MD / JSON / XML)', en: 'J · Format Converter', descFa: 'تبدیل ساختار بین Markdown، JSON و XML', descEn: 'Convert between Markdown, JSON, and XML' },
];

export const ExpertTools: React.FC<ExpertToolsProps> = ({ locale, geminiConfigured }) => {
  const isFa = locale === 'fa';
  const [selectedTool, setSelectedTool] = useState<ExpertToolId>('compressor');
  const [inputText, setInputText] = useState('');
  const [secondaryInput, setSecondaryInput] = useState('');
  const [targetFormat, setTargetFormat] = useState<'markdown' | 'json' | 'xml'>('xml');
  const [targetLanguage, setTargetLanguage] = useState<'fa' | 'en'>('en');
  const [toneOrStyle, setToneOrStyle] = useState('Executive & Concise');
  const [outputText, setOutputText] = useState('');
  const [notes, setNotes] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeMeta = TOOLS.find((t) => t.id === selectedTool)!;

  const handleRun = async () => {
    if (!inputText.trim()) return;
    setErrorMsg(null);
    setIsRunning(true);
    try {
      const res = await apiClient.runExpertTool({
        toolId: selectedTool,
        inputText,
        secondaryInput: selectedTool === 'merger' ? secondaryInput : undefined,
        targetFormat: selectedTool === 'format_converter' ? targetFormat : undefined,
        targetLanguage: selectedTool === 'translator' ? targetLanguage : undefined,
        toneOrStyle: selectedTool === 'rewriter' ? toneOrStyle : undefined,
        locale,
      });
      setOutputText(res.outputText);
      setNotes(res.notes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Tool execution failed');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 space-y-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 pb-2">
            <Wrench className="w-4 h-4 text-blue-500" />
            <span>{isFa ? 'جعبه ابزار مهندسی ۱۰گانه' : '10 Expert Prompt Tools'}</span>
          </h2>
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSelectedTool(t.id);
                setOutputText('');
                setNotes('');
              }}
              className={`w-full text-start p-2.5 rounded-lg border transition-colors ${
                selectedTool === t.id
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {isFa ? t.fa : t.en}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {isFa ? t.descFa : t.descEn}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-8 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {isFa ? activeMeta.fa : activeMeta.en}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isFa ? activeMeta.descFa : activeMeta.descEn}
            </p>
          </div>

          {selectedTool === 'format_converter' && (
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {isFa ? 'فرمت مقصد:' : 'Target Format:'}
              </label>
              <select
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value as 'markdown' | 'json' | 'xml')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              >
                <option value="xml">XML</option>
                <option value="json">JSON</option>
                <option value="markdown">Markdown</option>
              </select>
            </div>
          )}

          {selectedTool === 'translator' && (
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {isFa ? 'زبان مقصد:' : 'Target Language:'}
              </label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value as 'fa' | 'en')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              >
                <option value="en">English</option>
                <option value="fa">فارسی (Persian)</option>
              </select>
            </div>
          )}

          {selectedTool === 'rewriter' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'لحن یا سبک هدف:' : 'Target Tone or Style:'}
              </label>
              <input
                type="text"
                value={toneOrStyle}
                onChange={(e) => setToneOrStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {selectedTool === 'from_example'
                ? isFa ? 'نمونه خروجی مطلوب:' : 'Desired Output Example:'
                : selectedTool === 'merger'
                ? isFa ? 'پرامپت اول (Prompt A):' : 'Prompt A:'
                : isFa ? 'ورودی اصلی:' : 'Primary Input:'}
            </label>
            <textarea
              rows={6}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs font-mono"
            />
          </div>

          {selectedTool === 'merger' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'پرامپت دوم (Prompt B):' : 'Prompt B:'}
              </label>
              <textarea
                rows={4}
                value={secondaryInput}
                onChange={(e) => setSecondaryInput(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs font-mono"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isRunning || !geminiConfigured || inputText.trim().length < 3}
              onClick={handleRun}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
              <span>{isFa ? 'اجرای ابزار' : 'Run Expert Tool'}</span>
            </button>
            {!geminiConfigured && (
              <span className="text-xs text-amber-600 dark:text-amber-400">
                {isFa ? 'نیازمند اتصال فعال موتور AI.' : 'Requires connected AI provider.'}
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
              {errorMsg}
            </div>
          )}

          {outputText && (
            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isFa ? 'خروجی ابزار:' : 'Tool Output:'}
                </span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(outputText)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isFa ? 'کپی' : 'Copy'}</span>
                </button>
              </div>
              {notes && <p className="text-xs text-slate-500">{notes}</p>}
              <pre className="p-4 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap font-mono max-h-96 overflow-y-auto">
                {outputText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
