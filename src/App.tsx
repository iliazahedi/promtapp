import { useCallback, useEffect, useMemo, useState } from 'react';
import { ABTestingLab } from './components/ABTestingLab';
import { AdaptiveOptimizationCenter } from './components/AdaptiveOptimizationCenter';
import { AdminDashboard } from './components/AdminDashboard';
import { AgentStudio } from './components/AgentStudio';
import { AnalyticsAndCost } from './components/AnalyticsAndCost';
import { AppBuilderStudio } from './components/AppBuilderStudio';
import { ArchitectStudio, StudioSeedPayload } from './components/ArchitectStudio';
import { CommandCenter } from './components/CommandCenter';
import { CommandPalette } from './components/CommandPalette';
import { ContextLibrary } from './components/ContextLibrary';
import { DebuggerAndSecurity } from './components/DebuggerAndSecurity';
import { DeveloperApiAndWebhooks } from './components/DeveloperApiAndWebhooks';
import { EnterpriseGovernanceCenter } from './components/EnterpriseGovernanceCenter';
import { ExpertTools } from './components/ExpertTools';
import { IntegrationHubAndSDK } from './components/IntegrationHubAndSDK';
import { IntelligenceCenter } from './components/IntelligenceCenter';
import { KnowledgeGraphStudio } from './components/KnowledgeGraphStudio';
import { ModelRegistry } from './components/ModelRegistry';
import { ModelRouterStudio } from './components/ModelRouterStudio';
import { MultiAgentStudio } from './components/MultiAgentStudio';
import { MultiModelCompare } from './components/MultiModelCompare';
import { MultimodalStudio } from './components/MultimodalStudio';
import { ObservabilityAndBillingCenter } from './components/ObservabilityAndBillingCenter';
import { PersonalizationAndAutomation } from './components/PersonalizationAndAutomation';
import { PlaygroundAndBatch } from './components/PlaygroundAndBatch';
import { PromptLibrary } from './components/PromptLibrary';
import { PromptMarketplace } from './components/PromptMarketplace';
import { PromptOptimizer } from './components/PromptOptimizer';
import { Quality3ReadinessPanel } from './components/Quality3ReadinessPanel';
import { SidebarNav, WorkspaceTab } from './components/SidebarNav';
import { TeamAndSharing } from './components/TeamAndSharing';
import { TestingLab } from './components/TestingLab';
import { WorkflowStudio } from './components/WorkflowStudio';
import { getUI } from './core/i18n';
import { BUILT_IN_MODELS } from './core/modelsRegistry';
import {
  ModelProfile,
  PromptCollection,
  PromptFolder,
  PromptTemplate,
  SavedPrompt,
  SystemUser,
  TeamWorkspace,
  ThemeMode,
  UILocale,
  WorkflowDefinition,
  WorkspaceContextItem,
} from './core/types';
import {
  apiClient,
  getWorkspaceId,
  setActorId,
  setWorkspaceId,
} from './services/apiClient';
import { Check, Command, Copy, Globe, Menu, Search, X } from 'lucide-react';

interface PublicSharedViewData {
  id: string;
  title: string;
  content: string;
  targetModelId: string;
  category: string;
  tags: string[];
  updatedAt: string;
}

