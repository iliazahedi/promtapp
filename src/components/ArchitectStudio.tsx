import React, { useEffect, useMemo, useState } from 'react';
import {
  ACTIVITY_LABELS,
  getUI,
  QUALITY_TIER_LABELS,
  SAMPLE_REQUESTS,
  STRATEGY_LABELS,
  TRANSFORM_ACTION_LABELS,
} from '../core/i18n';
import {
  BUILT_IN_CATEGORIES,
  findModelProfile,
  MODEL_CATEGORY_META,
} from '../core/modelsRegistry';
import { analyzePromptQuality, parsePromptSections } from '../core/promptAnalyzer';
import {
  ActivityFormDetails,
  ModelCategory,
  ModelProfile,
  OutputLanguage,
  PromptGenerationResult,
  PromptQualityTier,
  RequestAnalysis,
  SavedPrompt,
  TaskActivityType,
  TransformAction,
  UILocale,
  WorkspaceContextItem,
} from '../core/types';
import { apiClient, ApiError } from '../services/apiClient';
import { DynamicActivityForm } from './DynamicActivityForm';
import { QualityReportPanel } from './QualityReportPanel';
import {
  AlertCircle,
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  Bug,
  Check,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Database,
  Download,
  Edit3,
  FileCode2,
  FileJson,
  FlaskConical,
  HelpCircle,
  Loader2,
  Search,
  Sparkles,
  UserCheck,
  Wand2,
} from 'lucide-react';

export interface StudioSeedPayload {
  seedId: number;
  rawRequest: string;
  targetModelId?: string;
  activityType?: TaskActivityType;
  clarifications?: Record<string, string>;
}

interface ArchitectStudioProps {
  locale: UILocale;
  models: ModelProfile[];
  recentPrompts: SavedPrompt[];
  categories: string[];
  geminiConfigured: boolean;
  onPromptSaved: () => void;
  onSendToPlayground: (promptText: string) => void;
  onSendToTesting?: (promptText: string, modelId: string) => void;
  onSendToDebugger?: (promptText: string) => void;
  activeContexts?: WorkspaceContextItem[];
  studioSeed?: StudioSeedPayload | null;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ArchitectStudio: React.FC<ArchitectStudioProps> = ({
  locale,
  models,
  recentPrompts,
  categories,
  geminiConfigured,
  onPromptSaved,
  onSendToPlayground,
  onSendToTesting,
  onSendToDebugger,
  activeContexts = [],
  studioSeed,
}) => {
  const ui = getUI(locale);
  const isFa = locale === 'fa';

  const [rawRequest, setRawRequest] = useState('');
  const [targetModelId, setTargetModelId] = useState('anthropic-claude');
  const [activityType, setActivityType] = useState<TaskActivityType>('software_dev');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('fa');
  const [qualityTier, setQualityTier] = useState<PromptQualityTier>('professional');
  const [multiVersion, setMultiVersion] = useState(false);
  const [applyPersonalProfile, setApplyPersonalProfile] = useState(true);
  const [selectedContextIds, setSelectedContextIds] = useState<string[]>(() =>
    activeContexts.filter((c) => c.isActive).map((c) => c.id)
  );
  const [showContextPicker, setShowContextPicker] = useState(false);

  const [showDetailsForm, setShowDetailsForm] = useState(false);
  const [details, setDetails] = useState<ActivityFormDetails>({});
  const [clarifications, setClarifications] = useState<Record<string, string>>({});

  const [analysis, setAnalysis] = useState<RequestAnalysis | null>(null);
  const [analysisMode, setAnalysisMode] = useState<'ai-engine' | 'template-limited' | null>(null);
  const [result, setResult] = useState<PromptGenerationResult | null>(null);
  const [activeVariantIdx, setActiveVariantIdx] = useState(0);
  const [compareVariantsMode, setCompareVariantsMode] = useState(false);

  const [editedPrompts, setEditedPrompts] = useState<Record<number, string>>({});
  const [isEditing, setIsEditing] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isTransforming, setIsTransforming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCanFallback, setErrorCanFallback] = useState(false);

