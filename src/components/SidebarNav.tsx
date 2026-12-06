import React from 'react';
import { getUI } from '../core/i18n';
import { SystemUser, TeamWorkspace, ThemeMode, UILocale } from '../core/types';
import {
  Activity,
  Blocks,
  Bot,
  Brain,
  Bug,
  Code2,
  Columns3,
  Command,
  Cpu,
  CreditCard,
  Database,
  Eye,
  FlaskConical,
  FolderKanban,
  GitBranch,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutDashboard,
  Moon,
  Network,
  Plug,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Terminal,
  TrendingUp,
  Users,
  Wand2,
  Workflow,
  Wrench,
  X,
} from 'lucide-react';

export type WorkspaceTab =
  | 'command_center'
  | 'agents'
  | 'multi_agent'
  | 'evolution'
  | 'ab_testing'
  | 'quality_v3'
  | 'multimodal'
  | 'router'
  | 'knowledge_graph'
  | 'app_builder'
  | 'marketplace'
  | 'governance'
  | 'integrations'
  | 'observability'
  | 'billing'
  | 'studio'
  | 'intelligence'
  | 'optimizer'
  | 'compare'
  | 'testing'
  | 'debugger'
  | 'workflows'
  | 'tools'
  | 'library'
  | 'context'
  | 'models'
  | 'playground'
  | 'analytics'
  | 'team'
  | 'automation'
  | 'developer'
  | 'admin';