export default function App() {
  const [locale, setLocale] = useState<UILocale>('fa');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('command_center');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [models, setModels] = useState<ModelProfile[]>(BUILT_IN_MODELS);
  const [prompts, setPrompts] = useState<SavedPrompt[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [folders, setFolders] = useState<PromptFolder[]>([]);
  const [collections, setCollections] = useState<PromptCollection[]>([]);
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [workspaces, setWorkspaces] = useState<TeamWorkspace[]>([]);
  const [contexts, setContexts] = useState<WorkspaceContextItem[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>('usr_admin');
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(getWorkspaceId());

  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [activeEngineModel, setActiveEngineModel] = useState('gemini-4-hydrogen');
  const [playgroundDraft, setPlaygroundDraft] = useState('');
  const [testingDraft, setTestingDraft] = useState('');
  const [debuggerDraft, setDebuggerDraft] = useState('');
  const [studioSeed, setStudioSeed] = useState<StudioSeedPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [shareSlug, setShareSlug] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  });
  const [publicShared, setPublicShared] = useState<PublicSharedViewData | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const ui = getUI(locale);
  const isFa = locale === 'fa';

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  useEffect(() => {
    document.documentElement.dir = locale === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Global Ctrl+K / Cmd+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!shareSlug) return;
    apiClient
      .getPublicSharedPrompt(shareSlug)
      .then((res) => {
        setPublicShared(res.sharedPrompt);
        setShareError(null);
      })
      .catch((err) => {
        setShareError(err instanceof Error ? err.message : 'Shared prompt unavailable');
        setPublicShared(null);
      });
  }, [shareSlug]);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [statusRes, modelsRes, libraryRes, adminRes, ctxRes, wsRes, wfRes] =
        await Promise.all([
          apiClient.getStatus(),
          apiClient.getModels(),
          apiClient.getLibrary(),
          apiClient.getAdminOverview(),
          apiClient.getContexts().catch(() => ({ items: [], conflicts: [] })),
          apiClient.getWorkspaces().catch(() => ({ workspaces: [], comments: [] })),
          apiClient.getWorkflows().catch(() => ({ workflows: [] })),
        ]);
      setGeminiConfigured(statusRes.geminiConfigured);
      setActiveEngineModel(statusRes.activeEngineModel);
      setModels(modelsRes.models);
      setPrompts(libraryRes.prompts);
      setCategories(libraryRes.categories);
      setTemplates(libraryRes.templates);
      setFolders(libraryRes.folders || []);
      setCollections(libraryRes.collections || []);
      setUsers(adminRes.users);
      setContexts(ctxRes.items);
      setWorkspaces(wsRes.workspaces);
      setWorkflows(wfRes.workflows);
    } catch (err) {
      console.error('Failed to initialize workspace:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) || users[0],
    [users, activeUserId]
  );

  const handleChangeActiveUser = (userId: string) => {
    setActiveUserId(userId);
    setActorId(userId);
    loadWorkspaceData();
  };

  const handleChangeWorkspace = (wsId: string) => {
    setActiveWorkspaceId(wsId);
    setWorkspaceId(wsId);
    loadWorkspaceData();
    const ws = workspaces.find((w) => w.id === wsId);
    if (ws) {
      showToast(isFa ? `فضای کاری به «${ws.name}» تغییر یافت.` : `Switched workspace to "${ws.name}".`);
    }
  };

  const handleSendToPlayground = (promptText: string) => {
    setPlaygroundDraft(promptText);
    setActiveTab('playground');
  };

  const handleSendToTesting = (promptText: string) => {
    setTestingDraft(promptText);
    setActiveTab('testing');
  };

  const handleSendToDebugger = (promptText: string) => {
    setDebuggerDraft(promptText);
    setActiveTab('debugger');
  };

  const handleSendToStudio = (params: {
    rawRequest: string;
    targetModelId?: string;
    activityType?: StudioSeedPayload['activityType'];
    clarifications?: Record<string, string>;
  }) => {
    setStudioSeed({
      seedId: Date.now(),
      rawRequest: params.rawRequest,
      targetModelId: params.targetModelId,
      activityType: params.activityType,
      clarifications: params.clarifications,
    });
    setActiveTab('studio');
  };

  const tabTitles: Record<WorkspaceTab, string> = {
    command_center: isFa ? 'مرکز فرماندهی هوشمند ۳.۰' : 'Intelligence Command Center',
    agents: isFa ? 'استودیو Agent هوشمند' : 'AI Agent Studio',
    multi_agent: isFa ? 'استودیو ارکستراسیون چندعاملی' : 'Multi-Agent Workflow Studio',
    evolution: isFa ? 'بهینه‌سازی تطبیقی پرامپت' : 'Adaptive Prompt Evolution',
    ab_testing: isFa ? 'آزمایشگاه A/B و بنچمارک' : 'A/B Testing & Benchmark Lab',
    quality_v3: isFa ? 'شاخص آمادگی کیفیت ۳.۰' : 'Quality Intelligence 3.0',
    multimodal: isFa ? 'مهندسی پرامپت چندرسانه‌ای' : 'Multimodal Prompt Studio',
    router: isFa ? 'مسیریاب هوشمند مدل' : 'Intelligent Model Router',
    knowledge_graph: isFa ? 'گراف دانش هوش مصنوعی' : 'AI Knowledge Graph',
    app_builder: isFa ? 'سازنده اپلیکیشن AI' : 'AI App Builder',
    marketplace: isFa ? 'مارکت‌پلیس پرامپت و ابزار' : 'Prompt Marketplace',
    governance: isFa ? 'حاکمیت سازمانی و ممیزی' : 'Enterprise Governance',
    integrations: isFa ? 'مرکز یکپارچه‌سازی و SDK' : 'Integration Hub & SDKs',
    observability: isFa ? 'رصد، حوادث و بازپخش اجرا' : 'Observability & Replay',
    billing: isFa ? 'اشتراک، سهمیه و صورتحساب' : 'Subscription & Billing',
    studio: ui.nav.studio,
    intelligence: isFa ? 'مرکز هوشمندی و تحلیل عمیق' : 'Smart Prompt Intelligence',
    optimizer: ui.nav.optimizer,
    compare: isFa ? 'مقایسه و تبدیل چندمدلی' : 'Multi-Model Compare & Convert',
    testing: isFa ? 'آزمایشگاه تست پرامپت' : 'Prompt Testing Lab',
    debugger: isFa ? 'دیباگر و تحلیل امنیتی' : 'Debugger & Security Audit',
    workflows: isFa ? 'استودیو گردش کار (DAG)' : 'Workflow Studio',
    tools: isFa ? 'ابزارهای تخصصی ۱۰گانه' : 'Expert Tools (A–J)',
    library: ui.nav.library,
    context: isFa ? 'کتابخانه دانش و کانتکست' : 'Knowledge & Context Library',
    models: ui.nav.models,
    playground: ui.nav.playground,
    analytics: isFa ? 'تحلیل عملکرد و هزینه' : 'Analytics & Cost Intelligence',
    team: isFa ? 'تیم، فضاهای کاری و اشتراک' : 'Workspaces, Team & Sharing',
    automation: isFa ? 'پروفایل شخصی و اتوماسیون' : 'Personal Profile & Automations',
    developer: isFa ? 'API توسعه‌دهندگان و وب‌هوک' : 'Developer API & Webhooks',
    admin: ui.nav.admin,
  };

  // Dedicated Public Share Read-Only View (?share=<slug>)
  if (shareSlug) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 p-6 flex items-start justify-center">
        <div className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-6 space-y-5 mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-emerald-500" />
              <div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {publicShared?.title || (isFa ? 'پرامپت اشتراک‌گذاری‌شده' : 'Shared Public Prompt')}
                </h1>
                <p className="text-xs text-slate-500">
                  PROMPTFORGE 3.0 · {isFa ? 'نمای خواندنی عمومی' : 'Read-Only Public View'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                window.history.replaceState({}, '', '/');
                setShareSlug(null);
              }}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              {isFa ? 'ورود به محیط کامل PROMPTFORGE' : 'Open Full Workspace'}
            </button>
          </div>

          {shareError ? (
            <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {shareError}
            </div>
          ) : publicShared ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {publicShared.targetModelId} · {publicShared.category}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(publicShared.content);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 1600);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {shareCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{shareCopied ? ui.common.copied : ui.common.copy}</span>
                </button>
              </div>
              <pre className="text-xs sm:text-sm font-mono whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-[#0B0E14] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                {publicShared.content}
              </pre>
            </div>
          ) : (
            <div className="h-40 rounded-lg bg-slate-200/60 dark:bg-slate-800/50 animate-pulse" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100">
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        locale={locale}
        onToggleLocale={() => setLocale((prev) => (prev === 'fa' ? 'en' : 'fa'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        users={users}
        activeUserId={activeUserId}
        onChangeActiveUser={handleChangeActiveUser}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onChangeWorkspace={handleChangeWorkspace}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        geminiConfigured={geminiConfigured}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean SaaS Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#0F131C]/95 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={isFa ? 'باز کردن منو' : 'Open navigation menu'}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {ui.brand}
              </span>
              <span className="mx-2">/</span>
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                {tabTitles[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label={isFa ? 'جستجوی سراسری' : 'Open Command Palette'}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="inline-flex items-center gap-0.5 font-mono text-[11px]">
                <Command className="w-3 h-3" />K
              </span>
            </button>

            {activeTab !== 'studio' && (
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                {isFa ? 'ساخت پرامپت جدید' : 'New Prompt'}
              </button>
            )}
            {activeTab === 'studio' && (
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap tabular-nums"
              >
                {ui.nav.library} ({prompts.filter((p) => !p.isDeleted).length})
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-44 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-64 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'command_center' && (
                <CommandCenter
                  locale={locale}
                  onNavigate={setActiveTab}
                  onOpenPromptInStudio={(rawRequest) => handleSendToStudio({ rawRequest })}
                />
              )}

              {activeTab === 'agents' && (
                <AgentStudio
                  locale={locale}
                  models={models}
                  contexts={contexts}
                  onRefreshParent={loadWorkspaceData}
                />
              )}

              {activeTab === 'multi_agent' && <MultiAgentStudio locale={locale} />}

              {activeTab === 'evolution' && (
                <AdaptiveOptimizationCenter
                  locale={locale}
                  models={models}
                  prompts={prompts.filter((p) => !p.isDeleted)}
                  onRefreshParent={loadWorkspaceData}
                />
              )}

              {activeTab === 'ab_testing' && <ABTestingLab locale={locale} models={models} />}

              {activeTab === 'quality_v3' && (
                <Quality3ReadinessPanel locale={locale} models={models} />
              )}

              {activeTab === 'multimodal' && (
                <MultimodalStudio
                  locale={locale}
                  models={models}
                  geminiConfigured={geminiConfigured}
                  onSendToStudio={(params) => handleSendToStudio(params)}
                />
              )}

              {activeTab === 'router' && (
                <ModelRouterStudio
                  locale={locale}
                  onUseModelInStudio={(params) => handleSendToStudio(params)}
                />
              )}

              {activeTab === 'knowledge_graph' && <KnowledgeGraphStudio locale={locale} />}

              {activeTab === 'app_builder' && <AppBuilderStudio locale={locale} />}

              {activeTab === 'marketplace' && (
                <PromptMarketplace locale={locale} models={models} />
              )}

              {activeTab === 'governance' && (
                <EnterpriseGovernanceCenter
                  locale={locale}
                  actorRole={activeUser?.role || 'admin'}
                />
              )}

              {activeTab === 'integrations' && <IntegrationHubAndSDK locale={locale} />}

              {activeTab === 'observability' && (
                <ObservabilityAndBillingCenter
                  key="observability"
                  locale={locale}
                  actorRole={activeUser?.role || 'admin'}
                  initialSection="observability"
                />
              )}

              {activeTab === 'billing' && (
                <ObservabilityAndBillingCenter
                  key="billing"
                  locale={locale}
                  actorRole={activeUser?.role || 'admin'}
                  initialSection="billing"
                />
              )}

              {activeTab === 'studio' && (
                <ArchitectStudio
                  locale={locale}
                  models={models}
                  recentPrompts={prompts.filter((p) => !p.isDeleted)}
                  categories={categories}
                  geminiConfigured={geminiConfigured}
                  onPromptSaved={loadWorkspaceData}
                  onSendToPlayground={handleSendToPlayground}
                  onSendToTesting={(txt) => handleSendToTesting(txt)}
                  onSendToDebugger={handleSendToDebugger}
                  activeContexts={contexts}
                  studioSeed={studioSeed}
                />
              )}

              {activeTab === 'intelligence' && (
                <IntelligenceCenter
                  locale={locale}
                  models={models}
                  contexts={contexts}
                  onSendToStudio={(params) => handleSendToStudio(params)}
                />
              )}

              {activeTab === 'optimizer' && (
                <PromptOptimizer
                  locale={locale}
                  models={models}
                  onPromptSaved={loadWorkspaceData}
                />
              )}

              {activeTab === 'compare' && (
                <MultiModelCompare locale={locale} models={models} />
              )}

              {activeTab === 'testing' && (
                <TestingLab
                  locale={locale}
                  models={models}
                  geminiConfigured={geminiConfigured}
                  initialPromptDraft={testingDraft}
                />
              )}

              {activeTab === 'debugger' && (
                <DebuggerAndSecurity
                  key={debuggerDraft || 'default'}
                  locale={locale}
                  initialPrompt={debuggerDraft}
                />
              )}

              {activeTab === 'workflows' && (
                <WorkflowStudio locale={locale} onRefreshParent={loadWorkspaceData} />
              )}

              {activeTab === 'tools' && (
                <ExpertTools locale={locale} geminiConfigured={geminiConfigured} />
              )}

              {activeTab === 'library' && (
                <PromptLibrary
                  locale={locale}
                  prompts={prompts}
                  models={models}
                  categories={categories}
                  templates={templates}
                  folders={folders}
                  collections={collections}
                  onRefresh={loadWorkspaceData}
                  onSendToPlayground={handleSendToPlayground}
                  onSendToTesting={(txt) => handleSendToTesting(txt)}
                  onSendToDebugger={handleSendToDebugger}
                />
              )}

              {activeTab === 'context' && (
                <ContextLibrary locale={locale} onRefreshParent={loadWorkspaceData} />
              )}

              {activeTab === 'models' && (
                <ModelRegistry
                  locale={locale}
                  models={models}
                  actorRole={activeUser?.role || 'admin'}
                  onRefresh={loadWorkspaceData}
                />
              )}

              {activeTab === 'playground' && (
                <PlaygroundAndBatch
                  locale={locale}
                  initialPrompt={playgroundDraft}
                  models={models}
                  templates={templates}
                  geminiConfigured={geminiConfigured}
                  activeEngineModel={activeEngineModel}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsAndCost
                  locale={locale}
                  onGoToAdmin={() => setActiveTab('admin')}
                />
              )}

              {activeTab === 'team' && (
                <TeamAndSharing
                  locale={locale}
                  prompts={prompts}
                  onSwitchWorkspace={handleChangeWorkspace}
                  onRefreshParent={loadWorkspaceData}
                />
              )}

              {activeTab === 'automation' && (
                <PersonalizationAndAutomation locale={locale} models={models} />
              )}

              {activeTab === 'developer' && (
                <DeveloperApiAndWebhooks
                  locale={locale}
                  actorRole={activeUser?.role || 'admin'}
                />
              )}

              {activeTab === 'admin' && (
                <AdminDashboard
                  locale={locale}
                  actorRole={activeUser?.role || 'admin'}
                  geminiConfigured={geminiConfigured}
                  models={models}
                  onRefreshParent={loadWorkspaceData}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        locale={locale}
        prompts={prompts}
        workflows={workflows}
        contexts={contexts}
        collections={collections}
        models={models}
        onNavigate={setActiveTab}
        onOpenPromptInStudio={(raw) => handleSendToStudio({ rawRequest: raw })}
      />

      {/* Non-intrusive Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 end-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label={isFa ? 'بستن اعلان' : 'Dismiss'}
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
