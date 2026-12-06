import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import { validateMultiAgentGraph } from '../src/core/abAndEvolution';
import {
  BUILT_IN_AGENT_TEMPLATES,
  BUILT_IN_AGENT_TOOLS,
  recommendModelsForTask,
} from '../src/core/agentRegistryAndTemplates';
import { buildRealKnowledgeGraph } from '../src/core/knowledgeGraphBuilder';
import { findModelProfile } from '../src/core/modelsRegistry';
import { analyzePromptQuality3 } from '../src/core/qualityIntelligenceV3';
import {
  AgentDefinition,
  IntegrationItem,
  MarketplaceCategory,
  MarketplaceProduct,
  MultiAgentWorkflow,
  PlanTier,
  TaskActivityType,
  UILocale,
} from '../src/core/types';
import {
  executeAgentRun,
  executeMultiAgentWorkflow,
  resolveAgentApproval,
} from './agentEngine';
import { isGeminiConfigured } from './aiEngine';
import {
  analyzeMultimodalToPrompt,
  buildSafeAppPrototype,
  generateAppBlueprint,
  generatePromptEvolution,
  runABExperiment,
} from './aiEngineV3';
import {
  checkModelAllowedByGovernance,
  checkPlanQuota,
  checkToolsAllowedByGovernance,
  checkWorkspaceAccess,
  recordAuditEvent,
  redactSensitiveText,
} from './governance';
import {
  generateDeveloperApiKey,
  safeIdSchema,
  sanitizePlainLabel,
  sanitizeUpstreamError,
} from './security';
import { storage } from './storage';

function getActorId(req: Request): string {
  const header = req.headers['x-actor-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9_-]{2,50}$/.test(header)) {
    return header;
  }
  return 'usr_admin';
}

function getWorkspaceId(req: Request): string {
  const header = req.headers['x-workspace-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9_-]{2,50}$/.test(header)) {
    return header;
  }
  return 'ws_personal';
}

function requireAdmin(req: Request, res: Response): boolean {
  const actorId = getActorId(req);
  const role = storage.getUserRole(actorId);
  if (role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.', errorCode: 'FORBIDDEN' });
    return false;
  }
  return true;
}

function requireGovernanceWorkspaceAndQuota(
  req: Request,
  res: Response,
  quotaResource?: 'requests' | 'agents' | 'multi_agent_workflows' | 'workspaces',
  modelId?: string
): boolean {
  const actorId = getActorId(req);
  const wsId = getWorkspaceId(req);

  const wsCheck = checkWorkspaceAccess(actorId, wsId);
  if (!wsCheck.allowed) {
    recordAuditEvent({
      actorId,
      actorRole: storage.getUserRole(actorId),
      workspaceId: wsId,
      category: 'security',
      action: 'WORKSPACE_ISOLATION_DENIED',
      outcome: 'blocked',
      detail: wsCheck.reason || 'Workspace isolation check failed',
    });
    res.status(403).json({ error: wsCheck.reason, errorCode: 'WORKSPACE_ISOLATION_BLOCKED' });
    return false;
  }

  if (modelId) {
    const modelCheck = checkModelAllowedByGovernance(modelId);
    if (!modelCheck.allowed) {
      recordAuditEvent({
        actorId,
        actorRole: storage.getUserRole(actorId),
        workspaceId: wsId,
        category: 'governance',
        action: 'MODEL_RESTRICTED',
        targetId: modelId,
        outcome: 'blocked',
        detail: modelCheck.reason || 'Model blocked by org policy',
      });
      res.status(403).json({ error: modelCheck.reason, errorCode: 'MODEL_BLOCKED_BY_POLICY' });
      return false;
    }
  }

  if (quotaResource) {
    const qCheck = checkPlanQuota(quotaResource);
    if (!qCheck.allowed) {
      res.status(429).json({ error: qCheck.reason, errorCode: 'PLAN_QUOTA_EXCEEDED' });
      return false;
    }
  }

  return true;
}

const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = [
  'Software Engineering',
  'Web & UI Design',
  'Cybersecurity',
  'AI & Agents',
  'Data Science',
  'Image Generation',
  'Video & Cinema',
  'Audio & Music',
  'Research & Academic',
  'Marketing & Growth',
  'Business Strategy',
  'Productivity',
  'Education',
];

const ALLOWED_MULTIMODAL_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/webm',
  'video/mp4',
  'video/webm',
]);

