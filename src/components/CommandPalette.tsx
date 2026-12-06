import React, { useEffect, useMemo, useState } from 'react';
import {
  ModelProfile,
  PromptCollection,
  SavedPrompt,
  UILocale,
  WorkflowDefinition,
  WorkspaceContextItem,
} from '../core/types';
import { WorkspaceTab } from './SidebarNav';
import { ArrowRight, Command, Search, X } from 'lucide-react';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  locale: UILocale;
  prompts: SavedPrompt[];
  workflows: WorkflowDefinition[];
  contexts: WorkspaceContextItem[];
  collections: PromptCollection[];
  models: ModelProfile[];
  onNavigate: (tab: WorkspaceTab) => void;
  onOpenPromptInStudio?: (rawRequest: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  locale,
  prompts,
  workflows,
  contexts,
  collections,
  models,
  onNavigate,
  onOpenPromptInStudio,
}) => {
  const isFa = locale === 'fa';
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const navActions: Array<{ id: WorkspaceTab; titleFa: string; titleEn: string; sub: string }> = [
    { id: 'command_center', titleFa: 'مرکز فرماندهی هوشمند ۳.۰', titleEn: 'Intelligence Command Center', sub: 'OS 3.0 · Home' },
    { id: 'agents', titleFa: 'استودیو ساخت Agent هوشمند', titleEn: 'AI Agent Studio', sub: 'OS 3.0 · Autonomous Agents' },
    { id: 'multi_agent', titleFa: 'استودیو ارکستراسیون چندعاملی', titleEn: 'Multi-Agent Workflow Studio', sub: 'OS 3.0 · 11-Node Orchestrator' },
    { id: 'evolution', titleFa: 'موتور بهینه‌سازی تطبیقی پرامپت', titleEn: 'Adaptive Prompt Evolution', sub: 'OS 3.0 · Human-Approved Tuning' },
    { id: 'ab_testing', titleFa: 'آزمایشگاه A/B و بنچمارک', titleEn: 'A/B Testing & Benchmark Engine', sub: 'OS 3.0 · Variant Evaluation' },
    { id: 'marketplace', titleFa: 'مارکت‌پلیس پرامپت و ابزار', titleEn: 'Prompt Marketplace', sub: 'OS 3.0 · 13 Categories' },
    { id: 'quality_v3', titleFa: 'ارزیابی کیفیت ۳.۰ (۸ معیار)', titleEn: 'Quality Intelligence 3.0', sub: 'OS 3.0 · Readiness Index' },
    { id: 'multimodal', titleFa: 'مهندسی پرامپت چندرسانه‌ای', titleEn: 'Multimodal Prompt Studio', sub: 'OS 3.0 · Image/Video/Audio/Doc' },
    { id: 'router', titleFa: 'مسیریاب هوشمند مدل', titleEn: 'Intelligent Model Router', sub: 'OS 3.0 · 5 Strategies' },
    { id: 'knowledge_graph', titleFa: 'گراف دانش هوش مصنوعی', titleEn: 'AI Knowledge Graph', sub: 'OS 3.0 · Live Topology' },
    { id: 'app_builder', titleFa: 'سازنده اپلیکیشن AI', titleEn: 'AI App & Blueprint Builder', sub: 'OS 3.0 · Sandboxed Prototype' },
    { id: 'governance', titleFa: 'حاکمیت سازمانی و ممیزی', titleEn: 'Enterprise Governance & Audit', sub: 'OS 3.0 · Policies & Redaction' },
    { id: 'integrations', titleFa: 'مرکز یکپارچه‌سازی و SDK', titleEn: 'Integration Hub & SDKs', sub: 'OS 3.0 · 7 Categories' },
    { id: 'observability', titleFa: 'رصد، حوادث و بازپخش اجرا', titleEn: 'Observability & Replay', sub: 'OS 3.0 · Metrics & Incidents' },
    { id: 'billing', titleFa: 'اشتراک، سهمیه و صورتحساب', titleEn: 'Subscription & Billing', sub: 'OS 3.0 · Plans & Quotas' },
    { id: 'studio', titleFa: 'استودیو ساخت پرامپت', titleEn: 'Architect Studio', sub: 'Studio · Prompt Architect' },
    { id: 'intelligence', titleFa: 'مرکز هوشمندی و تحلیل عمیق', titleEn: 'Smart Prompt Intelligence', sub: 'Intelligence · Q&A' },
    { id: 'testing', titleFa: 'آزمایشگاه تست پرامپت', titleEn: 'Prompt Testing Lab', sub: 'Testing · Test Suites' },
    { id: 'compare', titleFa: 'مقایسه و تبدیل چندمدلی', titleEn: 'Multi-Model Compare & Convert', sub: 'Compare · Side-by-Side' },
    { id: 'workflows', titleFa: 'استودیو گردش کار (Workflow)', titleEn: 'Prompt Workflow Studio', sub: 'Workflow · DAG Pipelines' },
    { id: 'debugger', titleFa: 'دیباگر و تحلیل امنیتی', titleEn: 'Debugger & Security Audit', sub: 'Security · Audit & Diff' },
    { id: 'context', titleFa: 'کتابخانه دانش و کانتکست', titleEn: 'Knowledge & Context Library', sub: 'Context · Workspace Knowledge' },
    { id: 'library', titleFa: 'کتابخانه پیشرفته پرامپت‌ها', titleEn: 'Prompt Library & Collections', sub: 'Library · Versioning' },
    { id: 'tools', titleFa: 'ابزارهای تخصصی ۱۰گانه', titleEn: 'Expert Tools (A–J)', sub: 'Tools · 10 AI Tools' },
    { id: 'analytics', titleFa: 'تحلیل عملکرد و هزینه توکن', titleEn: 'Analytics & Cost Intelligence', sub: 'Analytics · Ledger & Metrics' },
    { id: 'team', titleFa: 'تیم، فضاهای کاری و اشتراک', titleEn: 'Workspaces, Team & Sharing', sub: 'Team · Collaboration' },
    { id: 'automation', titleFa: 'شخصی‌سازی و اتوماسیون', titleEn: 'Personal Profile & Automations', sub: 'Automation · Scheduler' },
    { id: 'developer', titleFa: 'API توسعه‌دهندگان و وب‌هوک', titleEn: 'Developer API & Webhooks', sub: 'Dev · /api/v1/*' },
    { id: 'admin', titleFa: 'پنل مدیریت و تنظیمات', titleEn: 'Admin Control Center', sub: 'Admin · Flags & Pricing' },
  ];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedNav = navActions.filter(
      (n) =>
        !q ||
        n.titleFa.toLowerCase().includes(q) ||
        n.titleEn.toLowerCase().includes(q) ||
        n.sub.toLowerCase().includes(q)
    );
    const matchedPrompts = prompts
      .filter((p) => !p.isDeleted)
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 5);
    const matchedWorkflows = workflows
      .filter((w) => !q || w.name.toLowerCase().includes(q) || w.description.toLowerCase().includes(q))
      .slice(0, 4);
    const matchedContexts = contexts
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.kind.toLowerCase().includes(q))
      .slice(0, 4);
    const matchedCollections = collections
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .slice(0, 4);
    const matchedModels = models
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.vendor.toLowerCase().includes(q))
      .slice(0, 4);

    return {
      matchedNav: matchedNav.slice(0, 8),
      matchedPrompts,
      matchedWorkflows,
      matchedContexts,
      matchedCollections,
      matchedModels,
    };
  }, [query, prompts, workflows, contexts, collections, models]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-black/60 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isFa ? 'جستجو و دسترسی سریع' : 'Command Palette'}
        className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isFa
                ? 'جستجو در پرامپت‌ها، مدل‌ها، گردش کارها، کانتکست یا پرش به بخش‌ها...'
                : 'Search prompts, workflows, contexts, models, or jump to a section...'
            }
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
          {results.matchedNav.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isFa ? 'ناوبری سریع' : 'Quick Navigation'}
              </div>
              {results.matchedNav.map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    onNavigate(nav.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-start text-sm hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200"
                >
                  <span className="font-medium">{isFa ? nav.titleFa : nav.titleEn}</span>
                  <span className="text-xs text-slate-400 flex items-center gap-1.5">
                    <span>{nav.sub}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedPrompts.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isFa ? 'پرامپت‌های کتابخانه' : 'Saved Prompts'}
              </div>
              {results.matchedPrompts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (onOpenPromptInStudio && p.rawRequest) {
                      onOpenPromptInStudio(p.rawRequest);
                    } else {
                      onNavigate('library');
                    }
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-start text-sm hover:bg-slate-100 dark:hover:bg-slate-800/80"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{p.title}</span>
                  <span className="text-xs text-slate-400 shrink-0 ms-2">
                    {p.category} · {p.targetModelId}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedWorkflows.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isFa ? 'گردش کارها' : 'Workflows'}
              </div>
              {results.matchedWorkflows.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    onNavigate('workflows');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-start text-sm hover:bg-slate-100 dark:hover:bg-slate-800/80"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{w.name}</span>
                  <span className="text-xs text-slate-400 shrink-0 ms-2 tabular-nums">
                    {w.nodes.length} {isFa ? 'گره' : 'nodes'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedContexts.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isFa ? 'منابع دانش' : 'Workspace Context'}
              </div>
              {results.matchedContexts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onNavigate('context');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-start text-sm hover:bg-slate-100 dark:hover:bg-slate-800/80"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{c.title}</span>
                  <span className="text-xs text-slate-400 shrink-0 ms-2">{c.kind}</span>
                </button>
              ))}
            </div>
          )}

          {results.matchedCollections.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isFa ? 'مجموعه‌ها' : 'Collections'}
              </div>
              {results.matchedCollections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onNavigate('library');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-start text-sm hover:bg-slate-100 dark:hover:bg-slate-800/80"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{c.name}</span>
                  <span className="text-xs text-slate-400 shrink-0 ms-2 tabular-nums">
                    {c.promptIds.length} {isFa ? 'پرامپت' : 'prompts'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedModels.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isFa ? 'مدل‌های هوش مصنوعی' : 'AI Models'}
              </div>
              {results.matchedModels.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onNavigate('models');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-start text-sm hover:bg-slate-100 dark:hover:bg-slate-800/80"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{m.name}</span>
                  <span className="text-xs text-slate-400 shrink-0 ms-2">{m.vendor}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Command className="w-3.5 h-3.5" />
            <span>Ctrl+K / Cmd+K</span>
          </span>
          <span>ESC {isFa ? 'برای بستن' : 'to close'}</span>
        </div>
      </div>
    </div>
  );
};
