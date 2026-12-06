import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  GitBranch,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  AgentDefinition,
  MultiAgentEdge,
  MultiAgentNode,
  MultiAgentNodeType,
  MultiAgentRunRecord,
  MultiAgentWorkflow,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';

interface MultiAgentStudioProps {
  locale: UILocale;
}

const ALL_11_NODE_TYPES: Array<{ type: MultiAgentNodeType; labelFa: string; labelEn: string }> = [
  { type: 'agent', labelFa: 'Agent هوشمند', labelEn: 'Agent' },
  { type: 'model', labelFa: 'مدل هوش مصنوعی', labelEn: 'AI Model' },
  { type: 'tool', labelFa: 'ابزار (Tool)', labelEn: 'Tool' },
  { type: 'prompt', labelFa: 'گره پرامپت', labelEn: 'Prompt' },
  { type: 'router', labelFa: 'مسیریاب مدل (Router)', labelEn: 'Router' },
  { type: 'condition', labelFa: 'شرط (Condition)', labelEn: 'Condition' },
  { type: 'memory', labelFa: 'حافظه مشترک', labelEn: 'Memory' },
  { type: 'knowledge', labelFa: 'منبع دانش', labelEn: 'Knowledge' },
  { type: 'validation', labelFa: 'اعتبارسنجی', labelEn: 'Validation' },
  { type: 'human_approval', labelFa: 'تأیید انسانی', labelEn: 'Human Approval' },
  { type: 'output', labelFa: 'خروجی نهایی', labelEn: 'Output' },
];

