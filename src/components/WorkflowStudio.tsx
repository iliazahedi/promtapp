import React, { useEffect, useState } from 'react';
import { validateWorkflowGraph } from '../core/debuggerAndSecurity';
import {
  UILocale,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeType,
} from '../core/types';
import { apiClient } from '../services/apiClient';
import {
  AlertCircle,
  CheckCircle2,
  CopyPlus,
  GitBranch,
  Loader2,
  PauseCircle,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';

interface WorkflowStudioProps {
  locale: UILocale;
  onRefreshParent?: () => void;
}

const NODE_TYPE_LABELS: Record<WorkflowNodeType, { fa: string; en: string }> = {
  input: { fa: 'ورودی (Input)', en: 'Input' },
  prompt: { fa: 'پرامپت (Prompt)', en: 'Prompt' },
  ai_model: { fa: 'مدل AI', en: 'AI Model' },
  analysis: { fa: 'تحلیل (Analysis)', en: 'Analysis' },
  condition: { fa: 'شرط (Condition)', en: 'Condition' },
  validation: { fa: 'اعتبارسنجی', en: 'Validation' },
  human_review: { fa: 'بازبینی انسانی', en: 'Human Review' },
  output: { fa: 'خروجی (Output)', en: 'Output' },
};

export const WorkflowStudio: React.FC<WorkflowStudioProps> = ({ locale, onRefreshParent }) => {
  const isFa = locale === 'fa';
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxSteps, setMaxSteps] = useState(12);
  const [timeoutMs, setTimeoutMs] = useState(60000);
  const [nodes, setNodes] = useState<WorkflowNode[]>([]);
  const [edges, setEdges] = useState<WorkflowEdge[]>([]);

  const [initialInput, setInitialInput] = useState(
    'Design an enterprise SaaS analytics dashboard for retail operations.'
  );
  const [edgeFrom, setEdgeFrom] = useState('');
  const [edgeTo, setEdgeTo] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadWorkflows = async () => {
    try {
      const res = await apiClient.getWorkflows();
      setWorkflows(res.workflows);
      if (res.workflows.length > 0 && !selectedId) {
        selectWorkflow(res.workflows[0]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workflows');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflows();
  }, []);

  const selectWorkflow = (wf: WorkflowDefinition) => {
    setSelectedId(wf.id);
    setName(wf.name);
    setDescription(wf.description);
    setMaxSteps(wf.maxSteps);
    setTimeoutMs(wf.timeoutMs);
    setNodes(wf.nodes);
    setEdges(wf.edges);
    if (wf.nodes.length >= 2) {
      setEdgeFrom(wf.nodes[0].id);
      setEdgeTo(wf.nodes[1].id);
    }
  };

  const handleNew = () => {
    const n1: WorkflowNode = { id: `n_${Date.now()}_1`, type: 'input', label: '1. Input', x: 40, y: 60 };
    const n2: WorkflowNode = {
      id: `n_${Date.now()}_2`,
      type: 'prompt',
      label: '2. Prompt Step',
      promptTemplate: 'Analyze and summarize:\n{{input}}',
      x: 240,
      y: 60,
    };
    const n3: WorkflowNode = { id: `n_${Date.now()}_3`, type: 'output', label: '3. Output', x: 440, y: 60 };
    setSelectedId('');
    setName(isFa ? 'گردش کار جدید' : 'New Workflow Pipeline');
    setDescription('');
    setMaxSteps(12);
    setTimeoutMs(60000);
    setNodes([n1, n2, n3]);
    setEdges([
      { id: `e_${Date.now()}_1`, fromNodeId: n1.id, toNodeId: n2.id },
      { id: `e_${Date.now()}_2`, fromNodeId: n2.id, toNodeId: n3.id },
    ]);
    setEdgeFrom(n1.id);
    setEdgeTo(n2.id);
  };

  const addNode = (type: WorkflowNodeType) => {
    const id = `n_${Date.now()}_${nodes.length + 1}`;
    const label = `${nodes.length + 1}. ${isFa ? NODE_TYPE_LABELS[type].fa : NODE_TYPE_LABELS[type].en}`;
    const newNode: WorkflowNode = {
      id,
      type,
      label,
      promptTemplate:
        type === 'prompt' || type === 'ai_model' || type === 'analysis' ? '{{prev}}' : undefined,
      conditionExpression: type === 'condition' ? 'not_empty' : undefined,
      validationRule: type === 'validation' ? 'min_length:30' : undefined,
      x: 40 + nodes.length * 180,
      y: 60,
    };
    setNodes((prev) => [...prev, newNode]);
  };

  const updateNode = (id: string, patch: Partial<WorkflowNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  };

  const removeNode = (id: string) => {
    if (nodes.length <= 1) return;
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setEdges((prev) => prev.filter((e) => e.fromNodeId !== id && e.toNodeId !== id));
  };

  const addEdge = () => {
    if (!edgeFrom || !edgeTo) return;
    const candidateEdges = [
      ...edges,
      { id: `e_${Date.now()}`, fromNodeId: edgeFrom, toNodeId: edgeTo },
    ];
    const check = validateWorkflowGraph(nodes, candidateEdges);
    if (!check.valid) {
      setErrorMsg(check.error || 'Cycle detected');
      return;
    }
    setErrorMsg(null);
    setEdges(candidateEdges);
  };

  const removeEdge = (id: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSave = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const check = validateWorkflowGraph(nodes, edges);
    if (!check.valid) {
      setErrorMsg(check.error || 'Invalid workflow graph');
      return null;
    }
    setIsSaving(true);
    try {
      const res = await apiClient.saveWorkflow({
        id: selectedId || undefined,
        name,
        description,
        maxSteps,
        timeoutMs,
        nodes,
        edges,
      });
      await loadWorkflows();
      selectWorkflow(res.workflow);
      onRefreshParent?.();
      setStatusMsg(isFa ? 'گردش کار با موفقیت ذخیره شد.' : 'Workflow saved.');
      return res.workflow;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicate = async () => {
    if (!selectedId) return;
    try {
      const res = await apiClient.duplicateWorkflow(selectedId);
      await loadWorkflows();
      selectWorkflow(res.workflow);
      onRefreshParent?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Duplicate failed');
    }
  };

  const handleRun = async (opts?: { retryFromNodeId?: string; approveReviewNodeId?: string }) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsRunning(true);
    try {
      const saved = await handleSave();
      const targetId = saved?.id || selectedId;
      if (!targetId) return;
      const res = await apiClient.runWorkflow(targetId, {
        initialInput,
        retryFromNodeId: opts?.retryFromNodeId,
        approveReviewNodeId: opts?.approveReviewNodeId,
      });
      setWorkflows((prev) => prev.map((w) => (w.id === res.workflow.id ? res.workflow : w)));
      selectWorkflow(res.workflow);
      setStatusMsg(
        isFa
          ? `وضعیت اجرا: ${res.run.status} (${res.run.totalStepsExecuted} مرحله)`
          : `Run status: ${res.run.status} (${res.run.totalStepsExecuted} step(s))`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Execution failed');
    } finally {
      setIsRunning(false);
    }
  };

  const activeWf = workflows.find((w) => w.id === selectedId);
  const graphCheck = validateWorkflowGraph(nodes, edges);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Sidebar: Workflows List */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-blue-500" />
              <span>{isFa ? 'گردش کارها' : 'Workflow Pipelines'}</span>
            </h2>
            <button
              type="button"
              onClick={handleNew}
              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'جدید' : 'New'}</span>
            </button>
          </div>

          {isLoading ? (
            <div className="text-xs text-slate-400">{isFa ? 'در حال بارگذاری...' : 'Loading...'}</div>
          ) : (
            <div className="space-y-2">
              {workflows.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => selectWorkflow(w)}
                  className={`w-full text-start p-3 rounded-lg border transition-colors ${
                    selectedId === w.id
                      ? 'border-blue-500 bg-blue-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {w.name}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {w.nodes.length} {isFa ? 'گره' : 'nodes'} · {w.edges.length}{' '}
                    {isFa ? 'اتصال' : 'edges'}
                    {w.lastRun ? ` · ${w.lastRun.status}` : ''}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Main Area: DAG Builder & Execution */}
      <div className="lg:col-span-8 space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isFa ? 'نام گردش کار' : 'Workflow Name'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'سقف مراحل' : 'Max Steps'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={maxSteps}
                  onChange={(e) => setMaxSteps(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isFa ? 'تایم‌اوت (ms)' : 'Timeout (ms)'}
                </label>
                <input
                  type="number"
                  min={5000}
                  max={120000}
                  step={5000}
                  value={timeoutMs}
                  onChange={(e) => setTimeoutMs(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Add Node Palette */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-500">
              {isFa ? 'افزودن گره جدید به گراف:' : 'Add Node to DAG:'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(NODE_TYPE_LABELS) as WorkflowNodeType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => addNode(t)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  + {isFa ? NODE_TYPE_LABELS[t].fa : NODE_TYPE_LABELS[t].en}
                </button>
              ))}
            </div>
          </div>

          {/* DAG Topological Preview & Nodes Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {isFa ? 'گره‌های جریان کار (ترتیب اجرا)' : 'Workflow Nodes (DAG Order)'}
              </span>
              <span className={graphCheck.valid ? 'text-emerald-500' : 'text-rose-500'}>
                {graphCheck.valid
                  ? isFa ? 'گراف بدون چرخه معتبر (DAG)' : 'Valid Acyclic Graph (DAG)'
                  : graphCheck.error}
              </span>
            </div>

            <div className="space-y-2">
              {(graphCheck.valid ? graphCheck.order : nodes).map((node, idx) => (
                <div
                  key={node.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <span className="text-xs font-mono text-slate-400 tabular-nums">#{idx + 1}</span>
                      <input
                        type="text"
                        value={node.label}
                        onChange={(e) => updateNode(node.id, { label: e.target.value })}
                        className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1 text-xs font-medium"
                      />
                      <span className="text-[11px] text-slate-500">
                        {isFa ? NODE_TYPE_LABELS[node.type].fa : NODE_TYPE_LABELS[node.type].en}
                      </span>
                    </div>
                    {nodes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeNode(node.id)}
                        className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                        aria-label="Remove node"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {(node.type === 'prompt' || node.type === 'ai_model' || node.type === 'analysis') && (
                    <textarea
                      rows={2}
                      value={node.promptTemplate || ''}
                      onChange={(e) => updateNode(node.id, { promptTemplate: e.target.value })}
                      placeholder={
                        isFa
                          ? 'قالب پرامپت گره (از {{input}} یا {{prev}} استفاده کنید)'
                          : 'Node prompt template (use {{input}} or {{prev}})'
                      }
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-mono"
                    />
                  )}

                  {node.type === 'condition' && (
                    <input
                      type="text"
                      value={node.conditionExpression || ''}
                      onChange={(e) => updateNode(node.id, { conditionExpression: e.target.value })}
                      placeholder="e.g. contains:json or min_length:50 or not_empty"
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1 text-xs font-mono"
                    />
                  )}

                  {node.type === 'validation' && (
                    <input
                      type="text"
                      value={node.validationRule || ''}
                      onChange={(e) => updateNode(node.id, { validationRule: e.target.value })}
                      placeholder="e.g. min_length:80 or contains:architecture"
                      className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1 text-xs font-mono"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Edge Wiring */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {isFa ? 'اتصال گره‌ها (Edges)' : 'Wire Node Connections (Edges)'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={edgeFrom}
                onChange={(e) => setEdgeFrom(e.target.value)}
                className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-400">→</span>
              <select
                value={edgeTo}
                onChange={(e) => setEdgeTo(e.target.value)}
                className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addEdge}
                className="px-3 py-1.5 rounded bg-slate-800 dark:bg-slate-700 text-white text-xs font-medium"
              >
                {isFa ? 'افزودن اتصال' : 'Connect'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {edges.map((e) => {
                const f = nodes.find((n) => n.id === e.fromNodeId)?.label || e.fromNodeId;
                const t = nodes.find((n) => n.id === e.toNodeId)?.label || e.toNodeId;
                return (
                  <div
                    key={e.id}
                    className="flex items-center gap-1.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px]"
                  >
                    <span>
                      {f} → {t}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeEdge(e.id)}
                      className="text-rose-500 hover:text-rose-400"
                      aria-label="Remove edge"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Initial Input & Run */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              {isFa ? 'ورودی اولیه اجرا (Initial Payload)' : 'Initial Execution Input'}
            </label>
            <textarea
              rows={2}
              value={initialInput}
              onChange={(e) => setInitialInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{isFa ? 'ذخیره' : 'Save'}</span>
            </button>
            {selectedId && (
              <button
                type="button"
                onClick={handleDuplicate}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <CopyPlus className="w-4 h-4" />
                <span>{isFa ? 'تکثیر' : 'Duplicate'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={isRunning || !graphCheck.valid}
              onClick={() => handleRun()}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5"
            >
              {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{isFa ? 'اجرای گام‌به‌گام گردش کار' : 'Execute Workflow Pipeline'}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300">
              {statusMsg}
            </div>
          )}
        </div>

        {/* Execution Status */}
        {activeWf?.lastRun && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isFa ? 'گزارش اجرای مرحله‌به‌مرحله' : 'Step-by-Step Execution Trace'}
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {activeWf.lastRun.status} · {activeWf.lastRun.totalStepsExecuted}{' '}
                {isFa ? 'مرحله' : 'steps'}
              </span>
            </div>

            <div className="space-y-2.5">
              {activeWf.lastRun.nodeStates.map((ns) => (
                <div
                  key={ns.nodeId}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131C] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {ns.status === 'completed' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                      {ns.status === 'failed' && <AlertCircle className="w-4 h-4 text-rose-500" />}
                      {ns.status === 'waiting_review' && (
                        <PauseCircle className="w-4 h-4 text-amber-500" />
                      )}
                      <span>{ns.nodeLabel}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {ns.status} · {ns.durationMs}ms
                      </span>
                      {ns.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => handleRun({ retryFromNodeId: ns.nodeId })}
                          className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isFa ? 'تلاش مجدد این گره' : 'Retry Step'}</span>
                        </button>
                      )}
                      {ns.status === 'waiting_review' && (
                        <button
                          type="button"
                          onClick={() => handleRun({ approveReviewNodeId: ns.nodeId })}
                          className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px]"
                        >
                          {isFa ? 'تأیید و ادامه' : 'Approve & Continue'}
                        </button>
                      )}
                    </div>
                  </div>
                  {ns.error && <div className="text-xs text-rose-500">{ns.error}</div>}
                  {ns.outputSnapshot && (
                    <pre className="p-2.5 rounded bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-[11px] whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {ns.outputSnapshot}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