export function registerV3Routes(app: Express, aiRateLimit: RequestHandler): void {
  // 14. Command Center Summary
  app.get('/api/v3/command-center', (req, res) => {
    const wsId = getWorkspaceId(req);
    const state = storage.getState();
    const activePrompts = state.prompts.filter((p) => !p.isDeleted);
    const wsPrompts = activePrompts.filter((p) => (p.workspaceId || 'ws_personal') === wsId);
    const wsAgents = state.agents.filter((a) => a.workspaceId === wsId);
    const wsMultiFlows = state.multiAgentWorkflows.filter((w) => w.workspaceId === wsId);
    const recentExecs = state.agentExecutions.slice(0, 8);
    const openIncidents = state.incidents.filter((i) => i.status !== 'resolved');
    const pendingApprovals = [
      ...state.agentExecutions
        .filter((e) => e.status === 'awaiting_approval')
        .map((e) => ({
          id: e.executionId,
          type: 'agent' as const,
          title: e.agentName,
          startedAt: e.startedAt,
        })),
      ...state.evolutions
        .filter((ev) => ev.status === 'pending_approval')
        .map((ev) => ({
          id: ev.id,
          type: 'evolution' as const,
          title: ev.promptTitle,
          startedAt: ev.createdAt,
        })),
    ];

    const plan =
      state.subscriptionPlans.find((p) => p.id === state.subscription.planId) ||
      state.subscriptionPlans[0];

    res.json({
      geminiConfigured: isGeminiConfigured(),
      activeEngineModel: state.settings.defaultEngineModel,
      workspaceId: wsId,
      stats: {
        promptsCount: wsPrompts.length,
        totalPromptsAllWorkspaces: activePrompts.length,
        agentsCount: wsAgents.length,
        multiAgentFlowsCount: wsMultiFlows.length,
        abExperimentsCount: state.abExperiments.length,
        marketplaceCount: state.marketplaceProducts.filter((m) => m.moderationStatus === 'approved').length,
        openIncidentsCount: openIncidents.length,
        pendingApprovalsCount: pendingApprovals.length,
        requestsToday: state.usage.requestsToday,
        dailyOrgLimit: state.organizationPolicy.maxDailyOrgRequests,
        averageQualityScore: state.usage.averageQualityScore,
      },
      plan,
      subscription: state.subscription,
      recentPrompts: wsPrompts.slice(0, 5),
      activeAgents: wsAgents.slice(0, 6),
      multiAgentWorkflows: wsMultiFlows.slice(0, 4),
      recentExecutions: recentExecs,
      pendingApprovals,
      openIncidents: openIncidents.slice(0, 5),
      recentAuditEvents: state.auditEvents.slice(0, 6),
    });
  });

  // 1. AI Agent Studio
  app.get('/api/v3/agents', (req, res) => {
    const wsId = getWorkspaceId(req);
    const state = storage.getState();
    res.json({
      agents: state.agents.filter((a) => a.workspaceId === wsId),
      templates: BUILT_IN_AGENT_TEMPLATES,
      tools: BUILT_IN_AGENT_TOOLS,
      executions: state.agentExecutions.filter((e) => e.workspaceId === wsId).slice(0, 25),
    });
  });

  app.post('/api/v3/agents', (req, res) => {
    const actorId = getActorId(req);
    const wsId = getWorkspaceId(req);
    const parsed = z
      .object({
        id: safeIdSchema.optional(),
        name: z.string().min(2).max(120),
        description: z.string().max(400).default(''),
        rolePersona: z.string().min(2).max(200),
        mission: z.string().min(2).max(500),
        systemInstructions: z.string().min(4).max(8000),
        modelId: safeIdSchema,
        allowedToolIds: z.array(safeIdSchema).default([]),
        knowledgeContextIds: z.array(safeIdSchema).default([]),
        autonomyLevel: z.enum(['supervised', 'semi_autonomous', 'autonomous_bounded']).default('semi_autonomous'),
        approvalRequiredToolIds: z.array(safeIdSchema).default(['external_webhook_dispatch', 'marketplace_publish_action']),
        maxSteps: z.number().int().min(1).max(20).default(6),
        maxTokensBudget: z.number().int().min(500).max(50000).default(8000),
        isPublished: z.boolean().default(false),
        templateCategory: z.string().max(80).optional(),
        memory: z
          .array(
            z.object({
              id: z.string(),
              key: z.string().min(1).max(80),
              value: z.string().max(1000),
              updatedAt: z.string(),
            })
          )
          .optional(),
        changeNote: z.string().max(200).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Agent payload', details: parsed.error.issues });
      return;
    }

    const isCreate = !parsed.data.id;
    if (
      !requireGovernanceWorkspaceAndQuota(
        req,
        res,
        isCreate ? 'agents' : undefined,
        parsed.data.modelId
      )
    ) {
      return;
    }

    const toolCheck = checkToolsAllowedByGovernance(parsed.data.allowedToolIds);
    if (!toolCheck.allowed) {
      res.status(403).json({
        error: `Tool(s) blocked by Enterprise Policy: ${toolCheck.blockedTools.join(', ')}`,
        errorCode: 'TOOL_BLOCKED_BY_POLICY',
      });
      return;
    }

    const state = storage.getState();
    const now = new Date().toISOString();
    const existingIdx = parsed.data.id
      ? state.agents.findIndex((a) => a.id === parsed.data.id)
      : -1;

    if (existingIdx >= 0) {
      const prev = state.agents[existingIdx];
      const nextVersion = prev.versions.length + 1;
      const updated: AgentDefinition = {
        ...prev,
        ...parsed.data,
        name: sanitizePlainLabel(parsed.data.name, 120),
        description: sanitizePlainLabel(parsed.data.description, 400),
        memory: parsed.data.memory ?? prev.memory,
        versions: [
          {
            versionId: `agv_${Date.now()}`,
            versionNumber: nextVersion,
            systemInstructions: parsed.data.systemInstructions,
            modelId: parsed.data.modelId,
            allowedToolIds: parsed.data.allowedToolIds,
            changeNote: parsed.data.changeNote || `Updated v${nextVersion}`,
            createdAt: now,
          },
          ...prev.versions,
        ].slice(0, 20),
        updatedAt: now,
      };
      state.agents[existingIdx] = updated;
      storage.persistToDisk();
      recordAuditEvent({
        actorId,
        actorRole: storage.getUserRole(actorId),
        workspaceId: wsId,
        category: 'agent',
        action: 'AGENT_UPDATED',
        targetId: updated.id,
        outcome: 'completed',
        detail: `Updated agent "${updated.name}" (v${nextVersion})`,
      });
      res.json({ agent: updated });
      return;
    }

    const created: AgentDefinition = {
      id: `agt_${Date.now()}`,
      workspaceId: wsId,
      name: sanitizePlainLabel(parsed.data.name, 120),
      description: sanitizePlainLabel(parsed.data.description, 400),
      rolePersona: parsed.data.rolePersona,
      mission: parsed.data.mission,
      systemInstructions: parsed.data.systemInstructions,
      modelId: parsed.data.modelId,
      allowedToolIds: parsed.data.allowedToolIds,
      knowledgeContextIds: parsed.data.knowledgeContextIds,
      memory: parsed.data.memory || [],
      autonomyLevel: parsed.data.autonomyLevel,
      approvalRequiredToolIds: parsed.data.approvalRequiredToolIds,
      maxSteps: parsed.data.maxSteps,
      maxTokensBudget: parsed.data.maxTokensBudget,
      isPublished: parsed.data.isPublished,
      templateCategory: parsed.data.templateCategory,
      versions: [
        {
          versionId: `agv_${Date.now()}`,
          versionNumber: 1,
          systemInstructions: parsed.data.systemInstructions,
          modelId: parsed.data.modelId,
          allowedToolIds: parsed.data.allowedToolIds,
          changeNote: parsed.data.changeNote || 'Initial version',
          createdAt: now,
        },
      ],
      ownerId: actorId,
      createdAt: now,
      updatedAt: now,
    };

    state.agents.unshift(created);
    storage.persistToDisk();
    recordAuditEvent({
      actorId,
      actorRole: storage.getUserRole(actorId),
      workspaceId: wsId,
      category: 'agent',
      action: 'AGENT_CREATED',
      targetId: created.id,
      outcome: 'completed',
      detail: `Created agent "${created.name}"`,
    });
    res.status(201).json({ agent: created });
  });

  app.post('/api/v3/agents/:id/duplicate', (req, res) => {
    const actorId = getActorId(req);
    const state = storage.getState();
    const src = state.agents.find((a) => a.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Agent not found' });
      return;
    }
    if (!requireGovernanceWorkspaceAndQuota(req, res, 'agents')) return;
    const now = new Date().toISOString();
    const copy: AgentDefinition = {
      ...src,
      id: `agt_${Date.now()}`,
      name: `${src.name} (Copy)`,
      isPublished: false,
      ownerId: actorId,
      createdAt: now,
      updatedAt: now,
    };
    state.agents.unshift(copy);
    storage.persistToDisk();
    res.status(201).json({ agent: copy });
  });

  app.delete('/api/v3/agents/:id', (req, res) => {
    const state = storage.getState();
    const before = state.agents.length;
    state.agents = state.agents.filter((a) => a.id !== req.params.id);
    storage.persistToDisk();
    res.json({ deleted: state.agents.length !== before });
  });

  app.post('/api/v3/agents/:id/execute', aiRateLimit, async (req, res) => {
    const actorId = getActorId(req);
    const state = storage.getState();
    const agent = state.agents.find((a) => a.id === req.params.id);
    if (!agent) {
      res.status(404).json({ error: 'Agent not found' });
      return;
    }
    const parsed = z
      .object({
        userInput: z.string().min(1).max(8000),
        triggerToolId: safeIdSchema.optional(),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'userInput is required' });
      return;
    }
    if (!requireGovernanceWorkspaceAndQuota(req, res, 'requests', agent.modelId)) return;

    const execution = await executeAgentRun({
      agent,
      userInput: parsed.data.userInput,
      actorId,
      triggerToolId: parsed.data.triggerToolId,
      useTemplateFallback: parsed.data.useTemplateFallback,
    });
    res.json({ execution });
  });

  app.post('/api/v3/agents/executions/:execId/approve', async (req, res) => {
    const actorId = getActorId(req);
    const approved = Boolean(req.body?.approved);
    const execution = await resolveAgentApproval({
      executionId: req.params.execId,
      approved,
      actorId,
    });
    if (!execution) {
      res.status(404).json({ error: 'Execution record not found' });
      return;
    }
    res.json({ execution });
  });

  // 2. Multi-Agent Visual Workflow Studio
  app.get('/api/v3/multi-agent-workflows', (req, res) => {
    const wsId = getWorkspaceId(req);
    const workflows = storage.getState().multiAgentWorkflows.filter((w) => w.workspaceId === wsId);
    res.json({ workflows });
  });

  app.post('/api/v3/multi-agent-workflows', (req, res) => {
    const wsId = getWorkspaceId(req);
    const parsed = z
      .object({
        id: safeIdSchema.optional(),
        name: z.string().min(2).max(140),
        description: z.string().max(400).default(''),
        maxSteps: z.number().int().min(1).max(50).default(20),
        maxDepth: z.number().int().min(1).max(25).default(12),
        maxTokensBudget: z.number().int().min(500).max(100000).default(24000),
        timeoutMs: z.number().int().min(5000).max(180000).default(90000),
        nodes: z.array(z.any()).min(1),
        edges: z.array(z.any()).default([]),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid multi-agent workflow payload' });
      return;
    }

    const dagCheck = validateMultiAgentGraph(
      parsed.data.nodes,
      parsed.data.edges,
      parsed.data.maxDepth
    );
    if (!dagCheck.valid) {
      res.status(400).json({ error: dagCheck.error, errorCode: 'INVALID_WORKFLOW_GRAPH' });
      return;
    }

    const isCreate = !parsed.data.id;
    if (!requireGovernanceWorkspaceAndQuota(req, res, isCreate ? 'multi_agent_workflows' : undefined)) {
      return;
    }

    const state = storage.getState();
    const now = new Date().toISOString();
    const idx = parsed.data.id
      ? state.multiAgentWorkflows.findIndex((w) => w.id === parsed.data.id)
      : -1;

    if (idx >= 0) {
      const updated: MultiAgentWorkflow = {
        ...state.multiAgentWorkflows[idx],
        ...parsed.data,
        name: sanitizePlainLabel(parsed.data.name, 140),
        description: sanitizePlainLabel(parsed.data.description, 400),
        updatedAt: now,
      };
      state.multiAgentWorkflows[idx] = updated;
      storage.persistToDisk();
      res.json({ workflow: updated });
      return;
    }

    const created: MultiAgentWorkflow = {
      id: `mwf_${Date.now()}`,
      workspaceId: wsId,
      name: sanitizePlainLabel(parsed.data.name, 140),
      description: sanitizePlainLabel(parsed.data.description, 400),
      maxSteps: parsed.data.maxSteps,
      maxDepth: parsed.data.maxDepth,
      maxTokensBudget: parsed.data.maxTokensBudget,
      timeoutMs: parsed.data.timeoutMs,
      nodes: parsed.data.nodes,
      edges: parsed.data.edges,
      createdAt: now,
      updatedAt: now,
    };
    state.multiAgentWorkflows.unshift(created);
    storage.persistToDisk();
    res.status(201).json({ workflow: created });
  });

  app.post('/api/v3/multi-agent-workflows/:id/run', aiRateLimit, async (req, res) => {
    const actorId = getActorId(req);
    const wf = storage.getState().multiAgentWorkflows.find((w) => w.id === req.params.id);
    if (!wf) {
      res.status(404).json({ error: 'Multi-Agent Workflow not found' });
      return;
    }
    const isSimulation = Boolean(req.body?.isSimulation);
    if (!isSimulation && !requireGovernanceWorkspaceAndQuota(req, res, 'requests')) return;

    try {
      const run = await executeMultiAgentWorkflow({
        workflow: wf,
        initialInput: typeof req.body?.initialInput === 'string' && req.body.initialInput.trim()
          ? req.body.initialInput
          : 'Design a resilient SaaS onboarding flow with strict validation.',
        isSimulation,
        actorId,
        approveNodeId: typeof req.body?.approveNodeId === 'string' ? req.body.approveNodeId : undefined,
        retryNodeId: typeof req.body?.retryNodeId === 'string' ? req.body.retryNodeId : undefined,
      });
      res.json({ workflow: wf, run });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Execution failed' });
    }
  });

  // 3. Adaptive Prompt Evolution Engine
  app.get('/api/v3/evolution', (req, res) => {
    const wsId = getWorkspaceId(req);
    const state = storage.getState();
    const pref = state.learningPreferences.find((p) => p.workspaceId === wsId) || {
      workspaceId: wsId,
      preferredStrategies: ['structured_output', 'constraint_based'],
      avoidPatterns: ['unbounded generic filler'],
      strictFormatPreference: 'auto' as const,
      autoSuggestEvolution: true,
      updatedAt: new Date().toISOString(),
    };
    res.json({
      evolutions: state.evolutions.filter((e) => e.workspaceId === wsId),
      learningPreference: pref,
    });
  });

  app.post('/api/v3/evolution/propose', aiRateLimit, async (req, res) => {
    const wsId = getWorkspaceId(req);
    const parsed = z
      .object({
        promptId: safeIdSchema.optional(),
        promptTitle: z.string().min(1).max(140).default('Candidate Prompt'),
        originalPrompt: z.string().min(10).max(16000),
        targetModelId: safeIdSchema.default('anthropic-claude'),
        feedbackNotes: z.string().max(2000).optional(),
        locale: z.enum(['fa', 'en']).default('fa'),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid evolution request' });
      return;
    }
    if (!requireGovernanceWorkspaceAndQuota(req, res, 'requests', parsed.data.targetModelId)) return;

    const state = storage.getState();
    const targetModel = findModelProfile(parsed.data.targetModelId, state.customModels);
    const evo = await generatePromptEvolution({
      workspaceId: wsId,
      promptId: parsed.data.promptId,
      promptTitle: sanitizePlainLabel(parsed.data.promptTitle, 140),
      originalPrompt: parsed.data.originalPrompt,
      targetModel,
      feedbackNotes: parsed.data.feedbackNotes,
      locale: parsed.data.locale as UILocale,
      settings: state.settings,
      useTemplateFallback: parsed.data.useTemplateFallback,
    });
    state.evolutions.unshift(evo);
    storage.persistToDisk();
    res.status(201).json({ evolution: evo });
  });

  app.post('/api/v3/evolution/:id/decide', (req, res) => {
    const actorId = getActorId(req);
    const decision = req.body?.decision as 'approved' | 'rejected' | 'rolled_back';
    if (!['approved', 'rejected', 'rolled_back'].includes(decision)) {
      res.status(400).json({ error: 'Decision must be approved, rejected, or rolled_back' });
      return;
    }
    const state = storage.getState();
    const evo = state.evolutions.find((e) => e.id === req.params.id);
    if (!evo) {
      res.status(404).json({ error: 'Evolution record not found' });
      return;
    }
    evo.status = decision;
    evo.decidedAt = new Date().toISOString();

    // Only apply to SavedPrompt in library upon EXPLICIT human approval (never auto-replace!)
    if (decision === 'approved' && evo.promptId) {
      storage.updatePrompt(evo.promptId, (prev) => ({
        ...prev,
        content: evo.candidatePrompt,
        updatedAt: new Date().toISOString(),
        versions: [
          {
            versionId: `ver_${Date.now()}`,
            versionNumber: prev.versions.length + 1,
            content: evo.candidatePrompt,
            sections: prev.sections,
            targetModelId: prev.targetModelId,
            qualityScore: evo.candidateScore,
            changeNote: 'Approved via Adaptive Prompt Evolution Engine',
            createdAt: new Date().toISOString(),
            createdBy: actorId,
          },
          ...prev.versions,
        ],
      }));
    } else if (decision === 'rolled_back' && evo.promptId) {
      storage.updatePrompt(evo.promptId, (prev) => ({
        ...prev,
        content: evo.originalPrompt,
        updatedAt: new Date().toISOString(),
      }));
    }

    recordAuditEvent({
      actorId,
      actorRole: storage.getUserRole(actorId),
      workspaceId: evo.workspaceId,
      category: 'governance',
      action: `EVOLUTION_${decision.toUpperCase()}`,
      targetId: evo.id,
      outcome: decision === 'rejected' ? 'blocked' : 'completed',
      detail: `Prompt evolution "${evo.promptTitle}" -> ${decision}`,
    });
    storage.persistToDisk();
    res.json({ evolution: evo });
  });

  app.put('/api/v3/evolution/preferences', (req, res) => {
    const wsId = getWorkspaceId(req);
    const state = storage.getState();
    const idx = state.learningPreferences.findIndex((p) => p.workspaceId === wsId);
    const updated = {
      workspaceId: wsId,
      preferredStrategies: Array.isArray(req.body?.preferredStrategies)
        ? req.body.preferredStrategies
        : ['structured_output'],
      avoidPatterns: Array.isArray(req.body?.avoidPatterns) ? req.body.avoidPatterns : [],
      strictFormatPreference: req.body?.strictFormatPreference || 'auto',
      autoSuggestEvolution: Boolean(req.body?.autoSuggestEvolution ?? true),
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) state.learningPreferences[idx] = updated;
    else state.learningPreferences.push(updated);
    storage.persistToDisk();
    res.json({ learningPreference: updated });
  });

  // 4. A/B Testing & Benchmark Engine
  app.get('/api/v3/ab-testing', (req, res) => {
    const wsId = getWorkspaceId(req);
    const state = storage.getState();
    res.json({
      experiments: state.abExperiments.filter((e) => e.workspaceId === wsId),
      benchmarks: state.benchmarkSuites,
    });
  });

  app.post('/api/v3/ab-testing/run', aiRateLimit, async (req, res) => {
    const wsId = getWorkspaceId(req);
    const parsed = z
      .object({
        title: z.string().min(2).max(140),
        testInputs: z.array(z.string().min(2).max(1200)).min(1).max(5),
        expectedFormat: z.enum(['markdown', 'json', 'xml', 'text']).default('markdown'),
        variants: z
          .array(
            z.object({
              id: z.string().min(1),
              label: z.string().min(1).max(80),
              promptText: z.string().min(8).max(8000),
              targetModelId: safeIdSchema,
            })
          )
          .min(2)
          .max(4),
        criteria: z
          .object({
            accuracyWeight: z.number().min(0).max(5).default(2),
            instructionFollowingWeight: z.number().min(0).max(5).default(2),
            completenessWeight: z.number().min(0).max(5).default(1.5),
            consistencyWeight: z.number().min(0).max(5).default(1),
            formatComplianceWeight: z.number().min(0).max(5).default(1.5),
            relevanceWeight: z.number().min(0).max(5).default(1),
            minAcceptableScore: z.number().min(0).max(100).default(70),
          })
          .optional(),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid A/B experiment configuration' });
      return;
    }
    if (!requireGovernanceWorkspaceAndQuota(req, res, 'requests')) return;

    const experiment = await runABExperiment({
      workspaceId: wsId,
      title: sanitizePlainLabel(parsed.data.title, 140),
      testInputs: parsed.data.testInputs,
      expectedFormat: parsed.data.expectedFormat,
      variants: parsed.data.variants,
      criteria: parsed.data.criteria || {
        accuracyWeight: 2,
        instructionFollowingWeight: 2,
        completenessWeight: 1.5,
        consistencyWeight: 1,
        formatComplianceWeight: 1.5,
        relevanceWeight: 1,
        minAcceptableScore: 70,
      },
      settings: storage.getState().settings,
      useTemplateFallback: parsed.data.useTemplateFallback,
    });
    const state = storage.getState();
    state.abExperiments.unshift(experiment);
    storage.persistToDisk();
    res.status(201).json({ experiment });
  });

  // 5. Prompt Marketplace (Strict Paid Paywall Enforcement & Honest Payment Provider Status)
  app.get('/api/v3/marketplace', (req, res) => {
    const actorId = getActorId(req);
    const state = storage.getState();
    const role = storage.getUserRole(actorId);
    const purchasedIds = new Set(
      state.marketplacePurchases
        .filter((p) => p.buyerId === actorId && p.paymentStatus === 'completed')
        .map((p) => p.productId)
    );

    const visibleProducts = state.marketplaceProducts
      .filter((p) => p.moderationStatus === 'approved' || role === 'admin' || p.authorId === actorId)
      .map((p) => {
        const unlocked =
          p.pricingType === 'free' || p.authorId === actorId || purchasedIds.has(p.id);
        return {
          ...p,
          isUnlocked: unlocked,
          // CRITICAL SECURITY GUARD: Never leak paid prompt body to unpurchased users
          fullPromptBody: unlocked
            ? p.fullPromptBody
            : '[LOCKED — Paid listing body hidden until verified purchase]',
        };
      });

    res.json({
      categories: MARKETPLACE_CATEGORIES,
      products: visibleProducts,
      purchases: state.marketplacePurchases.filter((p) => p.buyerId === actorId),
      reviews: state.marketplaceReviews,
      reports: role === 'admin' ? state.marketplaceReports : state.marketplaceReports.filter((r) => r.reporterId === actorId),
      paymentProviderConfigured: state.subscription.paymentProviderConfigured,
    });
  });

  app.post('/api/v3/marketplace/products', (req, res) => {
    const actorId = getActorId(req);
    const state = storage.getState();
    const actor = state.users.find((u) => u.id === actorId);
    const parsed = z
      .object({
        title: z.string().min(3).max(140),
        summary: z.string().min(10).max(400),
        category: z.string().min(2).max(60),
        targetModelId: safeIdSchema,
        pricingType: z.enum(['free', 'paid']).default('free'),
        priceUsd: z.number().min(0).max(999).default(0),
        licenseType: z.enum(['standard_commercial', 'personal_use', 'open_mit']).default('standard_commercial'),
        refundPolicy: z.string().max(300).default('14-day reviewable refund policy'),
        tags: z.array(z.string().max(30)).default([]),
        previewSnippet: z.string().min(5).max(500),
        fullPromptBody: z.string().min(15).max(16000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid marketplace listing payload' });
      return;
    }

    const now = new Date().toISOString();
    const product: MarketplaceProduct = {
      id: `mkt_${Date.now()}`,
      title: sanitizePlainLabel(parsed.data.title, 140),
      summary: sanitizePlainLabel(parsed.data.summary, 400),
      category: (MARKETPLACE_CATEGORIES.includes(parsed.data.category as MarketplaceCategory)
        ? parsed.data.category
        : 'Productivity') as MarketplaceCategory,
      targetModelId: parsed.data.targetModelId,
      pricingType: parsed.data.pricingType,
      priceUsd: parsed.data.pricingType === 'free' ? 0 : parsed.data.priceUsd,
      isFeatured: false,
      authorId: actorId,
      authorName: actor?.name || actorId,
      authorBio: 'PROMPTFORGE Creator',
      version: '1.0.0',
      licenseType: parsed.data.licenseType,
      refundPolicy: sanitizePlainLabel(parsed.data.refundPolicy, 300),
      tags: parsed.data.tags,
      previewSnippet: parsed.data.previewSnippet,
      fullPromptBody: parsed.data.fullPromptBody,
      viewsCount: 1,
      salesCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      moderationStatus: 'approved',
      createdAt: now,
      updatedAt: now,
    };

    state.marketplaceProducts.unshift(product);
    storage.persistToDisk();
    res.status(201).json({ product: { ...product, isUnlocked: true } });
  });

  app.post('/api/v3/marketplace/products/:id/acquire', (req, res) => {
    const actorId = getActorId(req);
    const state = storage.getState();
    const product = state.marketplaceProducts.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Marketplace listing not found' });
      return;
    }

    if (product.pricingType === 'paid') {
      if (!state.subscription.paymentProviderConfigured) {
        // STRICT HONESTY: Refuse fake paid purchase completion when Stripe is unconfigured
        res.status(402).json({
          error:
            'Paid Marketplace checkout requires a configured payment provider (STRIPE_SECRET_KEY on server). Free listings can be claimed immediately.',
          errorCode: 'PAYMENT_PROVIDER_UNCONFIGURED',
        });
        return;
      }
      // Real Stripe Checkout creation would occur here when configured
      res.status(501).json({
        error: 'Redirect to Stripe Checkout Session required before unlocking paid entitlement.',
        errorCode: 'STRIPE_CHECKOUT_REQUIRED',
      });
      return;
    }

    // Legitimate Free Claim & Workspace Installation
    const already = state.marketplacePurchases.find(
      (p) => p.productId === product.id && p.buyerId === actorId
    );
    if (!already) {
      state.marketplacePurchases.unshift({
        id: `pur_${Date.now()}`,
        productId: product.id,
        productTitle: product.title,
        buyerId: actorId,
        amountUsd: 0,
        paymentProvider: 'free_claim',
        paymentStatus: 'completed',
        licenseKey: `PF-FREE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        createdAt: new Date().toISOString(),
      });
      product.salesCount += 1;
      storage.persistToDisk();
    }

    res.json({
      unlocked: true,
      fullPromptBody: product.fullPromptBody,
      purchase: already || state.marketplacePurchases[0],
    });
  });

  app.post('/api/v3/marketplace/products/:id/reviews', (req, res) => {
    const actorId = getActorId(req);
    const state = storage.getState();
    const product = state.marketplaceProducts.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }
    const parsed = z
      .object({ rating: z.number().int().min(1).max(5), comment: z.string().min(3).max(600) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid rating (1-5) and comment required' });
      return;
    }
    const actor = state.users.find((u) => u.id === actorId);
    const review = {
      id: `rev_${Date.now()}`,
      productId: product.id,
      authorId: actorId,
      authorName: actor?.name || actorId,
      rating: parsed.data.rating,
      comment: sanitizePlainLabel(parsed.data.comment, 600),
      createdAt: new Date().toISOString(),
    };
    state.marketplaceReviews.unshift(review);
    const allForProduct = state.marketplaceReviews.filter((r) => r.productId === product.id);
    product.ratingCount = allForProduct.length;
    product.ratingAvg = Number(
      (allForProduct.reduce((s, r) => s + r.rating, 0) / allForProduct.length).toFixed(1)
    );
    storage.persistToDisk();
    res.status(201).json({ review, product });
  });

  app.post('/api/v3/marketplace/products/:id/report', (req, res) => {
    const actorId = getActorId(req);
    const parsed = z
      .object({
        reason: z.enum(['broken_prompt', 'misleading', 'unsafe_content', 'copyright', 'refund_complaint']),
        details: z.string().min(5).max(800),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid report reason and details required' });
      return;
    }
    const report = {
      id: `rep_${Date.now()}`,
      productId: req.params.id,
      reporterId: actorId,
      reason: parsed.data.reason,
      details: sanitizePlainLabel(parsed.data.details, 800),
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    storage.getState().marketplaceReports.unshift(report);
    storage.persistToDisk();
    res.status(201).json({ report });
  });

  app.patch('/api/v3/marketplace/products/:id/moderate', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const status = req.body?.moderationStatus as 'approved' | 'under_review' | 'suspended';
    if (!['approved', 'under_review', 'suspended'].includes(status)) {
      res.status(400).json({ error: 'Invalid moderation status' });
      return;
    }
    const product = storage.getState().marketplaceProducts.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    product.moderationStatus = status;
    storage.persistToDisk();
    res.json({ product });
  });

  // 6. Prompt Quality Intelligence 3.0
  app.post('/api/v3/quality-v3/analyze', (req, res) => {
    const parsed = z
      .object({
        promptText: z.string().min(2).max(20000),
        targetModelId: safeIdSchema.default('anthropic-claude'),
        activityType: z.string().default('software_dev'),
        locale: z.enum(['fa', 'en']).default('fa'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid promptText for Quality 3.0 analysis' });
      return;
    }
    const model = findModelProfile(parsed.data.targetModelId, storage.getState().customModels);
    const readiness = analyzePromptQuality3(
      parsed.data.promptText,
      model,
      parsed.data.activityType as TaskActivityType,
      parsed.data.locale as UILocale
    );
    res.json({ readiness });
  });

  // 7. Multimodal Prompt Engineering
  app.post('/api/v3/multimodal/analyze', aiRateLimit, async (req, res) => {
    const wsId = getWorkspaceId(req);
    const parsed = z
      .object({
        kind: z.enum(['image', 'pdf_doc', 'audio', 'video', 'structured_data']),
        fileName: z.string().min(1).max(160),
        mimeType: z.string().min(3).max(100),
        base64Data: z.string().max(11_000_000).optional(), // ~8MB binary max
        textContent: z.string().max(200_000).optional(),
        targetModelId: safeIdSchema.default('midjourney'),
        outputLanguage: z.enum(['fa', 'en', 'bilingual']).default('en'),
        userGoal: z.string().max(1000).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid multimodal input or file exceeds maximum allowed size.' });
      return;
    }
    if (!ALLOWED_MULTIMODAL_MIMES.has(parsed.data.mimeType.toLowerCase())) {
      res.status(400).json({
        error: `Unsupported MIME type "${parsed.data.mimeType}". Allowed: PNG/JPEG/WEBP/GIF, PDF/TXT/MD/CSV/JSON, MP3/WAV/OGG/WEBM, MP4.`,
        errorCode: 'UNSUPPORTED_MIME_TYPE',
      });
      return;
    }
    if (!parsed.data.base64Data && !parsed.data.textContent) {
      res.status(400).json({ error: 'Provide either base64Data or textContent for analysis.' });
      return;
    }
    if (!requireGovernanceWorkspaceAndQuota(req, res, 'requests', parsed.data.targetModelId)) return;

    try {
      const result = await analyzeMultimodalToPrompt({
        request: parsed.data,
        workspaceId: wsId,
        settings: storage.getState().settings,
      });
      res.json({ result });
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  // 8. Intelligent Model Router
  app.post('/api/v3/router/recommend', (req, res) => {
    const actorId = getActorId(req);
    const parsed = z
      .object({
        requestText: z.string().min(2).max(8000),
        mode: z
          .enum(['cheapest', 'fastest', 'highest_capability', 'best_balanced', 'user_preferred'])
          .default('best_balanced'),
        requireMultimodal: z.boolean().optional(),
        requireTools: z.boolean().optional(),
        maxBudgetPer1MUsd: z.number().nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid router query' });
      return;
    }
    const state = storage.getState();
    const profile = state.personalProfiles.find((p) => p.userId === actorId);
    const result = recommendModelsForTask({
      requestText: parsed.data.requestText,
      mode: parsed.data.mode,
      models: storage.getAllModels(),
      pricing: state.pricing,
      policy: state.organizationPolicy,
      userPreferredModelIds: profile?.favoriteModelIds || [],
      requireMultimodal: parsed.data.requireMultimodal,
      requireTools: parsed.data.requireTools,
      maxBudgetPer1MUsd: parsed.data.maxBudgetPer1MUsd,
    });
    res.json({ result });
  });

  // 9. AI Knowledge Graph
  app.get('/api/v3/knowledge-graph', (req, res) => {
    const state = storage.getState();
    const wsFilter = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
    const graph = buildRealKnowledgeGraph({
      workspaces: wsFilter
        ? state.workspaces.filter((w) => w.id === wsFilter)
        : state.workspaces,
      prompts: state.prompts,
      models: storage.getAllModels(),
      agents: state.agents,
      workflows: state.workflows,
      multiAgentWorkflows: state.multiAgentWorkflows,
      contexts: state.contexts,
      testSuites: state.testSuites,
    });
    res.json({ graph });
  });

  // 10. AI App Builder
  app.get('/api/v3/app-builder', (req, res) => {
    const wsId = getWorkspaceId(req);
    res.json({
      blueprints: storage.getState().appBlueprints.filter((b) => b.workspaceId === wsId),
    });
  });

  app.post('/api/v3/app-builder/blueprint', aiRateLimit, async (req, res) => {
    const wsId = getWorkspaceId(req);
    const parsed = z
      .object({
        idea: z.string().min(6).max(6000),
        locale: z.enum(['fa', 'en']).default('fa'),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide an application idea (at least 6 chars).' });
      return;
    }
    if (!requireGovernanceWorkspaceAndQuota(req, res, 'requests')) return;
    const blueprint = await generateAppBlueprint({
      workspaceId: wsId,
      idea: parsed.data.idea,
      locale: parsed.data.locale as UILocale,
      settings: storage.getState().settings,
      useTemplateFallback: parsed.data.useTemplateFallback,
    });
    storage.getState().appBlueprints.unshift(blueprint);
    storage.persistToDisk();
    res.status(201).json({ blueprint });
  });

  app.post('/api/v3/app-builder/:id/prototype', (req, res) => {
    const bp = storage.getState().appBlueprints.find((b) => b.id === req.params.id);
    if (!bp) {
      res.status(404).json({ error: 'Blueprint not found' });
      return;
    }
    const prototype = buildSafeAppPrototype(bp);
    res.json({ prototype });
  });

  // 11 & 16. Enterprise Governance & Audit Trails
  app.get('/api/v3/governance', (_req, res) => {
    const state = storage.getState();
    res.json({
      policy: state.organizationPolicy,
      auditEvents: state.auditEvents.slice(0, 120),
      models: storage.getAllModels().map((m) => ({ id: m.id, name: m.name, vendor: m.vendor })),
      tools: BUILT_IN_AGENT_TOOLS,
      templates: state.templates.map((t) => ({ id: t.id, title: t.title })),
      analytics: {
        totalPrompts: state.prompts.filter((p) => !p.isDeleted).length,
        totalAgents: state.agents.length,
        totalMultiAgentWorkflows: state.multiAgentWorkflows.length,
        blockedEventsCount: state.auditEvents.filter((e) => e.outcome === 'blocked').length,
      },
    });
  });

  app.put('/api/v3/governance/policy', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const actorId = getActorId(req);
    const parsed = z
      .object({
        organizationName: z.string().min(2).max(120).optional(),
        enforceWorkspaceIsolation: z.boolean().optional(),
        allowedModelIds: z.array(safeIdSchema).optional(),
        allowedToolIds: z.array(safeIdSchema).optional(),
        allowPublicSharing: z.boolean().optional(),
        requireApprovalForSensitiveAgentTools: z.boolean().optional(),
        approvedTemplateIds: z.array(safeIdSchema).optional(),
        maxDailyOrgRequests: z.number().int().min(10).max(100000).optional(),
        dataRetentionDays: z.number().int().min(7).max(3650).optional(),
        redactSensitiveLogs: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid governance policy update' });
      return;
    }
    const state = storage.getState();
    state.organizationPolicy = {
      ...state.organizationPolicy,
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    recordAuditEvent({
      actorId,
      actorRole: storage.getUserRole(actorId),
      workspaceId: getWorkspaceId(req),
      category: 'governance',
      action: 'GOVERNANCE_POLICY_UPDATED',
      outcome: 'completed',
      detail: `Allowed models: ${
        state.organizationPolicy.allowedModelIds.length === 0
          ? 'All'
          : state.organizationPolicy.allowedModelIds.join(', ')
      }; Isolation=${state.organizationPolicy.enforceWorkspaceIsolation}`,
    });
    storage.persistToDisk();
    res.json({ policy: state.organizationPolicy });
  });

  // 12. Integration Hub, SDK Docs & API Key Rotation
  app.get('/api/v3/integrations', (_req, res) => {
    const state = storage.getState();
    const geminiOk = isGeminiConfigured();
    const stripeOk = state.subscription.paymentProviderConfigured;

    const integrations: IntegrationItem[] = [
      {
        id: 'int_gemini',
        name: 'Google Gemini Server SDK',
        category: 'ai_providers',
        description: 'Official @google/genai server-side engine for generation, testing, agents & multimodal.',
        envVarName: 'GEMINI_API_KEY',
        configured: geminiOk,
        statusLabel: geminiOk ? 'Connected (Server Env)' : 'Unconfigured',
        capabilities: ['Generation', 'Multimodal', 'Agents', 'AI-as-a-Judge'],
      },
      {
        id: 'int_openai_adapter',
        name: 'OpenAI Provider Adapter',
        category: 'ai_providers',
        description: 'External OpenAI key adapter for direct multi-provider routing.',
        envVarName: 'OPENAI_API_KEY',
        configured: Boolean(process.env.OPENAI_API_KEY),
        statusLabel: process.env.OPENAI_API_KEY ? 'Configured' : 'Unconfigured',
        capabilities: ['Routing Target', 'A/B Comparison'],
      },
      {
        id: 'int_anthropic_adapter',
        name: 'Anthropic Claude Adapter',
        category: 'ai_providers',
        description: 'External Anthropic API key adapter for direct Claude execution.',
        envVarName: 'ANTHROPIC_API_KEY',
        configured: Boolean(process.env.ANTHROPIC_API_KEY),
        statusLabel: process.env.ANTHROPIC_API_KEY ? 'Configured' : 'Unconfigured',
        capabilities: ['Routing Target', 'XML Prompts'],
      },
      {
        id: 'int_github',
        name: 'GitHub Repository Sync',
        category: 'developer_tools',
        description: 'Export prompt specs and blueprints via GitHub REST API.',
        envVarName: 'GITHUB_TOKEN',
        configured: Boolean(process.env.GITHUB_TOKEN),
        statusLabel: process.env.GITHUB_TOKEN ? 'Configured' : 'Unconfigured',
        capabilities: ['Prompt PR Export', 'Version Sync'],
      },
      {
        id: 'int_webhooks',
        name: 'Outbound HMAC Webhooks',
        category: 'automation_platforms',
        description: 'Real SSRF-protected HMAC-SHA256 webhooks for n8n, Zapier, Make, or custom services.',
        envVarName: 'Configured via Developer API Tab',
        configured: state.webhooks.some((w) => w.isActive),
        statusLabel: state.webhooks.some((w) => w.isActive)
          ? `${state.webhooks.filter((w) => w.isActive).length} Active Webhook(s)`
          : 'No Active Webhooks',
        capabilities: ['prompt.generated', 'workflow.completed'],
      },
      {
        id: 'int_notion',
        name: 'Notion Knowledge Sync',
        category: 'productivity_tools',
        description: 'Sync workspace contexts and prompt documentation with Notion.',
        envVarName: 'NOTION_API_KEY',
        configured: Boolean(process.env.NOTION_API_KEY),
        statusLabel: process.env.NOTION_API_KEY ? 'Configured' : 'Unconfigured',
        capabilities: ['Knowledge Import'],
      },
      {
        id: 'int_gcs_s3',
        name: 'Object Storage Archive',
        category: 'cloud_storage',
        description: 'Encrypted export archive to Cloud Storage / S3 buckets.',
        envVarName: 'STORAGE_BUCKET_URL',
        configured: Boolean(process.env.STORAGE_BUCKET_URL),
        statusLabel: process.env.STORAGE_BUCKET_URL ? 'Configured' : 'Unconfigured',
        capabilities: ['Audit Export', 'Library Backup'],
      },
      {
        id: 'int_pdf_parser',
        name: 'Multimodal Document Analyzer',
        category: 'document_services',
        description: 'Native PDF, Markdown, JSON, CSV, and media ingestion via Gemini Multimodal.',
        envVarName: 'GEMINI_API_KEY',
        configured: geminiOk,
        statusLabel: geminiOk ? 'Ready' : 'Requires GEMINI_API_KEY',
        capabilities: ['PDF-to-Prompt', 'Structured Extraction'],
      },
      {
        id: 'int_slack',
        name: 'Slack / Discord Alerts',
        category: 'communication_platforms',
        description: 'Send Human Approval Gate alerts and incident notifications.',
        envVarName: 'SLACK_WEBHOOK_URL',
        configured: Boolean(process.env.SLACK_WEBHOOK_URL),
        statusLabel: process.env.SLACK_WEBHOOK_URL ? 'Configured' : 'Unconfigured',
        capabilities: ['Approval Notifications', 'Incident Alerts'],
      },
      {
        id: 'int_stripe',
        name: 'Stripe Billing & Marketplace',
        category: 'automation_platforms',
        description: 'Real server-side Stripe checkout for paid plans and paid Marketplace prompts.',
        envVarName: 'STRIPE_SECRET_KEY',
        configured: stripeOk,
        statusLabel: stripeOk ? 'Configured' : 'Unconfigured',
        capabilities: ['Paid Subscriptions', 'Marketplace Payouts'],
      },
    ];

    res.json({
      integrations,
      apiRequestLogs: state.apiRequestLogs.slice(0, 40),
      apiKeysCount: state.apiKeys.filter((k) => !k.isRevoked).length,
    });
  });

  app.post('/api/v3/developer/keys/:id/rotate', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const state = storage.getState();
    const oldKey = state.apiKeys.find((k) => k.id === req.params.id);
    if (!oldKey) {
      res.status(404).json({ error: 'API key not found' });
      return;
    }
    oldKey.isRevoked = true;
    const { rawKey, prefix, hash } = generateDeveloperApiKey();
    const nextKey = {
      id: `key_${Date.now()}`,
      name: `${oldKey.name} (Rotated)`,
      keyPrefix: prefix,
      keyHash: hash,
      scopes: oldKey.scopes,
      isRevoked: false,
      requestsCount: 0,
      createdAt: new Date().toISOString(),
    };
    state.apiKeys.unshift(nextKey);
    recordAuditEvent({
      actorId: getActorId(req),
      actorRole: storage.getUserRole(getActorId(req)),
      workspaceId: getWorkspaceId(req),
      category: 'api_key',
      action: 'API_KEY_ROTATED',
      targetId: nextKey.id,
      outcome: 'completed',
      detail: `Rotated key "${oldKey.name}" -> new prefix ${prefix}`,
    });
    storage.persistToDisk();
    res.json({
      apiKey: {
        id: nextKey.id,
        name: nextKey.name,
        keyPrefix: nextKey.keyPrefix,
        scopes: nextKey.scopes,
        createdAt: nextKey.createdAt,
      },
      oneTimeRawKey: rawKey,
    });
  });

  // 13. Advanced Observability, Incident Management & Redacted Execution Replay
  app.get('/api/v3/observability', (_req, res) => {
    const state = storage.getState();
    const errorLogs = state.logs.filter((l) => l.level === 'error');
    const agentRuns = state.agentExecutions;
    const agentFailures = agentRuns.filter((e) => e.status === 'failed').length;
    const multiRuns = state.multiAgentWorkflows
      .map((w) => w.lastRun)
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    const multiFailures = multiRuns.filter((r) => r.status === 'failed').length;

    const totalTokens = state.usageLedger.reduce(
      (s, e) => s + e.inputTokens + e.outputTokens,
      0
    );
    const knownCosts = state.usageLedger
      .map((e) => e.estimatedCostUsd)
      .filter((c): c is number => typeof c === 'number');
    const totalCostUsd =
      knownCosts.length > 0
        ? Number(knownCosts.reduce((s, c) => s + c, 0).toFixed(4))
        : null;

    // Build redacted replay list from real agent + multi-agent executions
    const replays = [
      ...agentRuns.slice(0, 10).map((e) => ({
        id: e.executionId,
        kind: 'agent' as const,
        name: e.agentName,
        status: e.status,
        mode: e.mode,
        totalTokens: e.totalTokens,
        startedAt: e.startedAt,
        steps: e.steps.map((s) => ({
          label: s.title,
          status: s.status,
          durationMs: s.durationMs,
          detail: redactSensitiveText(s.detail),
          output: redactSensitiveText(s.toolOutput || ''),
        })),
        finalOutputPreview: redactSensitiveText(e.finalOutput.slice(0, 600)),
      })),
      ...multiRuns.slice(0, 10).map((r) => ({
        id: r.runId,
        kind: 'multi_agent' as const,
        name: r.workflowId,
        status: r.status,
        mode: r.isSimulation ? 'simulation' : 'live',
        totalTokens: r.totalTokens,
        startedAt: r.startedAt,
        steps: r.nodeStates.map((ns) => ({
          label: ns.nodeLabel,
          status: ns.status,
          durationMs: ns.durationMs,
          detail: redactSensitiveText(ns.inputSnapshot.slice(0, 140)),
          output: redactSensitiveText(ns.outputSnapshot.slice(0, 220)),
        })),
        finalOutputPreview: redactSensitiveText(r.finalOutput.slice(0, 600)),
      })),
    ];

    res.json({
      metrics: {
        requestsToday: state.usage.requestsToday,
        totalLedgerCalls: state.usageLedger.length,
        providerErrorCount: errorLogs.length,
        agentExecutionsCount: agentRuns.length,
        agentFailuresCount: agentFailures,
        multiAgentRunsCount: multiRuns.length,
        multiAgentFailuresCount: multiFailures,
        apiAvailabilityPercent:
          state.usageLedger.length === 0
            ? 100
            : Math.max(
                0,
                Math.round(
                  ((state.usageLedger.length - errorLogs.length) /
                    Math.max(1, state.usageLedger.length)) *
                    100
                )
              ),
        activeAutomationsCount: state.automations.filter((a) => a.isActive).length,
        totalTokens,
        totalCostUsd,
      },
      incidents: state.incidents,
      replays,
      recentErrors: errorLogs.slice(0, 15),
    });
  });

  app.post('/api/v3/observability/incidents', (req, res) => {
    const parsed = z
      .object({
        title: z.string().min(3).max(140),
        affectedModule: z.string().min(2).max(80),
        severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
        notes: z.string().max(1000).default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid incident payload' });
      return;
    }
    const incident = {
      id: `inc_${Date.now()}`,
      title: sanitizePlainLabel(parsed.data.title, 140),
      affectedModule: sanitizePlainLabel(parsed.data.affectedModule, 80),
      severity: parsed.data.severity,
      status: 'open' as const,
      notes: sanitizePlainLabel(parsed.data.notes, 1000),
      createdAt: new Date().toISOString(),
    };
    storage.getState().incidents.unshift(incident);
    storage.persistToDisk();
    res.status(201).json({ incident });
  });

  app.patch('/api/v3/observability/incidents/:id', (req, res) => {
    const state = storage.getState();
    const inc = state.incidents.find((i) => i.id === req.params.id);
    if (!inc) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    const status = req.body?.status as 'open' | 'investigating' | 'mitigated' | 'resolved';
    if (status && ['open', 'investigating', 'mitigated', 'resolved'].includes(status)) {
      inc.status = status;
      if (status === 'resolved') inc.resolvedAt = new Date().toISOString();
    }
    if (typeof req.body?.notes === 'string') {
      inc.notes = sanitizePlainLabel(req.body.notes, 1000);
    }
    storage.persistToDisk();
    res.json({ incident: inc });
  });

  // 15. Subscription & Monetization (Configurable Plans + Real Provider Gating)
  app.get('/api/v3/billing', (_req, res) => {
    const state = storage.getState();
    res.json({
      plans: state.subscriptionPlans,
      subscription: state.subscription,
      billingRecords: state.billingRecords,
      usage: {
        requestsToday: state.usage.requestsToday,
        agentsCount: state.agents.length,
        multiAgentWorkflowsCount: state.multiAgentWorkflows.length,
        workspacesCount: state.workspaces.length,
      },
    });
  });

  app.put('/api/v3/billing/plans/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const state = storage.getState();
    const plan = state.subscriptionPlans.find((p) => p.id === (req.params.id as PlanTier));
    if (!plan) {
      res.status(404).json({ error: 'Subscription plan not found' });
      return;
    }
    const parsed = z
      .object({
        monthlyPriceUsd: z.number().min(0).max(10000).optional(),
        monthlyRequestsLimit: z.number().int().min(10).max(10_000_000).optional(),
        maxAgents: z.number().int().min(1).max(10000).optional(),
        maxMultiAgentWorkflows: z.number().int().min(1).max(10000).optional(),
        maxWorkspaces: z.number().int().min(1).max(1000).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid plan update' });
      return;
    }
    Object.assign(plan, parsed.data);
    storage.persistToDisk();
    res.json({ plan });
  });

  app.post('/api/v3/billing/subscribe', (req, res) => {
    const actorId = getActorId(req);
    const planId = req.body?.planId as PlanTier;
    const state = storage.getState();
    const targetPlan = state.subscriptionPlans.find((p) => p.id === planId);
    if (!targetPlan) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }

    if (targetPlan.monthlyPriceUsd > 0 && !state.subscription.paymentProviderConfigured) {
      // NEVER record fake paid billing records when Stripe is unconfigured
      res.status(402).json({
        error:
          'Upgrading to a paid subscription requires STRIPE_SECRET_KEY configured on the server.',
        errorCode: 'PAYMENT_PROVIDER_UNCONFIGURED',
      });
      return;
    }

    state.subscription = {
      ...state.subscription,
      planId: targetPlan.id,
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 86400_000).toISOString(),
    };
    state.billingRecords.unshift({
      id: `bil_${Date.now()}`,
      invoiceNumber: `PF-INV-${1000 + state.billingRecords.length + 1}`,
      planId: targetPlan.id,
      amountUsd: targetPlan.monthlyPriceUsd,
      status: targetPlan.monthlyPriceUsd === 0 ? 'free_tier' : 'pending_provider',
      description: `Plan switch to ${targetPlan.name}`,
      createdAt: new Date().toISOString(),
    });
    recordAuditEvent({
      actorId,
      actorRole: storage.getUserRole(actorId),
      workspaceId: getWorkspaceId(req),
      category: 'billing',
      action: 'SUBSCRIPTION_UPDATED',
      targetId: targetPlan.id,
      outcome: 'completed',
      detail: `Switched subscription to ${targetPlan.name}`,
    });
    storage.persistToDisk();
    res.json({ subscription: state.subscription, billingRecords: state.billingRecords });
  });
}
