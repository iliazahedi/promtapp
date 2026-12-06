import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Network, RefreshCw, Search } from 'lucide-react';
import { KnowledgeGraphData, KnowledgeGraphNode, KnowledgeGraphNodeType, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';

interface KnowledgeGraphStudioProps {
  locale: UILocale;
}

const TYPE_COLORS: Record<KnowledgeGraphNodeType, string> = {
  workspace: '#3b82f6',
  prompt: '#10b981',
  model: '#8b5cf6',
  agent: '#f59e0b',
  workflow: '#6366f1',
  context: '#06b6d4',
  tool: '#ec4899',
  test_suite: '#84cc16',
};

export const KnowledgeGraphStudio: React.FC<KnowledgeGraphStudioProps> = ({ locale }) => {
  const isFa = locale === 'fa';
  const [graph, setGraph] = useState<KnowledgeGraphData | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [selectedNode, setSelectedNode] = useState<KnowledgeGraphNode | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getKnowledgeGraph();
      setGraph(res.graph);
      if (res.graph.nodes.length > 0 && !selectedNode) {
        setSelectedNode(res.graph.nodes[0]);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedNode]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleNodes = useMemo(() => {
    if (!graph) return [];
    const q = search.trim().toLowerCase();
    return graph.nodes.filter((n) => {
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      if (!q) return true;
      return n.label.toLowerCase().includes(q) || n.subtitle.toLowerCase().includes(q);
    });
  }, [graph, search, typeFilter]);

  const positioned = useMemo(() => {
    const cx = 360;
    const cy = 200;
    return visibleNodes.map((n, idx) => {
      const angle = (idx / Math.max(1, visibleNodes.length)) * Math.PI * 2;
      const rx = 250;
      const ry = 145;
      return {
        node: n,
        x: Math.round(cx + Math.cos(angle) * rx),
        y: Math.round(cy + Math.sin(angle) * ry),
      };
    });
  }, [visibleNodes]);

  const posMap = useMemo(
    () => new Map(positioned.map((p) => [p.node.id, { x: p.x, y: p.y }])),
    [positioned]
  );

  const selectedEdges = useMemo(() => {
    if (!graph || !selectedNode) return [];
    return graph.edges.filter(
      (e) => e.sourceId === selectedNode.id || e.targetId === selectedNode.id
    );
  }, [graph, selectedNode]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Network className="w-5 h-5 text-cyan-500" />
            <span>{isFa ? 'گراف دانش و وابستگی‌های واقعی سیستم' : 'AI Knowledge Graph'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'نقشه زنده روابط بین پرامپت‌ها، مدل‌ها، Agentها، ابزارها، کانتکست و تست‌ها به همراه تشخیص تکراری و تعارض.'
              : 'Live relationship map across prompts, models, agents, workflows, contexts, tools & tests.'}
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isFa ? 'به‌روزرسانی گراف' : 'Rebuild Graph'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isFa ? 'جستجوی گره در گراف دانش...' : 'Search graph nodes...'}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] ps-9 pe-3 py-2 text-xs"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-3 py-2 text-xs"
        >
          <option value="all">{isFa ? 'همه موجودیت‌ها' : 'All Node Types'}</option>
          <option value="prompt">Prompts</option>
          <option value="agent">Agents</option>
          <option value="workflow">Workflows</option>
          <option value="model">Models</option>
          <option value="context">Contexts</option>
          <option value="tool">Tools</option>
          <option value="test_suite">Test Suites</option>
        </select>
      </div>

      {loading && !graph ? (
        <div className="h-80 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
      ) : (
        graph && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Interactive SVG Graph */}
            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-3 overflow-x-auto">
              <svg viewBox="0 0 720 400" className="w-full h-96">
                {graph.edges.map((ed) => {
                  const a = posMap.get(ed.sourceId);
                  const b = posMap.get(ed.targetId);
                  if (!a || !b) return null;
                  const active =
                    selectedNode &&
                    (ed.sourceId === selectedNode.id || ed.targetId === selectedNode.id);
                  return (
                    <line
                      key={ed.id}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={active ? '#3b82f6' : '#475569'}
                      strokeOpacity={active ? 0.95 : 0.35}
                      strokeWidth={active ? 2.2 : 1.2}
                    />
                  );
                })}
                {positioned.map(({ node, x, y }) => {
                  const isSel = selectedNode?.id === node.id;
                  const fill = TYPE_COLORS[node.type] || '#64748b';
                  return (
                    <g
                      key={node.id}
                      onClick={() => setSelectedNode(node)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={isSel ? 13 : 9}
                        fill={fill}
                        stroke={isSel ? '#ffffff' : 'transparent'}
                        strokeWidth={2}
                      />
                      <text
                        x={x}
                        y={y + 21}
                        textAnchor="middle"
                        className="fill-slate-700 dark:fill-slate-300 text-[9px] font-medium"
                      >
                        {node.label.slice(0, 22)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Explorer & Insights */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isFa ? 'مشخصات گره و روابط' : 'Node Dependency Explorer'}
                </div>
                {selectedNode ? (
                  <div className="space-y-2 text-xs">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {selectedNode.label}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {selectedNode.type} · {selectedNode.subtitle}
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 max-h-40 overflow-y-auto">
                      {selectedEdges.map((e) => (
                        <div key={e.id} className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                          {e.sourceId} --[{e.relationship}]--&gt; {e.targetId}
                        </div>
                      ))}
                      {selectedEdges.length === 0 && (
                        <div className="text-slate-400">No linked edges for this node.</div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">Select a node on the graph.</div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-2">
                <div className="text-xs font-semibold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{isFa ? `بینش‌ها و تعارض‌ها (${graph.insights.length})` : `Insights & Conflicts (${graph.insights.length})`}</span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {graph.insights.map((ins) => (
                    <div
                      key={ins.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs space-y-0.5"
                    >
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {ins.title}
                      </div>
                      <div className="text-[11px] text-slate-500">{ins.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
};
