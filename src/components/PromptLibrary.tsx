import React, { useEffect, useMemo, useState } from 'react';
import { validateVariableValues } from '../core/debuggerAndSecurity';
import { ACTIVITY_LABELS, getUI } from '../core/i18n';
import { findModelProfile } from '../core/modelsRegistry';
import {
  computeLineDiff,
  extractPromptVariables,
  interpolateVariables,
} from '../core/promptAnalyzer';
import {
  ModelProfile,
  PromptCollection,
  PromptFolder,
  PromptTemplate,
  PromptVariableDef,
  SavedPrompt,
  TaskActivityType,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import { QualityReportPanel } from './QualityReportPanel';
import {
  Archive,
  Bug,
  Check,
  Copy,
  CopyPlus,
  Download,
  Edit3,
  FlaskConical,
  FolderPlus,
  GitCompare,
  History,
  Layers,
  RotateCcw,
  Search,
  Share2,
  Star,
  Terminal,
  Trash2,
  Upload,
  Variable,
} from 'lucide-react';

interface PromptLibraryProps {
  locale: UILocale;
  prompts: SavedPrompt[];
  models: ModelProfile[];
  categories: string[];
  templates: PromptTemplate[];
  folders?: PromptFolder[];
  collections?: PromptCollection[];
  onRefresh: () => void;
  onSendToPlayground: (promptText: string) => void;
  onSendToTesting?: (promptText: string, modelId: string) => void;
  onSendToDebugger?: (promptText: string) => void;
}

export const PromptLibrary: React.FC<PromptLibraryProps> = ({
  locale,
  prompts,
  models,
  categories,
  templates,
  folders = [],
  collections = [],
  onRefresh,
  onSendToPlayground,
  onSendToTesting,
  onSendToDebugger,
}) => {
  const ui = getUI(locale);
  const isFa = locale === 'fa';

  const [searchQuery, setSearchQuery] = useState('');
  const [filterModel, setFilterModel] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterActivity, setFilterActivity] = useState('all');
  const [filterFolder, setFilterFolder] = useState('all');
  const [filterCollection, setFilterCollection] = useState('all');
  const [viewMode, setViewMode] = useState<'active' | 'favorites' | 'archived' | 'trash'>('active');

  const [newFolderName, setNewFolderName] = useState('');
  const [newCollectionName, setNewCollectionName] = useState('');
  const [showOrgCreators, setShowOrgCreators] = useState(false);

  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(
    prompts[0]?.id || null
  );
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editChangeNote, setEditChangeNote] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [diffVersionA, setDiffVersionA] = useState('');
  const [diffVersionB, setDiffVersionB] = useState('');

  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeCol =
      filterCollection !== 'all' ? collections.find((c) => c.id === filterCollection) : null;
    return prompts.filter((p) => {
      if (viewMode === 'trash' && !p.isDeleted) return false;
      if (viewMode !== 'trash' && p.isDeleted) return false;
      if (viewMode === 'archived' && !p.isArchived) return false;
      if (viewMode === 'active' && p.isArchived) return false;
      if (viewMode === 'favorites' && (!p.isFavorite || p.isArchived)) return false;
      if (filterModel !== 'all' && p.targetModelId !== filterModel) return false;
      if (filterCategory !== 'all' && p.category !== filterCategory) return false;
      if (filterActivity !== 'all' && p.activityType !== filterActivity) return false;
      if (filterFolder !== 'all' && p.folderId !== filterFolder) return false;
      if (
        activeCol &&
        !activeCol.promptIds.includes(p.id) &&
        !(p.collectionIds || []).includes(activeCol.id)
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.content} ${p.tags.join(' ')} ${p.category} ${
          p.subCategory || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    prompts,
    collections,
    searchQuery,
    filterModel,
    filterCategory,
    filterActivity,
    filterFolder,
    filterCollection,
    viewMode,
  ]);

  const selectedPrompt = useMemo(
    () => prompts.find((p) => p.id === selectedPromptId) || filtered[0] || null,
    [prompts, selectedPromptId, filtered]
  );

  useEffect(() => {
    if (!selectedPrompt) return;
    if (selectedPrompt.versions.length >= 2) {
      setDiffVersionA(selectedPrompt.versions[1].versionId);
      setDiffVersionB(selectedPrompt.versions[0].versionId);
    } else if (selectedPrompt.versions.length === 1) {
      setDiffVersionA(selectedPrompt.versions[0].versionId);
      setDiffVersionB(selectedPrompt.versions[0].versionId);
    }
    const defaults: Record<string, string> = {};
    for (const def of selectedPrompt.variableDefs || []) {
      if (def.defaultValue) defaults[def.name] = def.defaultValue;
    }
    setVariableValues(defaults);
  }, [selectedPrompt?.id]);

  const mergedVariableDefs = useMemo<PromptVariableDef[]>(() => {
    if (!selectedPrompt) return [];
    const existing = selectedPrompt.variableDefs || [];
    const byName = new Map(existing.map((d) => [d.name, d]));
    const extracted = extractPromptVariables(selectedPrompt.content);
    for (const name of extracted) {
      if (!byName.has(name)) {
        byName.set(name, { name, label: name, type: 'text', required: false });
      }
    }
    return Array.from(byName.values());
  }, [selectedPrompt]);

  const variableValidation = useMemo(
    () => validateVariableValues(mergedVariableDefs, variableValues),
    [mergedVariableDefs, variableValues]
  );

  const interpolatedContent = useMemo(() => {
    if (!selectedPrompt) return '';
    if (mergedVariableDefs.length === 0) return selectedPrompt.content;
    return interpolateVariables(selectedPrompt.content, variableValues);
  }, [selectedPrompt, mergedVariableDefs, variableValues]);

  const versionDiffLines = useMemo(() => {
    if (!selectedPrompt || !diffVersionA || !diffVersionB) return [];
    const verA = selectedPrompt.versions.find((v) => v.versionId === diffVersionA);
    const verB = selectedPrompt.versions.find((v) => v.versionId === diffVersionB);
    if (!verA || !verB) return [];
    return computeLineDiff(verA.content, verB.content);
  }, [selectedPrompt, diffVersionA, diffVersionB]);

  const startEdit = (p: SavedPrompt) => {
    setEditTitle(p.title);
    setEditContent(p.content);
    setEditChangeNote('');
    setIsEditing(true);
    setShowHistory(false);
  };

  const handleSaveVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPrompt) return;
    await apiClient.savePrompt({
      id: selectedPrompt.id,
      title: editTitle,
      rawRequest: selectedPrompt.rawRequest,
      content: editContent,
      targetModelId: selectedPrompt.targetModelId,
      activityType: selectedPrompt.activityType,
      category: selectedPrompt.category,
      qualityTier: selectedPrompt.qualityTier,
      outputLanguage: selectedPrompt.outputLanguage,
      tags: selectedPrompt.tags,
      changeNote: editChangeNote || (isFa ? 'ویرایش دستی' : 'Manual revision'),
    });
    setIsEditing(false);
    onRefresh();
  };

  const handleToggleFavorite = async (p: SavedPrompt) => {
    await apiClient.patchPrompt(p.id, { isFavorite: !p.isFavorite });
    onRefresh();
  };

  const handleSoftDelete = async (p: SavedPrompt) => {
    await apiClient.patchPrompt(p.id, { isDeleted: !p.isDeleted });
    onRefresh();
  };

  const handleHardDelete = async (p: SavedPrompt) => {
    await apiClient.hardDeletePrompt(p.id);
    if (selectedPromptId === p.id) setSelectedPromptId(null);
    onRefresh();
  };

  const handleDuplicate = async (p: SavedPrompt) => {
    const res = await apiClient.duplicatePrompt(p.id);
    setSelectedPromptId(res.prompt.id);
    onRefresh();
  };

  const handleRestoreVersion = async (promptId: string, versionId: string) => {
    await apiClient.patchPrompt(promptId, { restoreVersionId: versionId });
    onRefresh();
  };

  const handleExportAll = () => {
    const data = JSON.stringify({ exportedAt: new Date().toISOString(), prompts: filtered }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'promptforge-library.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.prompts;
      if (!Array.isArray(list) || list.length === 0) {
        setImportError(isFa ? 'فایل JSON معتبر نیست.' : 'Invalid JSON bundle format.');
        return;
      }
      await apiClient.importLibrary(list.slice(0, 20));
      onRefresh();
    } catch {
      setImportError(isFa ? 'خطا در خواندن فایل JSON.' : 'Failed to parse JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await apiClient.createFolder(newFolderName.trim());
    setNewFolderName('');
    onRefresh();
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionName.trim()) return;
    await apiClient.createCollection({
      name: newCollectionName.trim(),
      promptIds: selectedPrompt ? [selectedPrompt.id] : [],
    });
    setNewCollectionName('');
    onRefresh();
  };

  const handleToggleArchive = async (p: SavedPrompt) => {
    await apiClient.patchPrompt(p.id, { isArchived: !p.isArchived });
    onRefresh();
  };

  const handleAssignFolder = async (p: SavedPrompt, folderId: string) => {
    await apiClient.patchPrompt(p.id, { folderId: folderId || null });
    onRefresh();
  };

  const handleShareToggle = async (p: SavedPrompt) => {
    const nextVis = p.shareVisibility === 'public' ? 'private' : 'public';
    const res = await apiClient.updatePromptShare(p.id, nextVis);
    onRefresh();
    if (res.prompt.shareSlug && nextVis !== 'private') {
      const shareUrl = `${window.location.origin}/?share=${res.prompt.shareSlug}`;
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Library Toolbar & Filters */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {ui.nav.library}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {filtered.length} {isFa ? 'پرامپت نمایش داده شده' : 'prompts shown'} · {folders.length}{' '}
              {isFa ? 'پوشه' : 'folders'} · {collections.length} {isFa ? 'مجموعه' : 'collections'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
              {(
                [
                  ['active', isFa ? 'فعال' : 'Active'],
                  ['favorites', isFa ? 'علاقه‌مندی‌ها' : 'Favorites'],
                  ['archived', isFa ? 'بایگانی' : 'Archived'],
                  ['trash', isFa ? 'زباله‌دان' : 'Trash'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === mode
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowOrgCreators(!showOrgCreators)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{isFa ? 'پوشه / مجموعه' : 'Folders & Sets'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isFa ? 'خروجی JSON' : 'Export'}</span>
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>{isFa ? 'ورود JSON' : 'Import'}</span>
              <input type="file" accept="application/json" onChange={handleImportFile} className="sr-only" />
            </label>
          </div>
        </div>

        {showOrgCreators && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800">
            <form onSubmit={handleCreateFolder} className="flex gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={isFa ? 'نام پوشه جدید...' : 'New folder name...'}
                className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap"
              >
                {isFa ? 'ساخت پوشه' : 'Add Folder'}
              </button>
            </form>
            <form onSubmit={handleCreateCollection} className="flex gap-2">
              <input
                type="text"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder={isFa ? 'نام مجموعه هوشمند جدید...' : 'New smart collection name...'}
                className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                {isFa ? 'ساخت مجموعه' : 'Add Collection'}
              </button>
            </form>
          </div>
        )}

        {importError && (
          <div className="text-xs text-rose-600 dark:text-rose-400">{importError}</div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-3 start-3 pointer-events-none" />
            <input
              type="text"
              aria-label={ui.common.search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui.common.search}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label={isFa ? 'فیلتر مدل' : 'Filter by model'}
            value={filterModel}
            onChange={(e) => setFilterModel(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="all">{isFa ? 'همه مدل‌ها' : 'All Models'}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label={isFa ? 'فیلتر دسته‌بندی' : 'Filter by category'}
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="all">{isFa ? 'همه دسته‌ها' : 'All Categories'}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label={isFa ? 'فیلتر پوشه' : 'Filter by folder'}
            value={filterFolder}
            onChange={(e) => setFilterFolder(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="all">{isFa ? 'همه پوشه‌ها' : 'All Folders'}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            aria-label={isFa ? 'فیلتر مجموعه' : 'Filter by collection'}
            value={filterCollection}
            onChange={(e) => setFilterCollection(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="all">{isFa ? 'همه مجموعه‌ها' : 'All Collections'}</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Master-Detail Split */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-10 text-center space-y-2">
          <Archive className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {isFa ? 'پرامپتی با این فیلتر یافت نشد.' : 'No prompts match your active filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Prompt List */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
            {filtered.map((p) => {
              const active = selectedPrompt?.id === p.id;
              const modelName = findModelProfile(p.targetModelId, models).name;
              return (
                <div
                  key={p.id}
                  className={`p-4 transition-colors ${
                    active
                      ? 'bg-blue-50/70 dark:bg-blue-950/25'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPromptId(p.id);
                        setIsEditing(false);
                        setShowHistory(false);
                      }}
                      className="text-start flex-1 min-w-0 space-y-1"
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {modelName} · {p.category} ·{' '}
                        <span className="font-mono tabular-nums">
                          v{p.versions[0]?.versionNumber || 1}
                        </span>{' '}
                        ·{' '}
                        <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                          {p.qualityReport.overallScore}/100
                        </span>
                      </div>
                      {p.tags.length > 0 && (
                        <div className="text-[11px] text-slate-400 truncate">
                          {p.tags.map((t) => `#${t}`).join('  ')}
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(p)}
                      aria-label={isFa ? `نشان کردن ${p.title}` : `Favorite ${p.title}`}
                      className={`p-1.5 rounded-md transition-colors shrink-0 ${
                        p.isFavorite
                          ? 'text-amber-500'
                          : 'text-slate-400 hover:text-amber-500'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${p.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Prompt Detail & Versioning */}
          {selectedPrompt && (
            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                      {selectedPrompt.title}
                    </h2>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {findModelProfile(selectedPrompt.targetModelId, models).name} ·{' '}
                      {isFa
                        ? ACTIVITY_LABELS[selectedPrompt.activityType]?.fa
                        : ACTIVITY_LABELS[selectedPrompt.activityType]?.en}{' '}
                      ·{' '}
                      <span className="font-mono tabular-nums">
                        {new Date(selectedPrompt.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(interpolatedContent);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1600);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? ui.common.copied : ui.common.copy}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(selectedPrompt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{ui.common.edit}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowHistory(!showHistory);
                        setIsEditing(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>
                        {isFa ? 'نسخه‌ها و مقایسه' : 'Versions & Diff'} ({selectedPrompt.versions.length})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShareToggle(selectedPrompt)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs transition-colors ${
                        selectedPrompt.shareVisibility === 'public'
                          ? 'border-emerald-500/60 text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/20'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>
                        {shareCopied
                          ? isFa
                            ? 'لینک کپی شد'
                            : 'Link Copied'
                          : selectedPrompt.shareVisibility === 'public'
                          ? isFa
                            ? 'عمومی (لغو اشتراک)'
                            : 'Shared (Unshare)'
                          : isFa
                          ? 'اشتراک عمومی'
                          : 'Share'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleArchive(selectedPrompt)}
                      aria-label={isFa ? 'بایگانی' : 'Archive'}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicate(selectedPrompt)}
                      aria-label={`${ui.common.duplicate} ${selectedPrompt.title}`}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSoftDelete(selectedPrompt)}
                      aria-label={
                        selectedPrompt.isDeleted
                          ? `${ui.common.restore} ${selectedPrompt.title}`
                          : `${ui.common.delete} ${selectedPrompt.title}`
                      }
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-500/50"
                    >
                      {selectedPrompt.isDeleted ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {selectedPrompt.isDeleted && (
                      <button
                        type="button"
                        onClick={() => handleHardDelete(selectedPrompt)}
                        className="px-2.5 py-1.5 rounded-md bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
                      >
                        {isFa ? 'حذف دائمی' : 'Delete Permanently'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Folder Assignment Strip */}
                {folders.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5" />
                      <label htmlFor="detail_folder_select">
                        {isFa ? 'پوشه نگهداری:' : 'Folder:'}
                      </label>
                      <select
                        id="detail_folder_select"
                        value={selectedPrompt.folderId || ''}
                        onChange={(e) => handleAssignFolder(selectedPrompt, e.target.value)}
                        className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <option value="">{isFa ? 'بدون پوشه' : 'No folder'}</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {selectedPrompt.shareSlug && selectedPrompt.shareVisibility !== 'private' && (
                      <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                        /?share={selectedPrompt.shareSlug}
                      </span>
                    )}
                  </div>
                )}

                {isEditing ? (
                  <form onSubmit={handleSaveVersion} className="space-y-3">
                    <div>
                      <label htmlFor="lib_edit_title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {isFa ? 'عنوان' : 'Title'}
                      </label>
                      <input
                        id="lib_edit_title"
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="lib_edit_content" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {isFa ? 'متن پرامپت' : 'Prompt Content'}
                      </label>
                      <textarea
                        id="lib_edit_content"
                        rows={10}
                        required
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs font-mono leading-relaxed text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="lib_edit_note" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {isFa ? 'توضیح تغییرات این نسخه' : 'Version Change Note'}
                      </label>
                      <input
                        id="lib_edit_note"
                        type="text"
                        value={editChangeNote}
                        onChange={(e) => setEditChangeNote(e.target.value)}
                        placeholder={isFa ? 'مثلاً: افزودن محدودیت امنیتی جدید' : 'e.g., Added security constraints'}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300"
                      >
                        {ui.common.cancel}
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                      >
                        {isFa ? 'ذخیره نسخه جدید' : 'Save New Version'}
                      </button>
                    </div>
                  </form>
                ) : showHistory ? (
                  <div className="space-y-4">
                    {selectedPrompt.versions.length >= 2 && (
                      <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                            <GitCompare className="w-3.5 h-3.5 text-blue-500" />
                            <span>{isFa ? 'مقایسه تفاوت بین دو نسخه (Version Diff)' : 'Compare Two Versions'}</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label="Version A"
                              value={diffVersionA}
                              onChange={(e) => setDiffVersionA(e.target.value)}
                              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2 py-1 text-xs font-mono"
                            >
                              {selectedPrompt.versions.map((v) => (
                                <option key={v.versionId} value={v.versionId}>
                                  v{v.versionNumber}
                                </option>
                              ))}
                            </select>
                            <span>→</span>
                            <select
                              aria-label="Version B"
                              value={diffVersionB}
                              onChange={(e) => setDiffVersionB(e.target.value)}
                              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2 py-1 text-xs font-mono"
                            >
                              {selectedPrompt.versions.map((v) => (
                                <option key={v.versionId} value={v.versionId}>
                                  v{v.versionNumber}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] max-h-48 overflow-y-auto p-2 font-mono text-[11px] space-y-0.5">
                          {versionDiffLines.map((line, i) => (
                            <div
                              key={i}
                              className={`px-2 py-0.5 rounded whitespace-pre-wrap ${
                                line.type === 'added'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : line.type === 'removed'
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {line.type === 'added' ? '+ ' : line.type === 'removed' ? '- ' : '  '}
                              {line.text}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isFa ? 'تاریخچه نسخه‌ها' : 'Version History'}
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {selectedPrompt.versions.map((ver) => (
                        <div key={ver.versionId} className="py-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                              v{ver.versionNumber} · {ver.qualityScore}/100
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="text-slate-500 font-mono text-[11px]">
                                {new Date(ver.createdAt).toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRestoreVersion(selectedPrompt.id, ver.versionId)
                                }
                                className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                              >
                                {isFa ? 'بازیابی این نسخه' : 'Restore'}
                              </button>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {ver.changeNote}
                          </p>
                          <pre className="text-[11px] font-mono bg-slate-50 dark:bg-[#0B0E14] p-2.5 rounded border border-slate-200/80 dark:border-slate-800 whitespace-pre-wrap max-h-36 overflow-y-auto text-slate-700 dark:text-slate-300">
                            {ver.content}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Typed Prompt Variables Form & Live Interpolation */}
                    {mergedVariableDefs.length > 0 && (
                      <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                            <Variable className="w-3.5 h-3.5 text-blue-500" />
                            <span>
                              {isFa
                                ? 'متغیرهای قالب و پیش‌نمایش زنده'
                                : 'Typed Variables & Live Interpolation'}
                            </span>
                          </span>
                          {!variableValidation.valid && (
                            <span className="text-rose-600 dark:text-rose-400 font-medium">
                              {Object.values(variableValidation.errors)[0]}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {mergedVariableDefs.map((vDef) => (
                            <div key={vDef.name} className="space-y-1">
                              <label
                                htmlFor={`var_${vDef.name}`}
                                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                              >
                                {vDef.label} {vDef.required ? '*' : ''} ({vDef.type})
                              </label>
                              {vDef.type === 'select' && vDef.options ? (
                                <select
                                  id={`var_${vDef.name}`}
                                  value={variableValues[vDef.name] ?? vDef.defaultValue ?? ''}
                                  onChange={(e) =>
                                    setVariableValues((prev) => ({
                                      ...prev,
                                      [vDef.name]: e.target.value,
                                    }))
                                  }
                                  className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs"
                                >
                                  {vDef.options.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : vDef.type === 'boolean' ? (
                                <select
                                  id={`var_${vDef.name}`}
                                  value={variableValues[vDef.name] ?? vDef.defaultValue ?? 'true'}
                                  onChange={(e) =>
                                    setVariableValues((prev) => ({
                                      ...prev,
                                      [vDef.name]: e.target.value,
                                    }))
                                  }
                                  className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs"
                                >
                                  <option value="true">true</option>
                                  <option value="false">false</option>
                                </select>
                              ) : (
                                <input
                                  id={`var_${vDef.name}`}
                                  type={vDef.type === 'number' ? 'number' : 'text'}
                                  value={variableValues[vDef.name] ?? vDef.defaultValue ?? ''}
                                  onChange={(e) =>
                                    setVariableValues((prev) => ({
                                      ...prev,
                                      [vDef.name]: e.target.value,
                                    }))
                                  }
                                  placeholder={`{{${vDef.name}}}`}
                                  className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#0B0E14] p-4 rounded-lg border border-slate-200/80 dark:border-slate-800 max-h-[420px] overflow-y-auto">
                      {interpolatedContent}
                    </pre>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {onSendToDebugger && (
                        <button
                          type="button"
                          onClick={() => onSendToDebugger(interpolatedContent)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Bug className="w-3.5 h-3.5" />
                          <span>{isFa ? 'دیباگ و امنیت' : 'Debug & Audit'}</span>
                        </button>
                      )}
                      {onSendToTesting && (
                        <button
                          type="button"
                          onClick={() =>
                            onSendToTesting(interpolatedContent, selectedPrompt.targetModelId)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <FlaskConical className="w-3.5 h-3.5" />
                          <span>{isFa ? 'تست خودکار' : 'Send to Testing'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSendToPlayground(interpolatedContent)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                      >
                        <Terminal className="w-3.5 h-3.5" />
                        <span>{isFa ? 'ارسال به آزمایشگاه' : 'Open in Playground'}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              <QualityReportPanel
                report={selectedPrompt.qualityReport}
                locale={locale}
                compact
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
