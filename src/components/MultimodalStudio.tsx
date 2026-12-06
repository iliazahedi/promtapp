import React, { useState } from 'react';
import { Copy, FileUp, Image as ImageIcon, Mic, Sparkles, Video } from 'lucide-react';
import {
  ModelProfile,
  MultimodalKind,
  MultimodalPromptResult,
  OutputLanguage,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';

interface MultimodalStudioProps {
  locale: UILocale;
  models: ModelProfile[];
  geminiConfigured: boolean;
  onSendToStudio: (params: { rawRequest: string; targetModelId?: string }) => void;
}

export const MultimodalStudio: React.FC<MultimodalStudioProps> = ({
  locale,
  models,
  geminiConfigured,
  onSendToStudio,
}) => {
  const isFa = locale === 'fa';
  const [kind, setKind] = useState<MultimodalKind>('image');
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('image/png');
  const [base64Data, setBase64Data] = useState<string | undefined>(undefined);
  const [textContent, setTextContent] = useState('');
  const [targetModelId, setTargetModelId] = useState('midjourney');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('en');
  const [userGoal, setUserGoal] = useState('');
  const [result, setResult] = useState<MultimodalPromptResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg(isFa ? 'حجم فایل نباید بیشتر از ۸ مگابایت باشد.' : 'File exceeds 8MB limit.');
      return;
    }
    setErrorMsg(null);
    setFileName(file.name);
    setMimeType(file.type || 'text/plain');

    if (file.type.startsWith('text/') || file.type === 'application/json' || /\.(md|txt|csv|json)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = () => {
        setTextContent(String(reader.result || ''));
        setBase64Data(undefined);
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        setBase64Data(b64);
        setTextContent('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.analyzeMultimodal({
        kind,
        fileName: fileName || 'inline-structured.txt',
        mimeType: mimeType || 'text/plain',
        base64Data,
        textContent: textContent || undefined,
        targetModelId,
        outputLanguage,
        userGoal: userGoal || undefined,
      });
      setResult(res.result);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Multimodal analysis failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-blue-500" />
            <span>{isFa ? 'استودیو مهندسی پرامپت چندرسانه‌ای (Multimodal)' : 'Multimodal Prompt Engineering Studio'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'تبدیل تصویر، ویدئو، صوت، PDF و داده‌های ساختاریافته به پرامپت مهندسی‌شده با اتصال واقعی به موتور Gemini.'
              : 'Reverse-engineer Images, Video, Audio, PDF, and Structured Data into engineered prompts via Gemini Multimodal.'}
          </p>
        </div>

        {!geminiConfigured && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
            {isFa
              ? 'موتور Gemini سرور پیکربندی نشده است؛ تحلیل واقعی رسانه نیازمند کلید معتبر سرور است و هرگز خروجی جعلی تولید نمی‌کند.'
              : 'GEMINI_API_KEY is not configured on the server; real media inspection requires an active server Gemini connection.'}
          </div>
        )}

        {/* Kind Selector */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['image', isFa ? 'تصویر به پرامپت' : 'Image-to-Prompt', <ImageIcon key="i" className="w-3.5 h-3.5" />],
              ['video', isFa ? 'ویدئو به پرامپت' : 'Video-to-Prompt', <Video key="v" className="w-3.5 h-3.5" />],
              ['audio', isFa ? 'صوت به پرامپت' : 'Audio-to-Prompt', <Mic key="a" className="w-3.5 h-3.5" />],
              ['pdf_doc', isFa ? 'PDF و اسناد' : 'PDF & Docs', <FileUp key="p" className="w-3.5 h-3.5" />],
              ['structured_data', isFa ? 'داده ساختاریافته' : 'Structured JSON/CSV', <Sparkles key="s" className="w-3.5 h-3.5" />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                kind === id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="file"
            accept="image/*,video/mp4,video/webm,audio/*,.pdf,.txt,.md,.json,.csv"
            onChange={handleFileChange}
            className="text-xs file:me-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:text-xs"
          />
          <select
            value={targetModelId}
            onChange={(e) => setTargetModelId(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                Target: {m.name}
              </option>
            ))}
          </select>
          <select
            value={outputLanguage}
            onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          >
            <option value="en">Output: English</option>
            <option value="fa">Output: Persian (فارسی)</option>
            <option value="bilingual">Output: Bilingual</option>
          </select>
        </div>

        {(kind === 'structured_data' || kind === 'pdf_doc') && (
          <textarea
            rows={4}
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
            placeholder={
              isFa
                ? 'یا متن سند / JSON / CSV را مستقیماً اینجا قرار دهید...'
                : 'Or paste document text, JSON, or CSV content directly...'
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs font-mono"
          />
        )}

        <input
          value={userGoal}
          onChange={(e) => setUserGoal(e.target.value)}
          placeholder={isFa ? 'هدف استفاده از خروجی (اختیاری)...' : 'Optional extraction goal...'}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
        />

        {errorMsg && <div className="text-xs text-rose-500">{errorMsg}</div>}

        <button
          type="button"
          disabled={busy || (!base64Data && !textContent.trim())}
          onClick={handleAnalyze}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{busy ? (isFa ? 'در حال استخراج...' : 'Extracting...') : isFa ? 'تحلیل و تولید پرامپت' : 'Analyze & Generate Prompt'}</span>
        </button>
      </div>

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <div className="text-sm font-semibold">{isFa ? 'نتیجه تحلیل چندرسانه‌ای' : 'Multimodal Extraction Result'}</div>
              <div className="text-[11px] font-mono text-slate-400">
                Engine: {result.engineModelUsed} · Mode: {result.mode}
              </div>
            </div>
            {result.generatedPrompt && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(result.generatedPrompt)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isFa ? 'کپی' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToStudio({ rawRequest: result.generatedPrompt, targetModelId })
                  }
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  {isFa ? 'ارسال به استودیو' : 'Open in Studio'}
                </button>
              </div>
            )}
          </div>

          {result.generatedPrompt && (
            <pre className="text-xs font-mono whitespace-pre-wrap bg-slate-50 dark:bg-[#0B0E14] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
              {result.generatedPrompt}
            </pre>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {Object.entries(result.extractedAnalysis)
              .filter(([, val]) => Boolean(val) && (!Array.isArray(val) || val.length > 0))
              .map(([k, val]) => (
                <div key={k} className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="font-mono text-[11px] text-slate-400">{k}</div>
                  <div className="text-slate-800 dark:text-slate-200 mt-0.5">
                    {Array.isArray(val) ? val.join(', ') : String(val)}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
