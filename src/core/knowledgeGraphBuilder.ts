import { detectContextConflicts } from './debuggerAndSecurity';
import {
  AgentDefinition,
  KnowledgeGraphData,
  KnowledgeGraphEdge,
  KnowledgeGraphInsight,
  KnowledgeGraphNode,
  ModelProfile,
  MultiAgentWorkflow,
  SavedPrompt,
  TeamWorkspace,
  TestSuite,
  WorkflowDefinition,
  WorkspaceContextItem,
} from './types';
import { BUILT_IN_AGENT_TOOLS } from './agentRegistryAndTemplates';

/**
 * Builds the real Knowledge Graph strictly from live database state (Part 9).
 * No synthetic fake nodes or fabricated metrics.
 */
export function buildRealKnowledgeGraph(params: {
  workspaces: TeamWorkspace[];
  prompts: SavedPrompt[];
  models: ModelProfile[];
  agents: AgentDefinition[];
  workflows: WorkflowDefinition[];
  multiAgentWorkflows: MultiAgentWorkflow[];
  contexts: WorkspaceContextItem[];
  testSuites: TestSuite[];
}): KnowledgeGraphData {
  const {
    workspaces,
    prompts,
    models,
    agents,
    workflows,
    multiAgentWorkflows,
    contexts,
    testSuites,
  } = params;

  const nodes: KnowledgeGraphNode[] = [];
  const edges: KnowledgeGraphEdge[] = [];
  const insights: KnowledgeGraphInsight[] = [];
  const nodeIds = new Set<string>();

  const addNode = (n: KnowledgeGraphNode) => {
    if (!nodeIds.has(n.id)) {
      nodeIds.add(n.id);
      nodes.push(n);
    }
  };

  const addEdge = (
    sourceId: string,
    targetId: string,
    relationship: KnowledgeGraphEdge['relationship']
  ) => {
    if (!nodeIds.has(sourceId) || !nodeIds.has(targetId)) return;
    const id = `e_${sourceId}_${targetId}_${relationship}`;
    if (!edges.some((e) => e.id === id)) {
      edges.push({ id, sourceId, targetId, relationship });
    }
  };

  // Workspaces
  for (const ws of workspaces) {
    addNode({
      id: `ws:${ws.id}`,
      type: 'workspace',
      label: ws.name,
      subtitle: `${ws.members.length} members`,
      workspaceId: ws.id,
    });
  }

  // Models referenced in prompts, agents, workflows
  const referencedModels = new Set<string>();
  const activePrompts = prompts.filter((p) => !p.isDeleted);
  activePrompts.forEach((p) => referencedModels.add(p.targetModelId));
  agents.forEach((a) => referencedModels.add(a.modelId));
  testSuites.forEach((t) => referencedModels.add(t.targetModelId));

  for (const mId of referencedModels) {
    const model = models.find((m) => m.id === mId);
    if (model) {
      addNode({
        id: `model:${model.id}`,
        type: 'model',
        label: model.name,
        subtitle: model.vendor,
        metricsLabel: model.category,
      });
    }
  }

  // Prompts
  for (const p of activePrompts) {
    addNode({
      id: `prompt:${p.id}`,
      type: 'prompt',
      label: p.title,
      subtitle: p.category,
      workspaceId: p.workspaceId,
      metricsLabel: `${p.qualityReport?.overallScore || 0}/100`,
    });
    if (p.workspaceId) {
      addEdge(`prompt:${p.id}`, `ws:${p.workspaceId}`, 'belongs_to_workspace');
    }
    addEdge(`prompt:${p.id}`, `model:${p.targetModelId}`, 'targets_model');
  }

  // Contexts
  for (const c of contexts) {
    addNode({
      id: `ctx:${c.id}`,
      type: 'context',
      label: c.title,
      subtitle: c.kind,
      workspaceId: c.workspaceId,
      metricsLabel: c.isActive ? 'active' : 'inactive',
    });
    addEdge(`ctx:${c.id}`, `ws:${c.workspaceId}`, 'belongs_to_workspace');
  }

  // Tools used by agents
  const usedTools = new Set<string>();
  agents.forEach((a) => a.allowedToolIds.forEach((t) => usedTools.add(t)));
  for (const tId of usedTools) {
    const tool = BUILT_IN_AGENT_TOOLS.find((t) => t.id === tId);
    if (tool) {
      addNode({
        id: `tool:${tool.id}`,
        type: 'tool',
        label: tool.name,
        subtitle: tool.permissionLevel,
      });
    }
  }

  // Agents
  for (const a of agents) {
    addNode({
      id: `agent:${a.id}`,
      type: 'agent',
      label: a.name,
      subtitle: a.rolePersona,
      workspaceId: a.workspaceId,
      metricsLabel: `${a.allowedToolIds.length} tools`,
    });
    addEdge(`agent:${a.id}`, `ws:${a.workspaceId}`, 'belongs_to_workspace');
    addEdge(`agent:${a.id}`, `model:${a.modelId}`, 'uses_model');
    for (const tId of a.allowedToolIds) {
      addEdge(`agent:${a.id}`, `tool:${tId}`, 'uses_tool');
    }
    for (const cId of a.knowledgeContextIds) {
      addEdge(`agent:${a.id}`, `ctx:${cId}`, 'uses_context');
    }
  }

  // Workflows (2.0 + 3.0 Multi-Agent)
  for (const wf of workflows) {
    addNode({
      id: `wf:${wf.id}`,
      type: 'workflow',
      label: wf.name,
      subtitle: 'Single-Agent DAG',
      workspaceId: wf.workspaceId,
      metricsLabel: `${wf.nodes.length} nodes`,
    });
    addEdge(`wf:${wf.id}`, `ws:${wf.workspaceId}`, 'belongs_to_workspace');
  }

  for (const mwf of multiAgentWorkflows) {
    addNode({
      id: `mwf:${mwf.id}`,
      type: 'workflow',
      label: mwf.name,
      subtitle: 'Multi-Agent Pipeline',
      workspaceId: mwf.workspaceId,
      metricsLabel: `${mwf.nodes.length} nodes`,
    });
    addEdge(`mwf:${mwf.id}`, `ws:${mwf.workspaceId}`, 'belongs_to_workspace');
    for (const node of mwf.nodes) {
      if (node.agentId) {
        addEdge(`mwf:${mwf.id}`, `agent:${node.agentId}`, 'contains_agent');
      }
      if (node.toolId) {
        addEdge(`mwf:${mwf.id}`, `tool:${node.toolId}`, 'uses_tool');
      }
      if (node.contextId) {
        addEdge(`mwf:${mwf.id}`, `ctx:${node.contextId}`, 'uses_context');
      }
    }
  }

  // Test Suites
  for (const ts of testSuites) {
    addNode({
      id: `ts:${ts.id}`,
      type: 'test_suite',
      label: ts.title,
      subtitle: `${ts.testCases.length} tests`,
      metricsLabel: `${ts.passRate}% pass`,
    });
    if (ts.promptId) {
      addEdge(`ts:${ts.id}`, `prompt:${ts.promptId}`, 'tests_prompt');
    }
    addEdge(`ts:${ts.id}`, `model:${ts.targetModelId}`, 'targets_model');
  }

  // Insights: 1) Duplicate or very similar prompt titles/content
  for (let i = 0; i < activePrompts.length; i++) {
    for (let j = i + 1; j < activePrompts.length; j++) {
      const a = activePrompts[i];
      const b = activePrompts[j];
      const normA = a.content.trim().toLowerCase().slice(0, 140);
      const normB = b.content.trim().toLowerCase().slice(0, 140);
      if (normA.length > 30 && normA === normB) {
        insights.push({
          id: `ins_dup_${a.id}_${b.id}`,
          severity: 'warning',
          kind: 'duplicate_prompt',
          title: `Duplicate prompt detected: "${a.title}" & "${b.title}"`,
          description: 'Two active prompts share identical opening structure and content.',
          relatedNodeIds: [`prompt:${a.id}`, `prompt:${b.id}`],
        });
      }
    }
  }

  // Insights: 2) Context conflicts
  const ctxConflicts = detectContextConflicts(contexts);
  for (const conflict of ctxConflicts) {
    insights.push({
      id: `ins_ctx_${conflict.itemAId}_${conflict.itemBId}`,
      severity: 'warning',
      kind: 'context_conflict',
      title: `Context Conflict: ${conflict.itemATitle} vs ${conflict.itemBTitle}`,
      description: conflict.conflictDescription,
      relatedNodeIds: [`ctx:${conflict.itemAId}`, `ctx:${conflict.itemBId}`],
    });
  }

  // Insights: 3) Prompts without test coverage
  const testedPromptIds = new Set(testSuites.map((ts) => ts.promptId).filter(Boolean));
  for (const p of activePrompts) {
    if (!testedPromptIds.has(p.id)) {
      insights.push({
        id: `ins_untested_${p.id}`,
        severity: 'info',
        kind: 'missing_tests',
        title: `Untested Prompt: "${p.title}"`,
        description: 'Prompt has no linked Test Suite or A/B verification yet.',
        relatedNodeIds: [`prompt:${p.id}`],
      });
    }
  }

  return {
    nodes,
    edges,
    insights: insights.slice(0, 20),
    generatedAt: new Date().toISOString(),
  };
}
