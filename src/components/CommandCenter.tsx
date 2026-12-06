import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CreditCard,
  GitBranch,
  Layers,
  Network,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';
import { UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';
import { WorkspaceTab } from './SidebarNav';

interface CommandCenterProps {
  locale: UILocale;
  onNavigate: (tab: WorkspaceTab) => void;
  onOpenPromptInStudio: (rawRequest: string) => void;
}

type CommandCenterData = Awaited<ReturnType<typeof apiClient.getCommandCenter>>;

export const CommandCenter: React.FC<CommandCenterProps> = ({
  locale,
  onNavigate,
  onOpenPromptInStudio,
}) => {
  const isFa = locale === 'fa';
  const [data, setData] = useState<CommandCenterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getCommandCenter();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load command center');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-44 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          <div className="h-44 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          <div className="h-44 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-5 flex items-center justify-between gap-4">
        <span className="text-sm text-rose-700 dark:text-rose-300">{error}</span>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium whitespace-nowrap shrink-0"
        >
          {isFa ? 'تلاش مجدد' : 'Retry'}
        </button>
      </div>
    );
  }

  if (!data) return null;

  const quickActions: Array<{
    tab: WorkspaceTab;
    labelFa: string;
    labelEn: string;
    descFa: string;
    descEn: string;
    icon: React.ReactNode;
  }> = [
    {
      tab: 'studio',
      labelFa: 'ساخت پرامپت هوشمند',
      labelEn: 'Architect Prompt',
      descFa: 'تحلیل و تولید ساختاریافته چندمدلی',
      descEn: 'Analyze & engineer multi-model prompt',
      icon: <Sparkles className="w-4 h-4 text-blue-500" />,
    },
    {
      tab: 'agents',
      labelFa: 'استودیو Agent هوشمند',
      labelEn: 'AI Agent Studio',
      descFa: 'ساخت و اجرای Agent با ابزار و حافظه',
      descEn: 'Build & execute bounded AI Agents',
      icon: <Bot className="w-4 h-4 text-emerald-500" />,
    },
    {
      tab: 'multi_agent',
      labelFa: 'گردش کار چند-Agent',
      labelEn: 'Multi-Agent Flows',
      descFa: 'طراحی گراف ۱۱گرهی و اجرای موازی',
      descEn: 'Visual 11-node multi-agent DAG pipelines',
      icon: <GitBranch className="w-4 h-4 text-indigo-500" />,
    },
    {
      tab: 'ab_testing',
      labelFa: 'آزمایشگاه A/B و بنچمارک',
      labelEn: 'A/B Testing Lab',
      descFa: 'مقایسه علمی چند نسخه با امتیازدهی دقیق',
      descEn: 'Compare prompt variants with metrics',
      icon: <Activity className="w-4 h-4 text-amber-500" />,
    },
    {
      tab: 'marketplace',
      labelFa: 'بازارچه پرامپت',
      labelEn: 'Prompt Marketplace',
      descFa: 'پرامپت‌های رایگان، تجاری و استودیو خالق',
      descEn: 'Discover, claim, or publish prompt packs',
      icon: <Store className="w-4 h-4 text-violet-500" />,
    },
    {
      tab: 'knowledge_graph',
      labelFa: 'گراف دانش پروژه',
      labelEn: 'Knowledge Graph',
      descFa: 'نقشه واقعی وابستگی پرامپت، مدل و ابزار',
      descEn: 'Live asset relationships & conflict audit',
      icon: <Network className="w-4 h-4 text-cyan-500" />,
    },
  ];

  const quotaPct = Math.min(
    100,
    Math.round((data.stats.requestsToday / Math.max(1, data.stats.dailyOrgLimit)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
            <Layers className="w-4 h-4" />
            <span>PROMPTFORGE 3.0 · AI Prompt Engineering OS</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {isFa ? 'مرکز فرماندهی هوشمند' : 'Intelligence Command Center'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isFa
              ? `موتور فعال سرور: ${data.activeEngineModel} · پلن فعلی: ${data.plan.name}`
              : `Active Server Engine: ${data.activeEngineModel} · Active Plan: ${data.plan.name}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isFa ? 'به‌روزرسانی' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isFa ? 'مهندسی پرامپت جدید' : 'New Prompt'}</span>
          </button>
        </div>
      </div>

      {/* Real KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isFa ? 'پرامپت‌های فضای کاری' : 'Workspace Prompts'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
            {data.stats.promptsCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {isFa ? `میانگین کیفیت: ${data.stats.averageQualityScore}/100` : `Avg Score: ${data.stats.averageQualityScore}/100`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isFa ? 'Agentهای فعال' : 'Active Agents'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {data.stats.agentsCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {isFa ? `جریان چند-Agent: ${data.stats.multiAgentFlowsCount}` : `Multi-Agent Flows: ${data.stats.multiAgentFlowsCount}`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isFa ? 'در انتظار تأیید انسانی' : 'Pending Approvals'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {data.stats.pendingApprovalsCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {isFa ? 'حالت نظارت انسانی' : 'Human Approval Gates'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isFa ? 'مصرف سهمیه روزانه' : 'Daily Request Quota'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
            {data.stats.requestsToday} / {data.stats.dailyOrgLimit}
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 mt-2 overflow-hidden">
            <div className="h-full bg-blue-600" style={{ width: `${quotaPct}%` }} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isFa ? 'رخدادهای باز سیستم' : 'Open Incidents'}
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              data.stats.openIncidentsCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {data.stats.openIncidentsCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('observability')}
            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline mt-1"
          >
            {isFa ? 'مشاهده مرکز پایش' : 'Open Observability'}
          </button>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Zap className="w-4 h-4 text-blue-500" />
          <span>{isFa ? 'ابزارهای کلیدی PROMPTFORGE 3.0' : 'Core 3.0 Studios & Quick Actions'}</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickActions.map((qa) => (
            <button
              key={qa.tab}
              type="button"
              onClick={() => onNavigate(qa.tab)}
              className="text-start rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 hover:border-blue-500/60 transition-colors space-y-1.5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {qa.icon}
                <span>{isFa ? qa.labelFa : qa.labelEn}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isFa ? qa.descFa : qa.descEn}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Three Real Operational Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Prompts */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isFa ? 'پرامپت‌های اخیر' : 'Recent Prompts'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              {isFa ? 'همه' : 'View all'}
            </button>
          </div>
          {data.recentPrompts.length === 0 ? (
            <p className="text-xs text-slate-500">{isFa ? 'پرامپتی در این فضا ثبت نشده است.' : 'No prompts in this workspace yet.'}</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentPrompts.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenPromptInStudio(p.rawRequest)}
                      className="text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-blue-500 truncate block max-w-full text-start"
                    >
                      {p.title}
                    </button>
                    <div className="text-[11px] text-slate-400 truncate">
                      {p.targetModelId} · {p.category}
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                    {p.qualityReport?.overallScore || 0}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Agents & Multi-Agent Pipelines */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isFa ? 'Agentها و پایپ‌لاین‌ها' : 'Agents & Multi-Agent Flows'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('agents')}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              {isFa ? 'مدیریت' : 'Manage'}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.activeAgents.map((a) => (
              <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {a.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {a.modelId} · {a.allowedToolIds.length} {isFa ? 'ابزار' : 'tools'}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500 shrink-0">
                  {a.autonomyLevel}
                </span>
              </div>
            ))}
            {data.multiAgentWorkflows.map((mwf) => (
              <div key={mwf.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400 truncate">
                    {mwf.name}
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    {mwf.nodes.length} {isFa ? 'گره' : 'nodes'} · {mwf.edges.length} {isFa ? 'اتصال' : 'edges'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('multi_agent')}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                >
                  {isFa ? 'باز کردن' : 'Open'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Notifications, Approvals & Governance */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isFa ? 'اعلان‌ها و ممیزی سیستم' : 'Approvals & Audit Stream'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('governance')}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              {isFa ? 'حاکمیت سازمانی' : 'Governance'}
            </button>
          </div>

          {data.pendingApprovals.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {data.pendingApprovals.length}{' '}
                  {isFa ? 'مورد منتظر تأیید انسانی' : 'item(s) awaiting human approval'}
                </span>
              </div>
              {data.pendingApprovals.slice(0, 2).map((pa) => (
                <div key={pa.id} className="text-[11px] text-amber-700/90 dark:text-amber-300/90 truncate">
                  · [{pa.type}] {pa.title}
                </div>
              ))}
            </div>
          )}

          {data.openIncidents.length > 0 && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{data.openIncidents[0].title}</span>
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentAuditEvents.slice(0, 4).map((ev) => (
              <div key={ev.id} className="py-2 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {ev.action}
                  </span>
                  <span className="text-[11px] text-slate-400">{ev.outcome}</span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">{ev.detail}</div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" />
              <span>{data.plan.name}</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-blue-600 dark:text-blue-400 hover:underline"
            >
              {isFa ? 'مدیریت اشتراک' : 'Billing & Limits'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
