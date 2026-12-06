import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  History,
  Play,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  AgentDefinition,
  AgentExecutionRecord,
  AgentToolDefinition,
  ModelProfile,
  UILocale,
  WorkspaceContextItem,
} from '../core/types';
import { apiClient } from '../services/apiClient';

interface AgentStudioProps {
  locale: UILocale;
  models: ModelProfile[];
  contexts: WorkspaceContextItem[];
  onRefreshParent?: () => void;
}

type AgentTemplateItem = Awaited<ReturnType<typeof apiClient.getAgents>>['templates'][number];

export const AgentStudio: React.FC<AgentStudioProps> = ({
  locale,
  models,
  contexts,
  onRefreshParent,
}) => {
  const isFa = locale === 'fa';
  const [agents, setAgents] = useState<AgentDefinition[]>([]);
  const [templates, setTemplates] = useState<AgentTemplateItem[]>([]);
  const [tools, setTools] = useState<AgentToolDefinition[]>([]);
  const [executions, setExecutions] = useState<AgentExecutionRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'config' | 'run' | 'versions' | 'templates'>('config');

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rolePersona, setRolePersona] = useState('');
  const [mission, setMission] = useState('');
  const [systemInstructions, setSystemInstructions] = useState('');
  const [modelId, setModelId] = useState('anthropic-claude');
  const [allowedToolIds, setAllowedToolIds] = useState<string[]>(['context_lookup', 'prompt_quality_evaluator']);
  const [knowledgeContextIds, setKnowledgeContextIds] = useState<string[]>([]);
  const [autonomyLevel, setAutonomyLevel] = useState<AgentDefinition['autonomyLevel']>('semi_autonomous');
  const [maxSteps, setMaxSteps] = useState(6);
  const [isPublished, setIsPublished] = useState(false);
  const [memKey, setMemKey] = useState('');
  const [memValue, setMemValue] = useState('');
  const [memory, setMemory] = useState<AgentDefinition['memory']>([]);

  // Execution state
  const [testInput, setTestInput] = useState('');
  const [triggerToolId, setTriggerToolId] = useState('');
  const [activeExec, setActiveExec] = useState<AgentExecutionRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadIntoForm = (agent: AgentDefinition) => {
    setSelectedId(agent.id);
    setName(agent.name);
    setDescription(agent.description);
    setRolePersona(agent.rolePersona);
    setMission(agent.mission);
    setSystemInstructions(agent.systemInstructions);
    setModelId(agent.modelId);
    setAllowedToolIds(agent.allowedToolIds);
    setKnowledgeContextIds(agent.knowledgeContextIds);
    setAutonomyLevel(agent.autonomyLevel);
    setMaxSteps(agent.maxSteps);
    setIsPublished(agent.isPublished);
    setMemory(agent.memory || []);
  };

  const loadData = useCallback(async () => {
    try {
      const res = await apiClient.getAgents();
      setAgents(res.agents);
      setTemplates(res.templates);
      setTools(res.tools);
      setExecutions(res.executions);
      if (res.agents.length > 0 && !selectedId) {
        loadIntoForm(res.agents[0]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load agents');
    }
  }, [selectedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleNewBlank = () => {
    setSelectedId('');
    setName(isFa ? 'Agent اختصاصی جدید' : 'New Custom Agent');
    setDescription('');
    setRolePersona('Senior Domain Specialist');
    setMission('Solve structured domain tasks safely and deterministically.');
    setSystemInstructions('Always validate inputs, cite grounded context, and state assumptions explicitly.');
    setModelId('anthropic-claude');
    setAllowedToolIds(['context_lookup', 'security_scanner']);
    setKnowledgeContextIds([]);
    setAutonomyLevel('semi_autonomous');
    setMaxSteps(6);
    setIsPublished(false);
    setMemory([]);
    setActiveSubTab('config');
  };

  const handleUseTemplate = (tpl: AgentTemplateItem) => {
    setSelectedId('');
    setName(isFa ? tpl.nameFa : tpl.nameEn);
    setDescription(isFa ? tpl.descriptionFa : tpl.descriptionEn);
    setRolePersona(tpl.rolePersona);
    setMission(tpl.mission);
    setSystemInstructions(tpl.systemInstructions);
    setModelId(tpl.recommendedModelId);
    setAllowedToolIds(tpl.defaultToolIds);
    setAutonomyLevel(tpl.autonomyLevel);
    setActiveSubTab('config');
    setStatusMsg(isFa ? 'الگو بارگذاری شد. برای ثبت روی «ذخیره Agent» کلیک کنید.' : 'Template loaded. Click Save Agent to create.');
  };

  const handleSave = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiClient.saveAgent({
        id: selectedId || undefined,
        name,
        description,
        rolePersona,
        mission,
        systemInstructions,
        modelId,
        allowedToolIds,
        knowledgeContextIds,
        memory,
        autonomyLevel,
        maxSteps,
        isPublished,
      });
      setStatusMsg(isFa ? 'Agent با موفقیت ذخیره شد.' : 'Agent saved successfully.');
      await loadData();
      loadIntoForm(res.agent);
      onRefreshParent?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save agent');
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async () => {
    if (!selectedId) return;
    setBusy(true);
    try {
      const res = await apiClient.duplicateAgent(selectedId);
      await loadData();
      loadIntoForm(res.agent);
      setStatusMsg(isFa ? 'کپی Agent ایجاد شد.' : 'Agent duplicated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Duplicate failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await apiClient.deleteAgent(id);
      if (selectedId === id) setSelectedId('');
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const handleRunAgent = async () => {
    if (!selectedId || !testInput.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.executeAgent(selectedId, {
        userInput: testInput,
        triggerToolId: triggerToolId || undefined,
      });
      setActiveExec(res.execution);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Agent execution failed');
    } finally {
      setBusy(false);
    }
  };

  const handleApproval = async (execId: string, approved: boolean) => {
    setBusy(true);
    try {
      const res = await apiClient.approveAgentExecution(execId, approved);
      setActiveExec(res.execution);
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const selectedAgent = agents.find((a) => a.id === selectedId);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Bot className="w-5 h-5 text-emerald-500" />
            <span>{isFa ? 'استودیوی ساخت و اجرای AI Agent هوشمند' : 'Autonomous AI Agent Studio'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'طراحی Agent اختصاصی با رجیستری ابزار امن، حافظه، دانش پروژه و دروازه تأیید انسانی.'
              : 'Configure role, bounded tools allowlist, workspace knowledge, memory, and human approval gates.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('templates')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {isFa ? `۱۲ الگوی آماده (${templates.length})` : `12 Agent Templates (${templates.length})`}
          </button>
          <button
            type="button"
            onClick={handleNewBlank}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isFa ? 'Agent جدید' : 'New Agent'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List of Workspace Agents */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3 h-fit">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {isFa ? 'Agentهای فضای کاری' : 'Workspace Agents'} ({agents.length})
          </div>
          {agents.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isFa ? 'هنوز Agentای نساخته‌اید. از ۱۲ الگو استفاده کنید.' : 'No agents yet. Pick a template or create one.'}
            </p>
          ) : (
            <div className="space-y-2">
              {agents.map((ag) => (
                <div
                  key={ag.id}
                  onClick={() => loadIntoForm(ag)}
                  className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                    selectedId === ag.id
                      ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {ag.name}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(ag.id);
                      }}
                      aria-label="Delete agent"
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">{ag.rolePersona}</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1 flex items-center justify-between">
                    <span>{ag.modelId}</span>
                    <span>
                      {ag.allowedToolIds.length} {isFa ? 'ابزار' : 'tools'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Main Workbench */}
        <div className="lg:col-span-8 space-y-4">
          {/* Sub-tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            {(
              [
                ['config', isFa ? 'پیکربندی و ابزارها' : 'Configure & Tools'],
                ['run', isFa ? 'اجرا و گام‌به‌گام (Logs)' : 'Execute & Logs'],
                ['versions', isFa ? 'نسخه‌ها و حافظه' : 'Versions & Memory'],
                ['templates', isFa ? 'الگوهای تخصصی (۱۲)' : '12 Specialized Templates'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSubTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                  activeSubTab === id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {statusMsg && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {activeSubTab === 'templates' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.templateId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-blue-600 dark:text-blue-400">
                      {isFa ? tpl.categoryFa : tpl.categoryEn}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {isFa ? tpl.nameFa : tpl.nameEn}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isFa ? tpl.descriptionFa : tpl.descriptionEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUseTemplate(tpl)}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90"
                  >
                    {isFa ? 'استفاده از این الگو' : 'Load Template'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeSubTab === 'config' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {isFa ? 'نام Agent' : 'Agent Name'}
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {isFa ? 'مدل هوش مصنوعی' : 'Target AI Model'}
                  </label>
                  <select
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {isFa ? 'نقش و شخصیت (Role Persona)' : 'Role Persona'}
                  </label>
                  <input
                    value={rolePersona}
                    onChange={(e) => setRolePersona(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {isFa ? 'سطح استقلال (Autonomy)' : 'Autonomy Level'}
                  </label>
                  <select
                    value={autonomyLevel}
                    onChange={(e) =>
                      setAutonomyLevel(e.target.value as AgentDefinition['autonomyLevel'])
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="supervised">
                      {isFa ? 'تحت نظارت (نیازمند تأیید نوشتن)' : 'Supervised (Approve writes)'}
                    </option>
                    <option value="semi_autonomous">
                      {isFa ? 'نیمه‌مستقل (تأیید ابزار حساس)' : 'Semi-Autonomous (Approve sensitive)'}
                    </option>
                    <option value="autonomous_bounded">
                      {isFa ? 'مستقل محدود (با سقف بودجه)' : 'Autonomous Bounded'}
                    </option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {isFa ? 'مأموریت اصلی (Mission)' : 'Primary Mission'}
                </label>
                <input
                  value={mission}
                  onChange={(e) => setMission(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {isFa ? 'دستورالعمل‌های سیستمی (System Instructions)' : 'System Instructions'}
                </label>
                <textarea
                  rows={4}
                  value={systemInstructions}
                  onChange={(e) => setSystemInstructions(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Tool Registry Allowlist */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-blue-500" />
                  <span>{isFa ? 'ابزارهای مجاز Agent (Tool Allowlist)' : 'Allowed Tools (Strict Allowlist)'}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {tools.map((t) => {
                    const checked = allowedToolIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setAllowedToolIds((prev) =>
                              prev.includes(t.id)
                                ? prev.filter((x) => x !== t.id)
                                : [...prev, t.id]
                            )
                          }
                          className="mt-0.5"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {t.name}{' '}
                            <span className="text-[10px] font-mono text-slate-400">
                              ({t.permissionLevel}{t.requiresApproval ? ' · approval' : ''})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {isFa ? t.descriptionFa : t.descriptionEn}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Knowledge Sources */}
              {contexts.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isFa ? 'منابع دانش متصل (Workspace Contexts)' : 'Linked Knowledge Sources'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {contexts.map((c) => {
                      const active = knowledgeContextIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setKnowledgeContextIds((prev) =>
                              prev.includes(c.id)
                                ? prev.filter((x) => x !== c.id)
                                : [...prev, c.id]
                            )
                          }
                          className={`px-2.5 py-1 rounded-md border text-xs ${
                            active
                              ? 'border-blue-500 bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {c.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                  />
                  <span>{isFa ? 'انتشار در فضای کاری' : 'Published in Workspace'}</span>
                </label>

                <div className="flex items-center gap-2">
                  {selectedId && (
                    <button
                      type="button"
                      onClick={handleDuplicate}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isFa ? 'کپی' : 'Duplicate'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={busy || !name.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isFa ? 'ذخیره Agent' : 'Save Agent'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'run' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isFa ? 'آزمایش و اجرای گام‌به‌گام Agent' : 'Test & Execute Agent'}
                </div>
                <textarea
                  rows={3}
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder={
                    isFa
                      ? 'ورودی یا مسئله را برای Agent بنویسید (مثلاً تحلیل امنیتی یک API یا طراحی ساختار)...'
                      : 'Enter task or prompt input for this agent...'
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs text-slate-900 dark:text-slate-100"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={triggerToolId}
                    onChange={(e) => setTriggerToolId(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="">
                      {isFa ? 'انتخاب خودکار از ابزارهای مجاز' : 'Auto-run allowed safe tools'}
                    </option>
                    {allowedToolIds.map((tId) => (
                      <option key={tId} value={tId}>
                        Force Tool: {tId}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy || !selectedId || !testInput.trim()}
                    onClick={handleRunAgent}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{busy ? (isFa ? 'در حال اجرا...' : 'Running...') : isFa ? 'اجرای Agent' : 'Execute Agent'}</span>
                  </button>
                </div>
              </div>

              {activeExec && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Execution: <span className="font-mono">{activeExec.executionId}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Mode: {activeExec.mode} · Status: {activeExec.status} · Tokens:{' '}
                        <span className="font-mono tabular-nums">{activeExec.totalTokens}</span>
                      </div>
                    </div>

                    {activeExec.status === 'awaiting_approval' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproval(activeExec.executionId, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isFa ? 'تأیید و ادامه' : 'Approve & Continue'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproval(activeExec.executionId, false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isFa ? 'رد عملیات' : 'Reject'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Step Logs */}
                  <div className="space-y-2">
                    {activeExec.steps.map((st) => (
                      <div
                        key={st.stepNumber}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {st.stepNumber}. {st.title}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {st.status} · {st.durationMs}ms
                          </span>
                        </div>
                        <p className="text-slate-500">{st.detail}</p>
                        {st.toolOutput && (
                          <pre className="text-[11px] font-mono bg-white dark:bg-[#131822] p-2 rounded border border-slate-200 dark:border-slate-800 whitespace-pre-wrap">
                            {st.toolOutput}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>

                  {activeExec.finalOutput && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {isFa ? 'خروجی نهایی Agent' : 'Final Agent Output'}
                      </div>
                      <pre className="text-xs font-mono whitespace-pre-wrap bg-slate-50 dark:bg-[#0B0E14] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                        {activeExec.finalOutput}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {executions.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isFa ? 'تاریخچه اجراهای اخیر' : 'Recent Executions'}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {executions.slice(0, 6).map((ex) => (
                      <button
                        key={ex.executionId}
                        type="button"
                        onClick={() => setActiveExec(ex)}
                        className="w-full py-2 flex items-center justify-between text-xs text-start hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded"
                      >
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {ex.agentName} — {ex.userInput.slice(0, 50)}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {ex.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeSubTab === 'versions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Memory Manager */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-blue-500" />
                  <span>{isFa ? 'حافظه اختصاصی Agent' : 'Dedicated Agent Memory'}</span>
                </div>
                <div className="flex gap-2">
                  <input
                    value={memKey}
                    onChange={(e) => setMemKey(e.target.value)}
                    placeholder="Key"
                    className="w-1/3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={memValue}
                    onChange={(e) => setMemValue(e.target.value)}
                    placeholder="Value"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!memKey.trim() || !memValue.trim()) return;
                      setMemory((prev) => [
                        ...prev,
                        {
                          id: `mem_${Date.now()}`,
                          key: memKey.trim(),
                          value: memValue.trim(),
                          updatedAt: new Date().toISOString(),
                        },
                      ]);
                      setMemKey('');
                      setMemValue('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    +
                  </button>
                </div>
                <div className="space-y-1.5">
                  {memory.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between text-xs bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800"
                    >
                      <span className="truncate">
                        <strong className="font-mono">{m.key}:</strong> {m.value}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMemory((prev) => prev.filter((x) => x.id !== m.id))}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Version History */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{isFa ? 'تاریخچه نسخه‌های Agent' : 'Agent Version History'}</span>
                </div>
                {selectedAgent?.versions.map((v) => (
                  <div
                    key={v.versionId}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span>v{v.versionNumber}</span>
                      <span className="text-slate-400">{v.modelId}</span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">{v.changeNote}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