interface SidebarNavProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  locale: UILocale;
  onToggleLocale: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  users: SystemUser[];
  activeUserId: string;
  onChangeActiveUser: (userId: string) => void;
  workspaces: TeamWorkspace[];
  activeWorkspaceId: string;
  onChangeWorkspace: (workspaceId: string) => void;
  onOpenCommandPalette: () => void;
  geminiConfigured: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onSelectTab,
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
  users,
  activeUserId,
  onChangeActiveUser,
  workspaces,
  activeWorkspaceId,
  onChangeWorkspace,
  onOpenCommandPalette,
  geminiConfigured,
  mobileOpen,
  onCloseMobile,
}) => {
  const ui = getUI(locale);
  const isFa = locale === 'fa';

  const navGroups: Array<{
    titleFa: string;
    titleEn: string;
    items: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }>;
  }> = [
    {
      titleFa: 'سیستم‌عامل هوشمند ۳.۰',
      titleEn: 'AI OS & Autonomous Agents',
      items: [
        {
          id: 'command_center',
          label: isFa ? 'مرکز فرماندهی هوشمند' : 'Command Center',
          icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'agents',
          label: isFa ? 'استودیو Agent هوشمند' : 'AI Agent Studio',
          icon: <Bot className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'multi_agent',
          label: isFa ? 'ارکستراسیون چندعاملی' : 'Multi-Agent Studio',
          icon: <GitBranch className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'evolution',
          label: isFa ? 'بهینه‌سازی تطبیقی' : 'Prompt Evolution',
          icon: <TrendingUp className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'ab_testing',
          label: isFa ? 'آزمایشگاه A/B و بنچمارک' : 'A/B & Benchmark Lab',
          icon: <FlaskConical className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'app_builder',
          label: isFa ? 'سازنده اپلیکیشن AI' : 'AI App Builder',
          icon: <Blocks className="w-4 h-4 shrink-0" />,
        },
      ],
    },
    {
      titleFa: 'مهندسی و کیفیت پرامپت',
      titleEn: 'Prompt Architecture & Studio',
      items: [
        { id: 'studio', label: ui.nav.studio, icon: <Sparkles className="w-4 h-4 shrink-0" /> },
        {
          id: 'intelligence',
          label: isFa ? 'تحلیل عمیق و پرسش‌گری' : 'Smart Intelligence',
          icon: <Brain className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'quality_v3',
          label: isFa ? 'شاخص آمادگی کیفیت ۳.۰' : 'Quality Intelligence 3.0',
          icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'multimodal',
          label: isFa ? 'استودیو چندرسانه‌ای' : 'Multimodal Studio',
          icon: <ImageIcon className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'router',
          label: isFa ? 'مسیریاب هوشمند مدل' : 'Smart Model Router',
          icon: <Route className="w-4 h-4 shrink-0" />,
        },
        { id: 'optimizer', label: ui.nav.optimizer, icon: <Wand2 className="w-4 h-4 shrink-0" /> },
        {
          id: 'compare',
          label: isFa ? 'مقایسه و تبدیل مدل‌ها' : 'Multi-Model Compare',
          icon: <Columns3 className="w-4 h-4 shrink-0" />,
        },
      ],
    },
    {
      titleFa: 'تست، دیباگ و گردش کار',
      titleEn: 'Testing, Debug & Flows',
      items: [
        {
          id: 'testing',
          label: isFa ? 'آزمایشگاه تست پرامپت' : 'Testing Lab',
          icon: <FlaskConical className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'debugger',
          label: isFa ? 'دیباگر و امنیت پرامپت' : 'Debugger & Security',
          icon: <Bug className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'workflows',
          label: isFa ? 'استودیو گردش کار (DAG)' : 'Workflow Studio',
          icon: <Workflow className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'tools',
          label: isFa ? 'ابزارهای تخصصی ۱۰گانه' : 'Expert Tools (A–J)',
          icon: <Wrench className="w-4 h-4 shrink-0" />,
        },
        { id: 'playground', label: ui.nav.playground, icon: <Terminal className="w-4 h-4 shrink-0" /> },
      ],
    },
    {
      titleFa: 'بازار، دانش و گراف',
      titleEn: 'Marketplace & Knowledge',
      items: [
        {
          id: 'marketplace',
          label: isFa ? 'مارکت‌پلیس پرامپت' : 'Prompt Marketplace',
          icon: <Store className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'knowledge_graph',
          label: isFa ? 'گراف دانش هوش مصنوعی' : 'AI Knowledge Graph',
          icon: <Network className="w-4 h-4 shrink-0" />,
        },
        { id: 'library', label: ui.nav.library, icon: <FolderKanban className="w-4 h-4 shrink-0" /> },
        {
          id: 'context',
          label: isFa ? 'منابع دانش و کانتکست' : 'Context Library',
          icon: <Database className="w-4 h-4 shrink-0" />,
        },
        { id: 'models', label: ui.nav.models, icon: <Cpu className="w-4 h-4 shrink-0" /> },
      ],
    },
    {
      titleFa: 'حاکمیت، توسعه و رصد',
      titleEn: 'Governance, Dev & Ops',
      items: [
        {
          id: 'governance',
          label: isFa ? 'حاکمیت سازمانی و امنیت' : 'Enterprise Governance',
          icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'observability',
          label: isFa ? 'رصد، حوادث و بازپخش' : 'Observability & Replay',
          icon: <Eye className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'billing',
          label: isFa ? 'اشتراک، سهمیه و صورتحساب' : 'Plans & Billing',
          icon: <CreditCard className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'integrations',
          label: isFa ? 'مرکز یکپارچه‌سازی و SDK' : 'Integrations & SDK',
          icon: <Plug className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'analytics',
          label: isFa ? 'تحلیل عملکرد و هزینه' : 'Analytics & Cost',
          icon: <Activity className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'team',
          label: isFa ? 'تیم، نظرات و اشتراک' : 'Team & Sharing',
          icon: <Users className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'automation',
          label: isFa ? 'پروفایل و اتوماسیون' : 'Profile & Automation',
          icon: <Workflow className="w-4 h-4 shrink-0" />,
        },
        {
          id: 'developer',
          label: isFa ? 'API و وب‌هوک‌ها' : 'Developer API',
          icon: <Code2 className="w-4 h-4 shrink-0" />,
        },
        { id: 'admin', label: ui.nav.admin, icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
      ],
    },
  ];

  const content = (
    <div className="flex flex-col h-full justify-between p-3.5 bg-white dark:bg-[#0F131C] border-e border-slate-200 dark:border-slate-800/90 overflow-y-auto">
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
                {ui.brand} 3.0
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={isFa ? 'بستن منو' : 'Close menu'}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Search / Command Palette Trigger */}
        <button
          type="button"
          onClick={() => {
            onOpenCommandPalette();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] text-xs text-slate-500 dark:text-slate-400 hover:border-blue-500/60 hover:text-slate-800 dark:hover:text-slate-200 transition-colors whitespace-nowrap"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isFa ? 'جستجو و پرش سریع...' : 'Quick Search...'}</span>
          </span>
          <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-slate-400 shrink-0">
            <Command className="w-3 h-3" />K
          </span>
        </button>

        {/* Workspace Switcher */}
        {workspaces.length > 0 && (
          <div className="space-y-1 px-0.5">
            <label
              htmlFor="active_workspace_select"
              className="block px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400"
            >
              {isFa ? 'فضای کاری فعال' : 'Active Workspace'}
            </label>
            <select
              id="active_workspace_select"
              value={activeWorkspaceId}
              onChange={(e) => onChangeWorkspace(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="space-y-4" aria-label={isFa ? 'ناوبری اصلی' : 'Primary Navigation'}>
          {navGroups.map((group) => (
            <div key={group.titleEn} className="space-y-1">
              <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {isFa ? group.titleFa : group.titleEn}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="space-y-3 pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#161C28] border border-slate-200/80 dark:border-slate-800">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isFa ? 'وضعیت موتور هوش مصنوعی' : 'AI Engine Status'}
          </div>
          <div className="text-xs font-medium text-slate-800 dark:text-slate-200 mt-0.5">
            {geminiConfigured
              ? isFa
                ? 'متصل (Gemini Server Engine)'
                : 'Connected (Gemini Server)'
              : isFa
              ? 'حالت محدود (Template Mode)'
              : 'Limited (Template Mode)'}
          </div>
        </div>

        {users.length > 0 && (
          <div className="space-y-1">
            <label
              htmlFor="active_role_select"
              className="block px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              {isFa ? 'حساب / نقش فعال (RBAC)' : 'Active Role (RBAC)'}
            </label>
            <select
              id="active_role_select"
              value={activeUserId}
              onChange={(e) => onChangeActiveUser(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Moon className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{theme === 'dark' ? ui.common.lightMode : ui.common.darkMode}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLocale}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Languages className="w-3.5 h-3.5 shrink-0" />
            <span>{locale === 'fa' ? 'EN' : 'FA'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {content}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{content}</aside>
        </div>
      )}
    </>
  );
};