export const MultiAgentStudio: React.FC<MultiAgentStudioProps> = ({ locale }) => {
  const isFa = locale === 'fa';
  const [workflows, setWorkflows] = useState<MultiAgentWorkflow[]>([]);
  const [agents, setAgents] = useState<AgentDefinition[]>([]);
  const [selectedWf, setSelectedWf] = useState<MultiAgentWorkflow | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);

  const [initialInput, setInitialInput] = useState(
    'Design a multi-tenant B2B analytics API with strict RBAC and observability.'
  );
  const [runResult, setRunResult] = useState<MultiAgentRunRecord | null>(null);
  const [edgeFrom, setEdgeFrom] = useState('');
  const [edgeTo, setEdgeTo] = useState('');
  const [edgeBranch, setEdgeBranch] = useState<MultiAgentEdge['branchType']>('normal');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [wfRes, agRes] = await Promise.all([
        apiClient.getMultiAgentWorkflows(),
        apiClient.getAgents(),
      ]);
      setWorkflows(wfRes.workflows);
      setAgents(agRes.agents);
      if (wfRes.workflows.length > 0 && !selectedWf) {
        setSelectedWf(wfRes.workflows[0]);
        setRunResult(wfRes.workflows[0].lastRun || null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load multi-agent workflows');
    }
  }, [selectedWf]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    if (!selectedWf) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiClient.saveMultiAgentWorkflow(selectedWf);
      setSelectedWf(res.workflow);
      setStatusMsg(isFa ? 'گردش کار چند-Agent ذخیره و اعتبارسنجی شد.' : 'Multi-Agent Workflow saved & validated.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save workflow');
    } finally {
      setBusy(false);
    }
  };

  const handleRun = async (opts: { isSimulation?: boolean; approveNodeId?: string; retryNodeId?: string }) => {
    if (!selectedWf) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiClient.saveMultiAgentWorkflow(selectedWf);
      const res = await apiClient.runMultiAgentWorkflow(selectedWf.id, {
        initialInput,
        ...opts,
      });
      setSelectedWf(res.workflow);
      setRunResult(res.run);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Execution failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAddNode = (type: MultiAgentNodeType) => {
    if (!selectedWf) return;
    const id = `ma_${Date.now().toString().slice(-4)}`;
    const x = 40 + ((selectedWf.nodes.length * 160) % 880);
    const y = 60 + Math.floor((selectedWf.nodes.length * 160) / 880) * 110;
    const node: MultiAgentNode = {
      id,
      type,
      label: `${type.toUpperCase()} (${selectedWf.nodes.length + 1})`,
      agentId: type === 'agent' && agents[0] ? agents[0].id : undefined,
      routerMode: type === 'router' ? 'best_balanced' : undefined,
      conditionExpression: type === 'condition' ? 'min_length:20' : undefined,
      validationRule: type === 'validation' ? 'min_length:20' : undefined,
      toolId: type === 'tool' ? 'prompt_quality_evaluator' : undefined,
      x,
      y,
    };
    setSelectedWf({ ...selectedWf, nodes: [...selectedWf.nodes, node] });
    setSelectedNodeId(id);
  };

  const selectedNode = selectedWf?.nodes.find((n) => n.id === selectedNodeId) || null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-indigo-500" />
            <span>{isFa ? 'استودیو بصری گردش کار چند-Agent (11 نوع گره)' : 'Multi-Agent Visual Workflow Studio'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'پشتیبانی از اجرای موازی و ترتیبی، مسیر خطا، شبیه‌سازی، مکث و تأیید انسانی و تلاش مجدد.'
              : 'Drag nodes, connect conditional/error branches, simulate or execute parallel layers with approval gates.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {workflows.length > 0 && (
            <select
              value={selectedWf?.id || ''}
              onChange={(e) => {
                const found = workflows.find((w) => w.id === e.target.value);
                if (found) {
                  setSelectedWf(found);
                  setRunResult(found.lastRun || null);
                }
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            >
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={busy || !selectedWf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isFa ? 'ذخیره و اعتبارسنجی' : 'Save & Validate'}</span>
          </button>
        </div>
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

      {selectedWf && (
        <>
          {/* Palette of all 11 node types */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isFa ? 'افزودن گره جدید (۱۱ نوع گره استاندارد)' : 'Add Node (11 Node Types)'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_11_NODE_TYPES.map((nt) => (
                <button
                  key={nt.type}
                  type="button"
                  onClick={() => handleAddNode(nt.type)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isFa ? nt.labelFa : nt.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Drag/Drop Visual Canvas */}
          <div
            className="relative h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] overflow-auto select-none"
            onMouseMove={(e) => {
              if (!draggingNodeId) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(10, Math.round(e.clientX - rect.left + e.currentTarget.scrollLeft - 70));
              const y = Math.max(10, Math.round(e.clientY - rect.top + e.currentTarget.scrollTop - 22));
              setSelectedWf((prev) =>
                prev
                  ? {
                      ...prev,
                      nodes: prev.nodes.map((n) => (n.id === draggingNodeId ? { ...n, x, y } : n)),
                    }
                  : prev
              );
            }}
            onMouseUp={() => setDraggingNodeId(null)}
            onMouseLeave={() => setDraggingNodeId(null)}
          >
            <svg className="absolute inset-0 w-[1300px] h-full pointer-events-none">
              {selectedWf.edges.map((ed) => {
                const from = selectedWf.nodes.find((n) => n.id === ed.fromNodeId);
                const to = selectedWf.nodes.find((n) => n.id === ed.toNodeId);
                if (!from || !to) return null;
                const stroke =
                  ed.branchType === 'error'
                    ? '#e11d48'
                    : ed.branchType === 'false'
                    ? '#f59e0b'
                    : ed.branchType === 'true'
                    ? '#10b981'
                    : '#64748b';
                return (
                  <line
                    key={ed.id}
                    x1={from.x + 80}
                    y1={from.y + 24}
                    x2={to.x + 80}
                    y2={to.y + 24}
                    stroke={stroke}
                    strokeWidth={2}
                    strokeDasharray={ed.branchType === 'error' ? '4 4' : undefined}
                  />
                );
              })}
            </svg>

            {selectedWf.nodes.map((node) => {
              const ns = runResult?.nodeStates.find((s) => s.nodeId === node.id);
              const isSelected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onMouseDown={() => {
                    setDraggingNodeId(node.id);
                    setSelectedNodeId(node.id);
                  }}
                  style={{ left: node.x, top: node.y }}
                  className={`absolute w-40 rounded-lg border p-2.5 cursor-move bg-white dark:bg-[#131822] shadow-xs ${
                    isSelected
                      ? 'border-blue-500 ring-2 ring-blue-500/30'
                      : ns?.status === 'failed'
                      ? 'border-rose-500'
                      : ns?.status === 'awaiting_approval'
                      ? 'border-amber-500'
                      : ns?.status === 'completed'
                      ? 'border-emerald-500'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>{node.type}</span>
                    {ns && <span>{ns.status}</span>}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                    {node.label}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Node Inspector + Edge Linker */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {isFa ? 'تنظیمات گره انتخاب‌شده' : 'Selected Node Inspector'}
              </div>
              {selectedNode ? (
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      value={selectedNode.label}
                      onChange={(e) =>
                        setSelectedWf({
                          ...selectedWf,
                          nodes: selectedWf.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, label: e.target.value } : n
                          ),
                        })
                      }
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWf({
                          ...selectedWf,
                          nodes: selectedWf.nodes.filter((n) => n.id !== selectedNode.id),
                          edges: selectedWf.edges.filter(
                            (ed) =>
                              ed.fromNodeId !== selectedNode.id && ed.toNodeId !== selectedNode.id
                          ),
                        });
                        setSelectedNodeId(null);
                      }}
                      className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {selectedNode.type === 'agent' && (
                    <select
                      value={selectedNode.agentId || ''}
                      onChange={(e) =>
                        setSelectedWf({
                          ...selectedWf,
                          nodes: selectedWf.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, agentId: e.target.value } : n
                          ),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {(selectedNode.type === 'condition' || selectedNode.type === 'validation') && (
                    <input
                      value={selectedNode.conditionExpression || selectedNode.validationRule || ''}
                      onChange={(e) =>
                        setSelectedWf({
                          ...selectedWf,
                          nodes: selectedWf.nodes.map((n) =>
                            n.id === selectedNode.id
                              ? {
                                  ...n,
                                  conditionExpression: e.target.value,
                                  validationRule: e.target.value,
                                }
                              : n
                          ),
                        })
                      }
                      placeholder="min_length:30 or is_json or contains:API"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-mono"
                    />
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  {isFa ? 'روی یک گره روی بوم کلیک کنید.' : 'Click a node on the canvas to configure it.'}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {isFa ? 'اتصال گره‌ها (موازی / شرطی / مسیر خطا)' : 'Connect Nodes (Normal / Condition / Error)'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={edgeFrom}
                  onChange={(e) => setEdgeFrom(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                >
                  <option value="">From...</option>
                  {selectedWf.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
                </select>
                <select
                  value={edgeTo}
                  onChange={(e) => setEdgeTo(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                >
                  <option value="">To...</option>
                  {selectedWf.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
                </select>
                <select
                  value={edgeBranch}
                  onChange={(e) => setEdgeBranch(e.target.value as MultiAgentEdge['branchType'])}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                >
                  <option value="normal">normal</option>
                  <option value="true">true</option>
                  <option value="false">false</option>
                  <option value="error">error path</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!edgeFrom || !edgeTo || edgeFrom === edgeTo) return;
                  setSelectedWf({
                    ...selectedWf,
                    edges: [
                      ...selectedWf.edges,
                      {
                        id: `me_${Date.now()}`,
                        fromNodeId: edgeFrom,
                        toNodeId: edgeTo,
                        branchType: edgeBranch,
                      },
                    ],
                  });
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {isFa ? 'افزودن اتصال' : 'Add Edge'}
              </button>
            </div>
          </div>

          {/* Execution Bar & Logs */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                value={initialInput}
                onChange={(e) => setInitialInput(e.target.value)}
                placeholder={isFa ? 'ورودی شروع جریان چند-Agent...' : 'Initial workflow input...'}
                className="flex-1 min-w-[220px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRun({ isSimulation: true })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isFa ? 'شبیه‌سازی (Dry Run)' : 'Simulate Flow'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRun({ isSimulation: false })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isFa ? 'اجرای واقعی' : 'Run Real Pipeline'}</span>
              </button>
            </div>

            {runResult && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between text-xs">
                  <span className="font-semibold">
                    Run {runResult.runId} · {runResult.isSimulation ? 'Simulation' : 'Live'} · Status:{' '}
                    <span className="font-mono">{runResult.status}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-400">
                    Tokens: {runResult.totalTokens}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {runResult.nodeStates.map((ns) => (
                    <div
                      key={ns.nodeId}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{ns.nodeLabel}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {ns.status} · {ns.durationMs}ms
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                        {ns.outputSnapshot}
                      </p>
                      {ns.status === 'awaiting_approval' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRun({ isSimulation: runResult.isSimulation, approveNodeId: ns.nodeId })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                        >
                          <Check className="w-3 h-3" />
                          <span>{isFa ? 'تأیید و ادامه جریان' : 'Approve & Resume'}</span>
                        </button>
                      )}
                      {ns.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRun({ isSimulation: runResult.isSimulation, retryNodeId: ns.nodeId })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isFa ? 'تلاش مجدد گره' : 'Retry Step'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