  const [copied, setCopied] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveCategory, setSaveCategory] = useState(categories[0] || BUILT_IN_CATEGORIES[0]);
  const [saveTags, setSaveTags] = useState('');
  const [showSaveDrawer, setShowSaveDrawer] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [rewriteModelId, setRewriteModelId] = useState('openai-chatgpt');
  const [constraintInput, setConstraintInput] = useState('');
  const [explanationText, setExplanationText] = useState<string | null>(null);

  useEffect(() => {
    setSelectedContextIds(activeContexts.filter((c) => c.isActive).map((c) => c.id));
  }, [activeContexts]);

  useEffect(() => {
    if (!studioSeed) return;
    setRawRequest(studioSeed.rawRequest);
    if (studioSeed.targetModelId) setTargetModelId(studioSeed.targetModelId);
    if (studioSeed.activityType) setActivityType(studioSeed.activityType);
    if (studioSeed.clarifications) setClarifications(studioSeed.clarifications);
    setAnalysis(null);
    setResult(null);
    setErrorMsg(null);
  }, [studioSeed?.seedId]);

  const selectedModel = useMemo(
    () => findModelProfile(targetModelId, models),
    [targetModelId, models]
  );

  const groupedModels = useMemo(() => {
    const groups: Record<ModelCategory, ModelProfile[]> = {
      text_reasoning: [],
      image_generation: [],
      video_generation: [],
      audio_music: [],
      coding_dev: [],
    };
    for (const m of models) {
      groups[m.category]?.push(m);
    }
    return groups;
  }, [models]);

  const activeVariant = result?.variants[activeVariantIdx] || null;
  const currentPromptText = activeVariant
    ? editedPrompts[activeVariantIdx] ?? activeVariant.fullPrompt
    : '';

  const liveQualityReport = useMemo(() => {
    if (!activeVariant) return null;
    if (editedPrompts[activeVariantIdx] === undefined) {
      return activeVariant.qualityReport;
    }
    return analyzePromptQuality(
      currentPromptText,
      selectedModel,
      activityType,
      outputLanguage === 'en' ? 'en' : 'fa'
    );
  }, [activeVariant, editedPrompts, activeVariantIdx, currentPromptText, selectedModel, activityType, outputLanguage]);

  const liveSections = useMemo(() => {
    if (!activeVariant) return [];
    if (editedPrompts[activeVariantIdx] === undefined && activeVariant.sections.length > 0) {
      return activeVariant.sections;
    }
    return parsePromptSections(currentPromptText);
  }, [activeVariant, editedPrompts, activeVariantIdx, currentPromptText]);

  const handleAnalyze = async (forceTemplate = false) => {
    if (!rawRequest.trim()) {
      setErrorMsg(
        isFa ? 'لطفاً ابتدا درخواست یا هدف خود را وارد کنید.' : 'Please enter your request first.'
      );
      return;
    }
    setErrorMsg(null);
    setErrorCanFallback(false);
    setIsAnalyzing(true);
    try {
      const res = await apiClient.analyzeRequest({
        rawRequest: rawRequest.trim(),
        targetModelId,
        activityType,
        outputLanguage,
        details,
        useTemplateFallback: forceTemplate,
      });
      setAnalysis(res.analysis);
      setAnalysisMode(res.mode);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed');
      setErrorCanFallback(Boolean(apiErr && (apiErr.status === 503 || apiErr.status === 429 || apiErr.status === 403)));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async (forceTemplate = false) => {
    if (!rawRequest.trim()) {
      setErrorMsg(
        isFa ? 'لطفاً ابتدا درخواست یا هدف خود را وارد کنید.' : 'Please enter your request first.'
      );
      return;
    }
    setErrorMsg(null);
    setErrorCanFallback(false);
    setIsGenerating(true);
    setExplanationText(null);
    try {
      const res = await apiClient.generatePrompt({
        rawRequest: rawRequest.trim(),
        targetModelId,
        activityType,
        qualityTier,
        outputLanguage,
        details,
        multiVersion,
        clarifications,
        existingAnalysis: analysis || undefined,
        useTemplateFallback: forceTemplate,
        contextIds: selectedContextIds,
        applyPersonalProfile,
      });
      setResult(res);
      setAnalysis(res.analysis);
      setAnalysisMode(res.mode);
      setActiveVariantIdx(0);
      setEditedPrompts({});
      setIsEditing(false);
      setSaveTitle(rawRequest.trim().slice(0, 65));
      setSaveSuccess(false);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrorMsg(err instanceof Error ? err.message : 'Generation failed');
      setErrorCanFallback(Boolean(apiErr && (apiErr.status === 503 || apiErr.status === 429 || apiErr.status === 403)));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTransform = async (action: TransformAction) => {
    if (!currentPromptText.trim()) return;
    setIsTransforming(true);
    setErrorMsg(null);
    try {
      const targetForTransform =
        action === 'rewrite_for_model' ? rewriteModelId : targetModelId;
      const res = await apiClient.transformPrompt({
        promptText: currentPromptText,
        action,
        targetModelId: targetForTransform,
        extraInstruction: action === 'add_constraints' ? constraintInput : undefined,
        locale: isFa ? 'fa' : 'en',
      });
      if (action === 'explain_prompt') {
        setExplanationText(res.resultText);
      } else {
        setEditedPrompts((prev) => ({ ...prev, [activeVariantIdx]: res.resultText }));
        if (action === 'rewrite_for_model') {
          setTargetModelId(rewriteModelId);
        }
        if (res.explanation) setExplanationText(res.explanation);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Transformation failed');
    } finally {
      setIsTransforming(false);
    }
  };

  const handleSaveToLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPromptText.trim()) return;
    try {
      await apiClient.savePrompt({
        title: saveTitle.trim() || rawRequest.trim().slice(0, 60) || 'Untitled Prompt',
        rawRequest: rawRequest.trim(),
        content: currentPromptText,
        targetModelId,
        activityType,
        category: saveCategory,
        qualityTier,
        outputLanguage,
        tags: saveTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        changeNote: `Generated for ${selectedModel.name}`,
      });
      setSaveSuccess(true);
      setShowSaveDrawer(false);
      onPromptSaved();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleCopy = async () => {
    if (!currentPromptText) return;
    await navigator.clipboard.writeText(currentPromptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const loadSample = (idx: number) => {
    const sample = SAMPLE_REQUESTS[idx];
    if (!sample) return;
    setRawRequest(isFa ? sample.requestFa : sample.requestEn);
    setTargetModelId(sample.modelId);
    setActivityType(sample.activity);
    setAnalysis(null);
    setResult(null);
    setErrorMsg(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleGenerate(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Main Composer Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 sm:p-6 space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            {ui.hero.headline}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {ui.hero.subhead}
          </p>
        </div>

        {/* Sample Prompts + Recent Prompts Quick Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-slate-500 dark:text-slate-400">
            {ui.hero.samplesTitle}:
          </span>
          {SAMPLE_REQUESTS.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => loadSample(idx)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B0E14] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
            >
              {isFa ? s.titleFa : s.titleEn}
            </button>
          ))}
        </div>

        {/* Primary Textarea */}
        <div className="space-y-2">
          <label
            htmlFor="raw_request_input"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            {ui.hero.inputLabel}
          </label>
          <textarea
            id="raw_request_input"
            rows={4}
            value={rawRequest}
            onChange={(e) => setRawRequest(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={ui.hero.inputPlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-4 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              {isFa
                ? 'نکته: کلید ترکیبی Ctrl+Enter برای تولید سریع پرامپت'
                : 'Tip: Press Ctrl+Enter to generate'}
            </span>
            <span className="font-mono tabular-nums">{rawRequest.length} chars</span>
          </div>
        </div>

        {/* Core Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="target_model_select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {ui.hero.targetModel}
            </label>
            <select
              id="target_model_select"
              value={targetModelId}
              onChange={(e) => setTargetModelId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              {(Object.keys(groupedModels) as ModelCategory[]).map((cat) => {
                const list = groupedModels[cat];
                if (!list.length) return null;
                const meta = MODEL_CATEGORY_META[cat];
                return (
                  <optgroup
                    key={cat}
                    label={`${meta.code}. ${isFa ? meta.labelFa : meta.labelEn}`}
                  >
                    {list.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="activity_type_select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {ui.hero.activityType}
            </label>
            <select
              id="activity_type_select"
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as TaskActivityType)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              {(Object.keys(ACTIVITY_LABELS) as TaskActivityType[]).map((key) => (
                <option key={key} value={key}>
                  {isFa ? ACTIVITY_LABELS[key].fa : ACTIVITY_LABELS[key].en}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="output_lang_select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {ui.hero.outputLanguage}
            </label>
            <select
              id="output_lang_select"
              value={outputLanguage}
              onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="fa">{isFa ? 'فارسی (Persian)' : 'Persian (Farsi)'}</option>
              <option value="en">{isFa ? 'انگلیسی (English)' : 'English'}</option>
              <option value="bilingual">{isFa ? 'دوزبانه (انگلیسی + فارسی)' : 'Bilingual (EN + FA)'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {ui.hero.qualityTier}
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-700/80">
              {(['quick', 'professional', 'expert'] as PromptQualityTier[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setQualityTier(t)}
                  title={isFa ? QUALITY_TIER_LABELS[t].descFa : QUALITY_TIER_LABELS[t].descEn}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    qualityTier === t
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t === 'quick'
                    ? isFa
                      ? 'سریع'
                      : 'Quick'
                    : t === 'professional'
                    ? isFa
                      ? 'حرفه‌ای'
                      : 'Pro'
                    : isFa
                    ? 'تخصصی'
                    : 'Expert'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Target Model Info Strip (Clean unboxed metadata) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {selectedModel.name}
          </span>
          <span aria-hidden="true">·</span>
          <span>{selectedModel.vendor}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-xl">{selectedModel.recommendedFormat}</span>
        </div>

        {/* Collapsible Dynamic Activity Form */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setShowDetailsForm(!showDetailsForm)}
            aria-expanded={showDetailsForm}
            className="flex items-center justify-between w-full text-start py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            <span>
              {ui.hero.dynamicFormToggle}{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">
                — {ui.hero.dynamicFormHint}
              </span>
            </span>
            {showDetailsForm ? (
              <ChevronUp className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" />
            )}
          </button>

          {showDetailsForm && (
            <DynamicActivityForm
              activityType={activityType}
              details={details}
              onChange={setDetails}
              locale={locale}
            />
          )}
        </div>

        {/* Context Library & Personal Profile Injection Bar */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyPersonalProfile}
                  onChange={(e) => setApplyPersonalProfile(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                />
                <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                <span>
                  {isFa ? 'اعمال پروفایل شخصی هوش مصنوعی' : 'Apply Personal AI Profile'}
                </span>
              </label>

              {activeContexts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowContextPicker(!showContextPicker)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>
                    {isFa
                      ? `کانتکست پروژه (${selectedContextIds.length}/${activeContexts.length})`
                      : `Project Context (${selectedContextIds.length}/${activeContexts.length})`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {showContextPicker && activeContexts.length > 0 && (
            <div className="flex flex-wrap gap-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
              {activeContexts.map((ctx) => {
                const checked = selectedContextIds.includes(ctx.id);
                return (
                  <label
                    key={ctx.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedContextIds((prev) =>
                          prev.includes(ctx.id)
                            ? prev.filter((id) => id !== ctx.id)
                            : [...prev, ctx.id]
                        )
                      }
                      className="sr-only"
                    />
                    <span>{ctx.title}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={multiVersion}
              onChange={(e) => setMultiVersion(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
            />
            <span>{ui.hero.multiVersion}</span>
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleAnalyze(false)}
              disabled={isAnalyzing || isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isAnalyzing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>{ui.hero.analyzeFirst}</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerate(false)}
              disabled={isGenerating || isAnalyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{ui.hero.generateBtn}</span>
            </button>
          </div>
        </div>

        {/* Transparent Status / Error Display */}
        {!geminiConfigured && !errorMsg && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              {isFa
                ? 'موتور هوشمند سرور متصل نیست؛ تولید پرامپت به‌صورت شفاف در حالت محدود مبتنی بر قالب (Template Mode) انجام می‌شود.'
                : 'Server AI engine is currently unconfigured; generations will run transparently in Limited Structural Template Mode.'}
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            {errorCanFallback && (
              <button
                type="button"
                onClick={() => handleGenerate(true)}
                className="px-3 py-1.5 rounded-md bg-rose-700 text-white font-medium hover:bg-rose-800 whitespace-nowrap"
              >
                {isFa ? 'تولید با حالت قالب محدود' : 'Run Limited Template Mode'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Step 1 & 2: Semantic Analysis & Clarification Questions */}
      {analysis && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isFa ? 'تحلیل معنایی درخواست و شناسایی ابهام‌ها' : 'Request Analysis & Gap Detection'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isFa ? 'سطح ابهام:' : 'Ambiguity:'}{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {analysis.ambiguityLevel}
                </span>
                {' · '}
                {analysisMode === 'template-limited'
                  ? isFa
                    ? 'حالت محدود قالب'
                    : 'Template Mode'
                  : isFa
                  ? 'موتور تحلیل هوشمند'
                  : 'AI Engine'}
              </p>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isFa ? 'استراتژی‌های منتخب: ' : 'Selected Strategies: '}
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                {analysis.recommendedStrategies
                  .map((s) => (isFa ? STRATEGY_LABELS[s]?.fa || s : STRATEGY_LABELS[s]?.en || s))
                  .join(' · ')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                {isFa ? 'هدف استخراج‌شده' : 'Extracted Objective'}
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                {analysis.mainObjective}
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                {isFa ? 'خروجی مورد انتظار' : 'Expected Output'}
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                {analysis.expectedOutput}
              </p>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                {isFa ? 'فرضیات منطقی سیستم' : 'Stated Assumptions'}
              </div>
              <ul className="text-slate-600 dark:text-slate-400 space-y-1">
                {analysis.assumptions.map((a, i) => (
                  <li key={i}>· {a}</li>
                ))}
              </ul>
            </div>
          </div>

          {analysis.clarificationQuestions.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <HelpCircle className="w-4 h-4" />
                  <span>
                    {isFa
                      ? 'سؤال‌های ضروری برای بالا بردن دقت (پاسخ اختیاری است؛ می‌توانید مستقیم ادامه دهید)'
                      : 'Essential Clarification Questions (Optional — you can also proceed directly)'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis.clarificationQuestions.map((q) => (
                  <div key={q.id} className="space-y-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
                    <label
                      htmlFor={`clarify_${q.id}`}
                      className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {q.question}
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {q.whyImportant}
                    </p>
                    {q.suggestedOptions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {q.suggestedOptions.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setClarifications((prev) => ({ ...prev, [q.id]: opt }))
                            }
                            className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                              clarifications[q.id] === opt
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                    <input
                      id={`clarify_${q.id}`}
                      type="text"
                      value={clarifications[q.id] || ''}
                      onChange={(e) =>
                        setClarifications((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder={isFa ? 'پاسخ دلخواه خود را بنویسید...' : 'Type your answer...'}
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleGenerate(analysisMode === 'template-limited')}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isFa ? 'اعمال پاسخ‌ها و تولید پرامپت' : 'Apply Answers & Generate Prompt'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Result Workspace */}
      {result && activeVariant && (
        <section className="space-y-5">
          {result.warnings.length > 0 && (
            <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200 space-y-1">
              {result.warnings.map((w, i) => (
                <div key={i} className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Output Header + Multi-Version Switcher */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                    {isFa ? 'پرامپت مهندسی‌شده نهایی' : 'Engineered Prompt Output'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedModel.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {result.mode === 'ai-engine'
                      ? `Engine: ${result.engineModelUsed}`
                      : 'Template Mode'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeVariant.adaptationNotes}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {result.variants.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setCompareVariantsMode(!compareVariantsMode)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      compareVariantsMode
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>{isFa ? 'مقایسه نسخه‌ها' : 'Compare Versions'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsEditing(!isEditing)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isEditing ? ui.common.doneEditing : ui.common.edit}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? ui.common.copied : ui.common.copy}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSaveDrawer(!showSaveDrawer)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  {saveSuccess ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                  <span>{saveSuccess ? ui.common.saved : ui.common.save}</span>
                </button>
              </div>
            </div>

            {/* Variant Selector Tabs */}
            {result.variants.length > 1 && !compareVariantsMode && (
              <div className="flex flex-wrap items-center gap-2">
                {result.variants.map((v, idx) => (
                  <button
                    key={v.tier}
                    type="button"
                    onClick={() => setActiveVariantIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      activeVariantIdx === idx
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {v.label} ({v.qualityReport.overallScore}/100)
                  </button>
                ))}
              </div>
            )}

            {/* Save to Library Inline Form */}
            {showSaveDrawer && (
              <form
                onSubmit={handleSaveToLibrary}
                className="p-4 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
              >
                <div className="space-y-1">
                  <label htmlFor="save_prompt_title" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isFa ? 'عنوان پرامپت' : 'Prompt Title'}
                  </label>
                  <input
                    id="save_prompt_title"
                    type="text"
                    required
                    value={saveTitle}
                    onChange={(e) => setSaveTitle(e.target.value)}
                    className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="save_prompt_category" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isFa ? 'دسته‌بندی' : 'Category'}
                  </label>
                  <select
                    id="save_prompt_category"
                    value={saveCategory}
                    onChange={(e) => setSaveCategory(e.target.value)}
                    className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="save_prompt_tags" className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isFa ? 'برچسب‌ها (با کاما)' : 'Tags (comma-separated)'}
                  </label>
                  <input
                    id="save_prompt_tags"
                    type="text"
                    value={saveTags}
                    onChange={(e) => setSaveTags(e.target.value)}
                    placeholder="architecture, claude"
                    className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                >
                  {isFa ? 'تایید و ذخیره' : 'Confirm Save'}
                </button>
              </form>
            )}

            {/* Side-by-Side Comparison OR Sectioned/Editable View */}
            {compareVariantsMode && result.variants.length > 1 ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {result.variants.map((v, idx) => (
                  <div
                    key={v.tier}
                    className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B0E14] p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {v.label}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                          {v.qualityReport.overallScore}/100
                        </span>
                      </div>
                      <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-300 max-h-96 overflow-y-auto">
                        {v.fullPrompt}
                      </pre>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveVariantIdx(idx);
                        setCompareVariantsMode(false);
                      }}
                      className="w-full py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      {isFa ? 'انتخاب این نسخه' : 'Select This Variant'}
                    </button>
                  </div>
                ))}
              </div>
            ) : isEditing ? (
              <textarea
                rows={14}
                aria-label={isFa ? 'ویرایشگر مستقیم پرامپت' : 'Direct Prompt Editor'}
                value={currentPromptText}
                onChange={(e) =>
                  setEditedPrompts((prev) => ({ ...prev, [activeVariantIdx]: e.target.value }))
                }
                className="w-full rounded-xl border border-blue-500/50 bg-slate-50 dark:bg-[#0B0E14] p-4 text-xs sm:text-sm font-mono leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            ) : (
              <div className="space-y-3">
                {liveSections.map((sec, idx) => (
                  <div
                    key={`${sec.key}_${idx}`}
                    className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0E14] p-4 space-y-2"
                  >
                    <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {sec.title}
                    </div>
                    <pre className="text-xs sm:text-[13px] font-mono whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto">
                      {sec.content}
                    </pre>
                  </div>
                ))}
              </div>
            )}

            {/* Export & Playground Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerDownload('prompt.txt', currentPromptText, 'text/plain')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{ui.common.downloadTxt}</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload('prompt.md', currentPromptText, 'text/markdown')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>{ui.common.downloadMd}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      'prompt-bundle.json',
                      JSON.stringify(
                        {
                          targetModelId,
                          activityType,
                          qualityTier,
                          prompt: currentPromptText,
                          sections: liveSections,
                          qualityReport: liveQualityReport,
                        },
                        null,
                        2
                      ),
                      'application/json'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>{ui.common.downloadJson}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onSendToDebugger && (
                  <button
                    type="button"
                    onClick={() => onSendToDebugger(currentPromptText)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Bug className="w-3.5 h-3.5" />
                    <span>{isFa ? 'دیباگ و امنیت' : 'Debug & Audit'}</span>
                  </button>
                )}
                {onSendToTesting && (
                  <button
                    type="button"
                    onClick={() => onSendToTesting(currentPromptText, targetModelId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>{isFa ? 'ارسال به تست' : 'Send to Testing Lab'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSendToPlayground(currentPromptText)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{isFa ? 'اجرا و تست در آزمایشگاه' : 'Test in Playground'}</span>
                </button>
              </div>
            </div>

            {/* Post-Generation Intelligent Transformations */}
            {geminiConfigured && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isFa ? 'ابزارهای تبدیل و تطبیق سریع' : 'Post-Generation Transformations'}
                  </span>
                  {isTransforming && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{ui.common.loading}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      'translate_fa',
                      'translate_en',
                      'tone_formal',
                      'tone_concise',
                      'increase_detail',
                      'shorten',
                      'convert_to_template',
                      'explain_prompt',
                    ] as TransformAction[]
                  ).map((act) => (
                    <button
                      key={act}
                      type="button"
                      disabled={isTransforming}
                      onClick={() => handleTransform(act)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B0E14] text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {isFa ? TRANSFORM_ACTION_LABELS[act].fa : TRANSFORM_ACTION_LABELS[act].en}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={isFa ? 'انتخاب مدل برای بازنویسی' : 'Select model to rewrite for'}
                      value={rewriteModelId}
                      onChange={(e) => setRewriteModelId(e.target.value)}
                      className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isTransforming}
                      onClick={() => handleTransform('rewrite_for_model')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{isFa ? 'بازنویسی برای این مدل' : 'Adapt to Model'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={constraintInput}
                      onChange={(e) => setConstraintInput(e.target.value)}
                      placeholder={
                        isFa ? 'محدودیت جدید بنویسید (مثلاً بدون وابستگی خارجی)...' : 'Add new constraint...'
                      }
                      className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={isTransforming || !constraintInput.trim()}
                      onClick={() => handleTransform('add_constraints')}
                      className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      {isFa ? 'افزودن محدودیت' : 'Add Constraint'}
                    </button>
                  </div>
                </div>

                {explanationText && (
                  <div className="p-3.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-800/50 text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {explanationText}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quality Analyzer */}
          {liveQualityReport && (
            <QualityReportPanel report={liveQualityReport} locale={locale} />
          )}
        </section>
      )}

      {/* Recent Prompts Quick Access */}
      {recentPrompts.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {ui.hero.recentTitle}
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentPrompts.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {p.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {findModelProfile(p.targetModelId, models).name} · {p.category} ·{' '}
                    <span className="font-mono tabular-nums">
                      {p.qualityReport.overallScore}/100
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRawRequest(p.rawRequest || p.title);
                    setTargetModelId(p.targetModelId);
                    setActivityType(p.activityType);
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap"
                >
                  {isFa ? 'بارگذاری درخواست' : 'Load Request'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
