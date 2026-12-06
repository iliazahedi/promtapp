import React, { useEffect, useState } from 'react';
import { ContextConflict, UILocale, WorkspaceContextItem } from '../core/types';
import { apiClient } from '../services/apiClient';
import { AlertTriangle, BookOpen, Plus, Save, Trash2, Upload } from 'lucide-react';

interface ContextLibraryProps {
  locale: UILocale;
  onRefreshParent?: () => void;
}

const KIND_LABELS: Record<WorkspaceContextItem['kind'], { fa: string; en: string }> = {
  project_overview: { fa: 'معرفی پروژه', en: 'Project Overview' },
  tech_stack: { fa: 'پشته فناوری', en: 'Tech Stack' },
  project_rules: { fa: 'قوانین پروژه', en: 'Project Rules' },
  glossary: { fa: 'واژه‌نامه دامنه', en: 'Domain Glossary' },
  constraints: { fa: 'محدودیت‌های ثابت', en: 'Constraints' },
  uploaded_doc: { fa: 'سند بارگذاری‌شده', en: 'Uploaded Document' },
};

export const ContextLibrary: React.FC<ContextLibraryProps> = ({ locale, onRefreshParent }) => {
  const isFa = locale === 'fa';
  const [items, setItems] = useState<WorkspaceContextItem[]>([]);
  const [conflicts, setConflicts] = useState<ContextConflict[]>([]);

  const [editingId, setEditingId] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<WorkspaceContextItem['kind']>('project_rules');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadContexts = async () => {
    try {
      const res = await apiClient.getContexts();
      setItems(res.items);
      setConflicts(res.conflicts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load context library');
    }
  };

  useEffect(() => {
    loadContexts();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const text = await file.text();
    setKind('uploaded_doc');
    setTitle(file.name);
    setFileName(file.name);
    setContent(text.slice(0, 30000));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiClient.saveContext({
        id: editingId || undefined,
        title,
        kind,
        content,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        isActive: true,
        isOutdated: false,
        fileName: kind === 'uploaded_doc' ? fileName : undefined,
      });
      setConflicts(res.conflicts);
      setEditingId('');
      setTitle('');
      setContent('');
      setTags('');
      setFileName(undefined);
      await loadContexts();
      onRefreshParent?.();
      setStatusMsg(isFa ? 'منبع دانش در فضای کاری ذخیره شد.' : 'Context saved to workspace.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save context');
    }
  };

  const toggleFlags = async (
    item: WorkspaceContextItem,
    patch: { isActive?: boolean; isOutdated?: boolean }
  ) => {
    try {
      const res = await apiClient.saveContext({
        id: item.id,
        title: item.title,
        kind: item.kind,
        content: item.content,
        tags: item.tags,
        isActive: patch.isActive ?? item.isActive,
        isOutdated: patch.isOutdated ?? item.isOutdated,
      });
      setConflicts(res.conflicts);
      await loadContexts();
      onRefreshParent?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.deleteContext(id);
      await loadContexts();
      onRefreshParent?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      {conflicts.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {isFa
                ? `هشدار تعارض بین منابع دانش فعال (${conflicts.length} مورد)`
                : `Cross-Source Context Conflict Alert (${conflicts.length})`}
            </span>
          </div>
          <ul className="space-y-1 text-xs text-amber-800 dark:text-amber-200">
            {conflicts.map((c, idx) => (
              <li key={idx}>
                <strong>{c.itemATitle}</strong> ↔ <strong>{c.itemBTitle}</strong>:{' '}
                {c.conflictDescription}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-500" />
              <span>{isFa ? 'افزودن / ویرایش دانش پروژه' : 'Add / Edit Workspace Context'}</span>
            </h2>
            <label className="cursor-pointer px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" />
              <span>{isFa ? 'آپلود فایل' : 'Upload File'}</span>
              <input
                type="file"
                accept=".txt,.md,.json,.csv,.yaml,.yml"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <p className="text-[11px] text-slate-500">
            {isFa
              ? 'فایل‌های مجاز: .txt, .md, .json, .csv, .yaml (حداکثر ۵۱۲ کیلوبایت).'
              : 'Allowed files: .txt, .md, .json, .csv, .yaml (max 512 KB).'}
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isFa ? 'عنوان منبع' : 'Context Title'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isFa ? 'دسته‌بندی دانش' : 'Context Type'}
            </label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as WorkspaceContextItem['kind'])}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
            >
              {(Object.keys(KIND_LABELS) as WorkspaceContextItem['kind'][]).map((k) => (
                <option key={k} value={k}>
                  {isFa ? KIND_LABELS[k].fa : KIND_LABELS[k].en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isFa ? 'محتوای مرجع' : 'Reference Content'}
            </label>
            <textarea
              rows={5}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isFa ? 'برچسب‌ها (با ویرگول)' : 'Tags (comma-separated)'}
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="db, security, react"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center gap-1.5"
            >
              {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{editingId ? (isFa ? 'ذخیره نسخه جدید' : 'Save Revision') : isFa ? 'ذخیره کانتکست' : 'Save Context'}</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId('');
                  setTitle('');
                  setContent('');
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
              >
                {isFa ? 'انصراف' : 'Cancel'}
              </button>
            )}
          </div>

          {errorMsg && <div className="text-xs text-rose-500">{errorMsg}</div>}
          {statusMsg && <div className="text-xs text-emerald-500">{statusMsg}</div>}
        </form>

        <div className="lg:col-span-7 space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {isFa ? KIND_LABELS[item.kind].fa : KIND_LABELS[item.kind].en} · v{item.version}
                    {item.sourceFileName ? ` · ${item.sourceFileName}` : ''}
                    {item.tags.length > 0 ? ` · ${item.tags.join(', ')}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleFlags(item, { isActive: !item.isActive })}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                      item.isActive
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {item.isActive ? (isFa ? 'فعال در تزریق' : 'Active') : isFa ? 'غیرفعال' : 'Inactive'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlags(item, { isOutdated: !item.isOutdated })}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                      item.isOutdated
                        ? 'bg-amber-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {item.isOutdated ? (isFa ? 'منسوخ' : 'Outdated') : isFa ? 'به‌روز' : 'Current'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setTitle(item.title);
                      setKind(item.kind);
                      setContent(item.content);
                      setTags(item.tags.join(', '));
                    }}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px]"
                  >
                    {isFa ? 'ویرایش' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                    aria-label="Delete context"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <pre className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap max-h-40 overflow-y-auto">
                {item.content}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
