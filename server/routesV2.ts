import type { Express, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  detectContextConflicts,
  runDeterministicDebugger,
  runPromptSecurityAudit,
  validateWorkflowGraph,
} from '../src/core/debuggerAndSecurity';
import { findModelProfile } from '../src/core/modelsRegistry';
import { analyzePromptQuality, parsePromptSections } from '../src/core/promptAnalyzer';
import {
  analyzeRequestDeterministic,
  generatePromptTemplateFallback,
  optimizePromptTemplateFallback,
} from '../src/core/promptEngineFallback';
import {
  DeepIntelligenceReport,
  ExpertToolId,
  OptimizationGoal,
  OutputLanguage,
  PromptQualityTier,
  TaskActivityType,
  TestSuite,
  WebhookConfig,
  WebhookEventType,
  WorkflowDefinition,
  WorkspaceContextItem,
} from '../src/core/types';
import {
  generatePromptWithAI,
  isGeminiConfigured,
  optimizePromptWithAI,
  runDeepIntelligenceWithAI,
  runExpertToolWithAI,
  runMultiModelComparisonWithAI,
  runPromptDebuggerWithAI,
  runTestCaseEvaluationWithAI,
  transformPromptWithAI,
} from './aiEngine';
import {
  generateDeveloperApiKey,
  hashApiKey,
  safeIdSchema,
  sanitizePlainLabel,
  sanitizeUpstreamError,
  validateUploadedContextFile,
  validateWebhookUrl,
} from './security';
import { storage } from './storage';
import {
  dispatchWebhookEvent,
  executeAutomationRule,
  executeWorkflowRun,
} from './workflowAndScheduler';

function getActorId(req: Request): string {
  const header = req.headers['x-actor-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(header)) {
    return header;
  }
  return 'usr_admin';
}

function getWorkspaceId(req: Request): string {
  const header = req.headers['x-workspace-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(header)) {
    return header;
  }
  return 'ws_personal';
}

function requireWorkspaceAccess(
  req: Request,
  res: Response,
  workspaceId: string,
  minRole: 'viewer' | 'editor' | 'admin' | 'owner' = 'viewer'
): boolean {
  const actorId = getActorId(req);
  const role = storage.getWorkspaceRole(workspaceId, actorId);
  if (!role) {
    res.status(403).json({
      error: 'Workspace access denied.',
      errorCode: 'WORKSPACE_FORBIDDEN',
    });
    return false;
  }
  const rank = { viewer: 1, editor: 2, admin: 3, owner: 4 };
  if (rank[role] < rank[minRole]) {
    res.status(403).json({
      error: `Workspace ${minRole} permission required.`,
      errorCode: 'WORKSPACE_ROLE_INSUFFICIENT',
    });
    return false;
  }
  return true;
}

function requireGlobalAdmin(req: Request, res: Response): boolean {
  const role = storage.getUserRole(getActorId(req));
  if (role !== 'admin') {
    res.status(403).json({
      error: 'Admin role required for this action.',
      errorCode: 'FORBIDDEN_ADMIN_ONLY',
    });
    return false;
  }
  return true;
}

function authenticateDeveloperKey(req: Request, res: Response, next: NextFunction): void {
  const state = storage.getState();
  if (!state.featureFlags.enableDeveloperApi) {
    res.status(503).json({ error: 'Developer API is currently disabled by administrator.' });
    return;
  }
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer pf_')) {
    res.status(401).json({ error: 'Missing or invalid Bearer API key (expected pf_live_...).' });
    return;
  }
  const rawKey = auth.slice('Bearer '.length).trim();
  const hashed = hashApiKey(rawKey);
  const keyRecord = state.apiKeys.find((k) => k.keyHash === hashed && !k.isRevoked);
  if (!keyRecord) {
    res.status(401).json({ error: 'API key is invalid or revoked.' });
    return;
  }
  keyRecord.requestsCount += 1;
  keyRecord.lastUsedAt = new Date().toISOString();
  storage.persistToDisk();
  next();
}

export function registerV2Routes(app: Express, aiRateLimit: (req: Request, res: Response, next: NextFunction) => void) {
  // 1. Smart Prompt Intelligence & Adaptive Question Engine
  app.post('/api/v2/intelligence/analyze', aiRateLimit, async (req, res) => {
    const parsed = z
      .object({
        rawRequest: z.string().min(2).max(8000),
        targetModelId: safeIdSchema,
        activityType: z.string(),
        locale: z.enum(['fa', 'en']).default('fa'),
        previousAnswers: z.record(z.string(), z.string().max(1000)).optional(),
        contextIds: z.array(safeIdSchema).optional(),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid intelligence request payload' });
      return;
    }

    const state = storage.getState();
    const model = findModelProfile(parsed.data.targetModelId, state.customModels);
    const workspaceId = getWorkspaceId(req);
    const contexts = state.contexts.filter(
      (c) =>
        c.workspaceId === workspaceId &&
        c.isActive &&
        (!parsed.data.contextIds || parsed.data.contextIds.includes(c.id))
    );

    if (!isGeminiConfigured() || parsed.data.useTemplateFallback) {
      const base = analyzeRequestDeterministic({
        rawRequest: parsed.data.rawRequest,
        targetModel: model,
        activityType: parsed.data.activityType as TaskActivityType,
        outputLanguage: parsed.data.locale,
      });
      const report: DeepIntelligenceReport = {
        id: `int_${Date.now()}`,
        mode: 'template-limited',
        requestSummary: parsed.data.rawRequest.slice(0, 140),
        detectedGoal: base.mainObjective,
        subGoals: ['Clarify specifications', 'Adapt prompt to target model', 'Validate constraints'],
        domainSpecialty: parsed.data.activityType,
        explicitRequirements: base.requirements,
        implicitRequirements: ['Error handling', 'Output verification criteria'],
        extractedInfo: base.technicalDetails,
        missingInfo: base.missingInformation,
        contradictions: [],
        technicalConstraints: base.constraints,
        expectedOutput: base.expectedOutput,
        requiredExpertiseLevel: 'senior',
        projectComplexity: 'moderate',
        potentialRisks: ['Underspecified edge cases if clarification questions are skipped'],
        assumptions: base.assumptions,
        improvementSuggestions: ['Specify target format and explicit negative constraints'],
        recommendedPromptStructure: model.recommendedFormat,
        recommendedStrategies: base.recommendedStrategies,
        completenessPercent: Math.max(30, 85 - base.clarificationQuestions.length * 18),
        adaptiveQuestions: base.clarificationQuestions.map((q) => ({ ...q, isRequired: true })),
        generatedAt: new Date().toISOString(),
      };
      res.json({ report });
      return;
    }

    try {
      const { report, tokenUsage } = await runDeepIntelligenceWithAI({
        rawRequest: parsed.data.rawRequest,
        targetModel: model,
        activityType: parsed.data.activityType as TaskActivityType,
        previousAnswers: parsed.data.previousAnswers,
        contexts,
        locale: parsed.data.locale,
        settings: state.settings,
      });
      storage.recordLedgerEntry({
        workspaceId,
        actionType: 'intelligence',
        engineModelId: state.settings.defaultEngineModel,
        targetModelId: model.id,
        ...tokenUsage,
      });
      res.json({ report });
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  // 2. Prompt Testing Lab
  app.get('/api/v2/testing/suites', (_req, res) => {
    res.json({ suites: storage.getState().testSuites });
  });

  app.post('/api/v2/testing/suites', (req, res) => {
    const parsed = z
      .object({
        id: safeIdSchema.optional(),
        title: z.string().min(2).max(160),
        promptTemplate: z.string().min(5).max(20000),
        targetModelId: safeIdSchema,
        testCases: z
          .array(
            z.object({
              id: z.string(),
              name: z.string().min(1).max(120),
              category: z.enum(['normal', 'complex', 'incomplete', 'contradictory', 'out_of_scope']),
              input: z.string().min(1).max(4000),
              expectedCriteria: z.string().min(2).max(1000),
              expectedFormat: z.enum(['markdown', 'json', 'xml', 'text']).optional(),
            })
          )
          .min(1)
          .max(15),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid test suite payload' });
      return;
    }
    const state = storage.getState();
    const now = new Date().toISOString();
    const existingIdx = parsed.data.id
      ? state.testSuites.findIndex((s) => s.id === parsed.data.id)
      : -1;
    const suite: TestSuite =
      existingIdx >= 0
        ? {
            ...state.testSuites[existingIdx],
            ...parsed.data,
            title: sanitizePlainLabel(parsed.data.title, 160),
            updatedAt: now,
          }
        : {
            id: `ts_${Date.now()}`,
            title: sanitizePlainLabel(parsed.data.title, 160),
            promptTemplate: parsed.data.promptTemplate,
            targetModelId: parsed.data.targetModelId,
            testCases: parsed.data.testCases,
            lastRunResults: [],
            passRate: 0,
            createdAt: now,
            updatedAt: now,
          };
    if (existingIdx >= 0) state.testSuites[existingIdx] = suite;
    else state.testSuites.unshift(suite);
    storage.persistToDisk();
    res.status(201).json({ suite });
  });

  app.post('/api/v2/testing/suites/:id/run', aiRateLimit, async (req, res) => {
    const state = storage.getState();
    if (!state.featureFlags.enableTestingLab) {
      res.status(503).json({ error: 'Prompt Testing Lab is currently disabled.' });
      return;
    }
    const suite = state.testSuites.find((s) => s.id === req.params.id);
    if (!suite) {
      res.status(404).json({ error: 'Test suite not found' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Connected AI Provider required to execute live prompt tests.',
        errorCode: 'MISSING_API_KEY',
      });
      return;
    }
    const locale = req.body?.locale === 'en' ? 'en' : 'fa';
    const workspaceId = getWorkspaceId(req);

    try {
      const results = [];
      for (const tc of suite.testCases) {
        const { result, tokenUsage } = await runTestCaseEvaluationWithAI({
          promptTemplate: suite.promptTemplate,
          testCase: tc,
          locale,
          settings: state.settings,
        });
        results.push(result);
        storage.recordLedgerEntry({
          workspaceId,
          actionType: 'testing',
          engineModelId: state.settings.defaultEngineModel,
          targetModelId: suite.targetModelId,
          ...tokenUsage,
        });
      }
      const passedCount = results.filter((r) => r.passed).length;
      suite.lastRunResults = results;
      suite.passRate = Math.round((passedCount / Math.max(1, results.length)) * 100);
      suite.updatedAt = new Date().toISOString();
      storage.persistToDisk();

      void dispatchWebhookEvent(
        'test.completed',
        { suiteId: suite.id, title: suite.title, passRate: suite.passRate },
        `test_${suite.id}_${Date.now()}`
      );
      res.json({ suite });
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  // 3. Multi-Model Comparison
  app.post('/api/v2/comparison/run', aiRateLimit, async (req, res) => {
    const parsed = z
      .object({
        rawRequest: z.string().min(2).max(8000),
        modelIds: z.array(safeIdSchema).min(2).max(4),
        activityType: z.string().default('software_dev'),
        outputLanguage: z.enum(['fa', 'en', 'bilingual']).default('fa'),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select 2 to 4 target models and a valid request.' });
      return;
    }

    const state = storage.getState();
    const workspaceId = getWorkspaceId(req);

    if (!isGeminiConfigured() || parsed.data.useTemplateFallback) {
      const items = parsed.data.modelIds.map((id) => {
        const profile = findModelProfile(id, state.customModels);
        const gen = generatePromptTemplateFallback({
          rawRequest: parsed.data.rawRequest,
          targetModel: profile,
          activityType: parsed.data.activityType as TaskActivityType,
          qualityTier: 'professional',
          outputLanguage: parsed.data.outputLanguage as OutputLanguage,
        });
        return {
          modelId: profile.id,
          modelName: profile.name,
          vendor: profile.vendor,
          promptText: gen.variants[0].fullPrompt,
          structureNotes: profile.recommendedFormat,
          constraintsHighlight: profile.promptingDirectives,
          outputFormatSpec: profile.recommendedFormat,
          qualityReport: gen.variants[0].qualityReport,
        };
      });
      const best = [...items].sort(
        (a, b) => b.qualityReport.overallScore - a.qualityReport.overallScore
      )[0];
      res.json({
        result: {
          mode: 'template-limited',
          rawRequest: parsed.data.rawRequest,
          activityType: parsed.data.activityType,
          items,
          keyDifferences: items.map((i) => `${i.modelName}: ${i.structureNotes}`),
          recommendedModelId: best?.modelId || items[0].modelId,
          recommendationReason: 'Highest structural alignment score in Template Mode.',
          generatedAt: new Date().toISOString(),
        },
      });
      return;
    }

    try {
      const { result, tokenUsage } = await runMultiModelComparisonWithAI({
        rawRequest: parsed.data.rawRequest,
        modelIds: parsed.data.modelIds,
        customModels: state.customModels,
        activityType: parsed.data.activityType as TaskActivityType,
        outputLanguage: parsed.data.outputLanguage as OutputLanguage,
        settings: state.settings,
      });
      storage.recordLedgerEntry({
        workspaceId,
        actionType: 'comparison',
        engineModelId: state.settings.defaultEngineModel,
        ...tokenUsage,
      });
      res.json({ result });
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  // 4. Prompt Workflow Studio
  app.get('/api/v2/workflows', (req, res) => {
    const wsId = getWorkspaceId(req);
    const list = storage.getState().workflows.filter((w) => w.workspaceId === wsId || !w.workspaceId);
    res.json({ workflows: list });
  });

  app.post('/api/v2/workflows', (req, res) => {
    const parsed = z
      .object({
        id: safeIdSchema.optional(),
        name: z.string().min(2).max(160),
        description: z.string().max(400).default(''),
        maxSteps: z.number().int().min(1).max(25).default(12),
        timeoutMs: z.number().int().min(5000).max(120000).default(60000),
        nodes: z.array(z.any()).min(1).max(25),
        edges: z.array(z.any()).max(50),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid workflow definition' });
      return;
    }
    const graphCheck = validateWorkflowGraph(parsed.data.nodes, parsed.data.edges);
    if (!graphCheck.valid) {
      res.status(400).json({ error: graphCheck.error });
      return;
    }
    const wsId = getWorkspaceId(req);
    if (!requireWorkspaceAccess(req, res, wsId, 'editor')) return;

    const state = storage.getState();
    const now = new Date().toISOString();
    const idx = parsed.data.id ? state.workflows.findIndex((w) => w.id === parsed.data.id) : -1;
    const wf: WorkflowDefinition =
      idx >= 0
        ? {
            ...state.workflows[idx],
            ...parsed.data,
            name: sanitizePlainLabel(parsed.data.name, 160),
            updatedAt: now,
          }
        : {
            id: `wf_${Date.now()}`,
            workspaceId: wsId,
            name: sanitizePlainLabel(parsed.data.name, 160),
            description: sanitizePlainLabel(parsed.data.description, 400),
            maxSteps: parsed.data.maxSteps,
            timeoutMs: parsed.data.timeoutMs,
            nodes: parsed.data.nodes,
            edges: parsed.data.edges,
            createdAt: now,
            updatedAt: now,
          };
    if (idx >= 0) state.workflows[idx] = wf;
    else state.workflows.unshift(wf);
    storage.persistToDisk();
    res.status(201).json({ workflow: wf });
  });

  app.post('/api/v2/workflows/:id/duplicate', (req, res) => {
    const state = storage.getState();
    const orig = state.workflows.find((w) => w.id === req.params.id);
    if (!orig) {
      res.status(404).json({ error: 'Workflow not found' });
      return;
    }
    const now = new Date().toISOString();
    const copy: WorkflowDefinition = {
      ...orig,
      id: `wf_${Date.now()}`,
      name: `${orig.name} (Copy)`,
      lastRun: undefined,
      createdAt: now,
      updatedAt: now,
    };
    state.workflows.unshift(copy);
    storage.persistToDisk();
    res.status(201).json({ workflow: copy });
  });

  app.post('/api/v2/workflows/:id/run', aiRateLimit, async (req, res) => {
    const state = storage.getState();
    if (!state.featureFlags.enableWorkflowStudio) {
      res.status(503).json({ error: 'Workflow Studio is currently disabled.' });
      return;
    }
    const wf = state.workflows.find((w) => w.id === req.params.id);
    if (!wf) {
      res.status(404).json({ error: 'Workflow not found' });
      return;
    }
    if (!requireWorkspaceAccess(req, res, wf.workspaceId, 'editor')) return;

    const { initialInput, retryFromNodeId, approveReviewNodeId } = req.body || {};
    try {
      const run = await executeWorkflowRun({
        workflow: wf,
        initialInput: String(initialInput || ''),
        startFromNodeId: typeof retryFromNodeId === 'string' ? retryFromNodeId : undefined,
        existingRun: retryFromNodeId || approveReviewNodeId ? wf.lastRun : undefined,
        approveReviewNodeId:
          typeof approveReviewNodeId === 'string' ? approveReviewNodeId : undefined,
      });
      wf.lastRun = run;
      wf.updatedAt = new Date().toISOString();
      storage.persistToDisk();
      res.json({ workflow: wf, run });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Workflow failed' });
    }
  });

  // 5. Prompt Debugger & Security Analyzer
  app.post('/api/v2/debugger/analyze', aiRateLimit, async (req, res) => {
    const parsed = z
      .object({
        promptText: z.string().min(2).max(20000),
        locale: z.enum(['fa', 'en']).default('fa'),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid prompt text' });
      return;
    }
    const securityReport = runPromptSecurityAudit(parsed.data.promptText, parsed.data.locale);
    const state = storage.getState();

    if (!isGeminiConfigured() || parsed.data.useTemplateFallback) {
      const debugReport = runDeterministicDebugger(parsed.data.promptText, parsed.data.locale);
      res.json({ debugReport, securityReport });
      return;
    }
    try {
      const { report, tokenUsage } = await runPromptDebuggerWithAI({
        promptText: parsed.data.promptText,
        locale: parsed.data.locale,
        settings: state.settings,
      });
      storage.recordLedgerEntry({
        workspaceId: getWorkspaceId(req),
        actionType: 'debugger',
        engineModelId: state.settings.defaultEngineModel,
        ...tokenUsage,
      });
      res.json({ debugReport: report, securityReport });
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  // 6. Knowledge & Context Library
  app.get('/api/v2/context', (req, res) => {
    const wsId = getWorkspaceId(req);
    if (!requireWorkspaceAccess(req, res, wsId, 'viewer')) return;
    const items = storage.getState().contexts.filter((c) => c.workspaceId === wsId);
    const conflicts = detectContextConflicts(items);
    res.json({ items, conflicts });
  });

  app.post('/api/v2/context', (req, res) => {
    const wsId = getWorkspaceId(req);
    if (!requireWorkspaceAccess(req, res, wsId, 'editor')) return;
    const parsed = z
      .object({
        id: safeIdSchema.optional(),
        title: z.string().min(2).max(160),
        kind: z.enum([
          'project_overview',
          'tech_stack',
          'project_rules',
          'glossary',
          'constraints',
          'uploaded_doc',
        ]),
        content: z.string().min(2).max(30000),
        tags: z.array(z.string().max(40)).max(15).default([]),
        isActive: z.boolean().default(true),
        isOutdated: z.boolean().default(false),
        fileName: z.string().max(120).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid context entry' });
      return;
    }

    let finalContent = parsed.data.content;
    if (parsed.data.kind === 'uploaded_doc' && parsed.data.fileName) {
      const fileCheck = validateUploadedContextFile({
        fileName: parsed.data.fileName,
        content: parsed.data.content,
      });
      if (!fileCheck.valid) {
        res.status(400).json({ error: fileCheck.error });
        return;
      }
      finalContent = fileCheck.cleanedContent;
    }

    const state = storage.getState();
    const now = new Date().toISOString();
    const idx = parsed.data.id ? state.contexts.findIndex((c) => c.id === parsed.data.id) : -1;
    const item: WorkspaceContextItem =
      idx >= 0
        ? {
            ...state.contexts[idx],
            title: sanitizePlainLabel(parsed.data.title, 160),
            kind: parsed.data.kind,
            content: finalContent,
            tags: parsed.data.tags,
            isActive: parsed.data.isActive,
            isOutdated: parsed.data.isOutdated,
            version: state.contexts[idx].version + 1,
            updatedAt: now,
          }
        : {
            id: `ctx_${Date.now()}`,
            workspaceId: wsId,
            title: sanitizePlainLabel(parsed.data.title, 160),
            kind: parsed.data.kind,
            content: finalContent,
            tags: parsed.data.tags,
            isActive: parsed.data.isActive,
            isOutdated: parsed.data.isOutdated,
            version: 1,
            sourceFileName: parsed.data.fileName,
            createdAt: now,
            updatedAt: now,
          };

    if (idx >= 0) state.contexts[idx] = item;
    else state.contexts.unshift(item);
    storage.persistToDisk();

    const wsItems = state.contexts.filter((c) => c.workspaceId === wsId);
    res.status(201).json({ item, conflicts: detectContextConflicts(wsItems) });
  });

  app.delete('/api/v2/context/:id', (req, res) => {
    const wsId = getWorkspaceId(req);
    if (!requireWorkspaceAccess(req, res, wsId, 'editor')) return;
    const state = storage.getState();
    state.contexts = state.contexts.filter((c) => !(c.id === req.params.id && c.workspaceId === wsId));
    storage.persistToDisk();
    res.json({ deleted: true });
  });

  // 7. Collections, Folders, Sharing & Team Collaboration
  app.get('/api/v2/library/collections', (req, res) => {
    const wsId = getWorkspaceId(req);
    const state = storage.getState();
    res.json({
      folders: state.folders.filter((f) => f.workspaceId === wsId),
      collections: state.collections.filter((c) => c.workspaceId === wsId),
    });
  });

  app.post('/api/v2/library/collections', (req, res) => {
    const wsId = getWorkspaceId(req);
    if (!requireWorkspaceAccess(req, res, wsId, 'editor')) return;
    const parsed = z
      .object({
        name: z.string().min(2).max(120),
        description: z.string().max(300).default(''),
        promptIds: z.array(safeIdSchema).default([]),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid collection payload' });
      return;
    }
    const col = {
      id: `col_${Date.now()}`,
      workspaceId: wsId,
      name: sanitizePlainLabel(parsed.data.name, 120),
      description: sanitizePlainLabel(parsed.data.description, 300),
      promptIds: parsed.data.promptIds,
      createdAt: new Date().toISOString(),
    };
    storage.getState().collections.unshift(col);
    storage.persistToDisk();
    res.status(201).json({ collection: col });
  });

  app.post('/api/v2/library/folders', (req, res) => {
    const wsId = getWorkspaceId(req);
    if (!requireWorkspaceAccess(req, res, wsId, 'editor')) return;
    const parsed = z.object({ name: z.string().min(1).max(80) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid folder name' });
      return;
    }
    const folder = {
      id: `fld_${Date.now()}`,
      workspaceId: wsId,
      name: sanitizePlainLabel(parsed.data.name, 80),
    };
    storage.getState().folders.push(folder);
    storage.persistToDisk();
    res.status(201).json({ folder });
  });

  app.patch('/api/v2/library/:id/share', (req, res) => {
    const state = storage.getState();
    if (!state.featureFlags.enablePublicSharing || !state.organizationPolicy.allowPublicSharing) {
      res.status(403).json({ error: 'Public sharing is disabled by enterprise governance policy.' });
      return;
    }
    const parsed = z
      .object({ visibility: z.enum(['private', 'anyone_with_link', 'public']) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid share visibility' });
      return;
    }
    const updated = storage.updatePrompt(req.params.id, (prev) => ({
      ...prev,
      shareVisibility: parsed.data.visibility,
      shareSlug:
        parsed.data.visibility === 'private'
          ? prev.shareSlug
          : prev.shareSlug || storage.generateShareSlug(prev.title),
      updatedAt: new Date().toISOString(),
    }));
    if (!updated) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }
    res.json({ prompt: updated });
  });

  // Public Sharing Read-Only Endpoint (strips ownerId/private notes/secrets)
  app.get('/api/v2/share/:slug', (req, res) => {
    const state = storage.getState();
    const prompt = state.prompts.find(
      (p) =>
        p.shareSlug === req.params.slug &&
        !p.isDeleted &&
        (p.shareVisibility === 'public' || p.shareVisibility === 'anyone_with_link')
    );
    if (!prompt) {
      res.status(404).json({ error: 'Shared prompt not found or access is private.' });
      return;
    }
    res.json({
      sharedPrompt: {
        id: prompt.id,
        title: prompt.title,
        content: prompt.content,
        targetModelId: prompt.targetModelId,
        category: prompt.category,
        tags: prompt.tags,
        updatedAt: prompt.updatedAt,
      },
    });
  });

  // Team Workspaces & Comments
  app.get('/api/v2/workspaces', (req, res) => {
    const actorId = getActorId(req);
    const isAdmin = storage.getUserRole(actorId) === 'admin';
    const state = storage.getState();
    const accessible = isAdmin
      ? state.workspaces
      : state.workspaces.filter((w) => w.members.some((m) => m.userId === actorId));
    res.json({ workspaces: accessible, comments: state.comments });
  });

  app.post('/api/v2/workspaces', (req, res) => {
    const actorId = getActorId(req);
    const user = storage.getState().users.find((u) => u.id === actorId) || storage.getState().users[0];
    const parsed = z
      .object({ name: z.string().min(2).max(100), description: z.string().max(300).default('') })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid workspace payload' });
      return;
    }
    const ws = {
      id: `ws_${Date.now()}`,
      name: sanitizePlainLabel(parsed.data.name, 100),
      description: sanitizePlainLabel(parsed.data.description, 300),
      members: [
        {
          userId: user.id,
          name: user.name,
          email: user.email,
          role: 'owner' as const,
          joinedAt: new Date().toISOString(),
        },
      ],
      activities: [
        {
          id: `act_${Date.now()}`,
          workspaceId: '',
          actorName: user.name,
          action: 'Created Workspace',
          targetTitle: parsed.data.name,
          timestamp: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };
    ws.activities[0].workspaceId = ws.id;
    storage.getState().workspaces.push(ws);
    storage.persistToDisk();
    res.status(201).json({ workspace: ws });
  });

  app.post('/api/v2/workspaces/:id/members', (req, res) => {
    if (!requireWorkspaceAccess(req, res, req.params.id, 'admin')) return;
    const parsed = z
      .object({
        name: z.string().min(2).max(100),
        email: z.string().email(),
        role: z.enum(['admin', 'editor', 'viewer']),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid member invitation' });
      return;
    }
    const ws = storage.getState().workspaces.find((w) => w.id === req.params.id);
    if (!ws) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }
    ws.members.push({
      userId: `usr_${Date.now()}`,
      name: sanitizePlainLabel(parsed.data.name, 100),
      email: parsed.data.email,
      role: parsed.data.role,
      joinedAt: new Date().toISOString(),
    });
    ws.activities.unshift({
      id: `act_${Date.now()}`,
      workspaceId: ws.id,
      actorName: getActorId(req),
      action: 'Invited Member',
      targetTitle: `${parsed.data.email} (${parsed.data.role})`,
      timestamp: new Date().toISOString(),
    });
    storage.persistToDisk();
    res.status(201).json({ workspace: ws });
  });

  app.post('/api/v2/prompts/:id/comments', (req, res) => {
    const parsed = z
      .object({
        body: z.string().min(1).max(1500),
        suggestedEdit: z.string().max(4000).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Comment text required' });
      return;
    }
    const actorId = getActorId(req);
    const user = storage.getState().users.find((u) => u.id === actorId);
    const comment = {
      id: `cmt_${Date.now()}`,
      promptId: req.params.id,
      authorId: actorId,
      authorName: user?.name || actorId,
      body: parsed.data.body,
      suggestedEdit: parsed.data.suggestedEdit,
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    storage.getState().comments.unshift(comment);
    storage.persistToDisk();
    res.status(201).json({ comment });
  });

  app.patch('/api/v2/comments/:id', (req, res) => {
    const parsed = z
      .object({ status: z.enum(['open', 'resolved', 'approved']) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    const state = storage.getState();
    const cmt = state.comments.find((c) => c.id === req.params.id);
    if (!cmt) {
      res.status(404).json({ error: 'Comment not found' });
      return;
    }
    cmt.status = parsed.data.status;
    storage.persistToDisk();
    res.json({ comment: cmt });
  });

  // 8. Prompt Analytics & Cost Intelligence
  app.get('/api/v2/analytics', (_req, res) => {
    const state = storage.getState();
    const activePrompts = state.prompts.filter((p) => !p.isDeleted);
    const categoryCounts: Record<string, number> = {};
    const modelCounts: Record<string, number> = {};
    for (const p of activePrompts) {
      categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
      modelCounts[p.targetModelId] = (modelCounts[p.targetModelId] || 0) + 1;
    }

    const totalTestsRun = state.testSuites.reduce((s, ts) => s + ts.lastRunResults.length, 0);
    const totalTestsPassed = state.testSuites.reduce(
      (s, ts) => s + ts.lastRunResults.filter((r) => r.passed).length,
      0
    );
    const wfRuns = state.workflows.filter((w) => w.lastRun).map((w) => w.lastRun!);
    const wfCompleted = wfRuns.filter((r) => r.status === 'completed').length;

    const totalInputTokens = state.usageLedger.reduce((s, e) => s + e.inputTokens, 0);
    const totalOutputTokens = state.usageLedger.reduce((s, e) => s + e.outputTokens, 0);
    const knownCostEntries = state.usageLedger.filter((e) => e.estimatedCostUsd !== null);
    const totalCostUsd =
      knownCostEntries.length > 0
        ? Number(
            knownCostEntries.reduce((s, e) => s + (e.estimatedCostUsd || 0), 0).toFixed(5)
          )
        : null;

    res.json({
      summary: {
        totalPrompts: activePrompts.length,
        totalGenerations: state.usage.totalGenerations,
        totalOptimizations: state.usage.totalOptimizations,
        totalTestsRun,
        totalTestsPassed,
        testPassRate: totalTestsRun > 0 ? Math.round((totalTestsPassed / totalTestsRun) * 100) : 0,
        workflowsCount: state.workflows.length,
        workflowSuccessRate: wfRuns.length > 0 ? Math.round((wfCompleted / wfRuns.length) * 100) : 0,
        modelsUsedCount: Object.keys(modelCounts).length,
        averageQualityScore: state.usage.averageQualityScore,
        totalInputTokens,
        totalOutputTokens,
        totalCostUsd,
      },
      categoryCounts,
      modelCounts,
      pricing: state.pricing,
      ledger: state.usageLedger.slice(0, 50),
      versionPerformance: activePrompts.slice(0, 8).map((p) => ({
        id: p.id,
        title: p.title,
        versions: p.versions
          .slice()
          .reverse()
          .map((v) => ({ version: `v${v.versionNumber}`, score: v.qualityScore })),
      })),
    });
  });

  app.put('/api/v2/pricing', (req, res) => {
    if (!requireGlobalAdmin(req, res)) return;
    const parsed = z
      .object({
        modelId: z.string().min(1),
        inputPer1MTokensUsd: z.number().min(0).nullable(),
        outputPer1MTokensUsd: z.number().min(0).nullable(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid pricing configuration' });
      return;
    }
    const state = storage.getState();
    const target = state.pricing.find((p) => p.modelId === parsed.data.modelId);
    if (target) {
      target.inputPer1MTokensUsd = parsed.data.inputPer1MTokensUsd;
      target.outputPer1MTokensUsd = parsed.data.outputPer1MTokensUsd;
      target.updatedAt = new Date().toISOString();
    } else {
      state.pricing.push({
        modelId: parsed.data.modelId,
        displayName: parsed.data.modelId,
        inputPer1MTokensUsd: parsed.data.inputPer1MTokensUsd,
        outputPer1MTokensUsd: parsed.data.outputPer1MTokensUsd,
        updatedAt: new Date().toISOString(),
      });
    }
    storage.persistToDisk();
    res.json({ pricing: state.pricing });
  });

  // 9. Expert Tools A-J
  app.post('/api/v2/expert-tools/run', aiRateLimit, async (req, res) => {
    const parsed = z
      .object({
        toolId: z.enum([
          'compressor',
          'expander',
          'translator',
          'rewriter',
          'structurer',
          'merger',
          'splitter',
          'explainer',
          'from_example',
          'format_converter',
        ]),
        inputText: z.string().min(2).max(20000),
        secondaryInput: z.string().max(15000).optional(),
        targetFormat: z.enum(['markdown', 'json', 'xml']).optional(),
        targetLanguage: z.enum(['fa', 'en']).optional(),
        toneOrStyle: z.string().max(120).optional(),
        locale: z.enum(['fa', 'en']).default('fa'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid expert tool input' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Connected AI engine required for Expert Tools.',
        errorCode: 'MISSING_API_KEY',
      });
      return;
    }
    const state = storage.getState();
    try {
      const result = await runExpertToolWithAI({
        toolId: parsed.data.toolId as ExpertToolId,
        inputText: parsed.data.inputText,
        secondaryInput: parsed.data.secondaryInput,
        targetFormat: parsed.data.targetFormat,
        targetLanguage: parsed.data.targetLanguage,
        toneOrStyle: parsed.data.toneOrStyle,
        locale: parsed.data.locale,
        settings: state.settings,
      });
      storage.recordLedgerEntry({
        workspaceId: getWorkspaceId(req),
        actionType: 'expert_tool',
        engineModelId: result.engineModelUsed,
        ...result.tokenUsage,
      });
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  // 10. Personal AI Profile & Automations
  app.get('/api/v2/personal-profile', (req, res) => {
    const actorId = getActorId(req);
    const state = storage.getState();
    const profile = state.personalProfiles.find((p) => p.userId === actorId) || {
      userId: actorId,
      enabled: false,
      specialty: '',
      defaultLanguage: 'fa' as OutputLanguage,
      favoriteModelIds: [],
      writingStyle: '',
      detailLevel: 'professional' as PromptQualityTier,
      defaultOutputFormat: 'markdown' as const,
      personalInstructions: '',
      personalConstraints: '',
      updatedAt: new Date().toISOString(),
    };
    res.json({ profile });
  });

  app.put('/api/v2/personal-profile', (req, res) => {
    const actorId = getActorId(req);
    const parsed = z
      .object({
        enabled: z.boolean(),
        specialty: z.string().max(160),
        defaultLanguage: z.enum(['fa', 'en', 'bilingual']),
        favoriteModelIds: z.array(safeIdSchema).max(10),
        writingStyle: z.string().max(200),
        detailLevel: z.enum(['quick', 'professional', 'expert']),
        defaultOutputFormat: z.enum(['markdown', 'xml', 'json', 'plain']),
        personalInstructions: z.string().max(1000),
        personalConstraints: z.string().max(1000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile settings' });
      return;
    }
    const state = storage.getState();
    const updated = {
      userId: actorId,
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    const idx = state.personalProfiles.findIndex((p) => p.userId === actorId);
    if (idx >= 0) state.personalProfiles[idx] = updated;
    else state.personalProfiles.push(updated);
    storage.persistToDisk();
    res.json({ profile: updated });
  });

  app.get('/api/v2/automations', (req, res) => {
    const wsId = getWorkspaceId(req);
    res.json({
      automations: storage.getState().automations.filter((a) => a.workspaceId === wsId),
    });
  });

  app.post('/api/v2/automations', (req, res) => {
    const wsId = getWorkspaceId(req);
    if (!requireWorkspaceAccess(req, res, wsId, 'editor')) return;
    const parsed = z
      .object({
        name: z.string().min(2).max(140),
        description: z.string().max(300).default(''),
        templatePrompt: z.string().min(5).max(8000),
        targetModelId: safeIdSchema,
        activityType: z.string().default('business_marketing'),
        defaultInputs: z.record(z.string(), z.string()).default({}),
        scheduleIntervalMinutes: z.number().int().min(0).max(10080).default(0),
        isActive: z.boolean().default(true),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid automation payload' });
      return;
    }
    const interval = parsed.data.scheduleIntervalMinutes;
    const rule = {
      id: `auto_${Date.now()}`,
      workspaceId: wsId,
      ...parsed.data,
      activityType: parsed.data.activityType as TaskActivityType,
      nextRunAt:
        interval > 0 ? new Date(Date.now() + interval * 60_000).toISOString() : undefined,
      history: [],
      createdAt: new Date().toISOString(),
    };
    storage.getState().automations.unshift(rule);
    storage.persistToDisk();
    res.status(201).json({ automation: rule });
  });

  app.post('/api/v2/automations/:id/run', aiRateLimit, async (req, res) => {
    const rule = storage.getState().automations.find((a) => a.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: 'Automation rule not found' });
      return;
    }
    const updated = await executeAutomationRule(rule, req.body?.inputs);
    res.json({ automation: updated });
  });

  // 11. Developer API Keys, Webhooks & Admin Feature Flags
  app.get('/api/v2/developer/overview', (req, res) => {
    if (!requireGlobalAdmin(req, res)) return;
    const state = storage.getState();
    res.json({
      apiKeys: state.apiKeys.map((k) => ({
        id: k.id,
        name: k.name,
        keyPrefix: k.keyPrefix,
        scopes: k.scopes,
        isRevoked: k.isRevoked,
        requestsCount: k.requestsCount,
        lastUsedAt: k.lastUsedAt,
        createdAt: k.createdAt,
      })),
      webhooks: state.webhooks.map((w) => ({
        ...w,
        secret: `${w.secret.slice(0, 6)}...`,
      })),
      webhookLogs: state.webhookLogs,
      featureFlags: state.featureFlags,
    });
  });

  app.post('/api/v2/developer/keys', (req, res) => {
    if (!requireGlobalAdmin(req, res)) return;
    const parsed = z
      .object({
        name: z.string().min(2).max(100),
        scopes: z.array(z.string()).min(1).default(['generate', 'optimize', 'analyze']),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid API key payload' });
      return;
    }
    const { rawKey, prefix, hash } = generateDeveloperApiKey();
    const record = {
      id: `key_${Date.now()}`,
      name: sanitizePlainLabel(parsed.data.name, 100),
      keyPrefix: prefix,
      keyHash: hash,
      scopes: parsed.data.scopes,
      isRevoked: false,
      requestsCount: 0,
      createdAt: new Date().toISOString(),
    };
    storage.getState().apiKeys.unshift(record);
    storage.persistToDisk();
    res.status(201).json({
      apiKey: {
        id: record.id,
        name: record.name,
        keyPrefix: record.keyPrefix,
        scopes: record.scopes,
        createdAt: record.createdAt,
      },
      oneTimeRawKey: rawKey,
    });
  });

  app.delete('/api/v2/developer/keys/:id', (req, res) => {
    if (!requireGlobalAdmin(req, res)) return;
    const key = storage.getState().apiKeys.find((k) => k.id === req.params.id);
    if (!key) {
      res.status(404).json({ error: 'Key not found' });
      return;
    }
    key.isRevoked = true;
    storage.persistToDisk();
    res.json({ revoked: true });
  });

  app.post('/api/v2/developer/webhooks', (req, res) => {
    if (!requireGlobalAdmin(req, res)) return;
    const parsed = z
      .object({
        name: z.string().min(2).max(100),
        url: z.string().url(),
        events: z
          .array(
            z.enum([
              'prompt.generated',
              'prompt.optimized',
              'test.completed',
              'workflow.completed',
              'workflow.failed',
            ])
          )
          .min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid webhook payload' });
      return;
    }
    const ssrf = validateWebhookUrl(parsed.data.url);
    if (!ssrf.valid) {
      res.status(400).json({ error: ssrf.reason, errorCode: 'SSRF_BLOCKED' });
      return;
    }
    const secret = `whsec_${generateDeveloperApiKey().hash.slice(0, 24)}`;
    const hook: WebhookConfig = {
      id: `wh_${Date.now()}`,
      name: sanitizePlainLabel(parsed.data.name, 100),
      url: parsed.data.url,
      events: parsed.data.events as WebhookEventType[],
      secret,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    storage.getState().webhooks.unshift(hook);
    storage.persistToDisk();
    res.status(201).json({ webhook: hook });
  });

  app.delete('/api/v2/developer/webhooks/:id', (req, res) => {
    if (!requireGlobalAdmin(req, res)) return;
    const state = storage.getState();
    state.webhooks = state.webhooks.filter((w) => w.id !== req.params.id);
    storage.persistToDisk();
    res.json({ deleted: true });
  });

  app.put('/api/v2/admin/feature-flags', (req, res) => {
    if (!requireGlobalAdmin(req, res)) return;
    const state = storage.getState();
    state.featureFlags = { ...state.featureFlags, ...(req.body || {}) };
    storage.persistToDisk();
    res.json({ featureFlags: state.featureFlags });
  });

  // 12. Versioned Developer API (/api/v1/*)
  app.post('/api/v1/generate', authenticateDeveloperKey, aiRateLimit, async (req, res) => {
    const { rawRequest, targetModelId = 'openai-chatgpt', activityType = 'software_dev', qualityTier = 'professional', outputLanguage = 'en' } = req.body || {};
    if (!rawRequest || typeof rawRequest !== 'string') {
      res.status(400).json({ error: 'rawRequest string is required.' });
      return;
    }
    const state = storage.getState();
    const model = findModelProfile(targetModelId, state.customModels);
    if (!isGeminiConfigured()) {
      res.json(
        generatePromptTemplateFallback({
          rawRequest,
          targetModel: model,
          activityType: activityType as TaskActivityType,
          qualityTier: qualityTier as PromptQualityTier,
          outputLanguage: outputLanguage as OutputLanguage,
        })
      );
      return;
    }
    try {
      const result = await generatePromptWithAI({
        rawRequest,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        qualityTier: qualityTier as PromptQualityTier,
        outputLanguage: outputLanguage as OutputLanguage,
        settings: state.settings,
      });
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  app.post('/api/v1/optimize', authenticateDeveloperKey, aiRateLimit, async (req, res) => {
    const { originalPrompt, goal = 'precision', targetModelId = 'anthropic-claude', activityType = 'software_dev', locale = 'en' } = req.body || {};
    if (!originalPrompt || typeof originalPrompt !== 'string') {
      res.status(400).json({ error: 'originalPrompt string is required.' });
      return;
    }
    const state = storage.getState();
    const model = findModelProfile(targetModelId, state.customModels);
    if (!isGeminiConfigured()) {
      res.json(
        optimizePromptTemplateFallback({
          originalPrompt,
          goal: goal as OptimizationGoal,
          targetModel: model,
          activityType: activityType as TaskActivityType,
          locale,
        })
      );
      return;
    }
    try {
      const result = await optimizePromptWithAI({
        originalPrompt,
        goal: goal as OptimizationGoal,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        locale,
        settings: state.settings,
      });
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  app.post('/api/v1/analyze', authenticateDeveloperKey, aiRateLimit, async (req, res) => {
    const { rawRequest, targetModelId = 'anthropic-claude', activityType = 'software_dev', locale = 'en' } = req.body || {};
    if (!rawRequest || typeof rawRequest !== 'string') {
      res.status(400).json({ error: 'rawRequest is required.' });
      return;
    }
    const state = storage.getState();
    const model = findModelProfile(targetModelId, state.customModels);
    if (!isGeminiConfigured()) {
      res.json({
        analysis: analyzeRequestDeterministic({
          rawRequest,
          targetModel: model,
          activityType: activityType as TaskActivityType,
          outputLanguage: locale,
        }),
      });
      return;
    }
    try {
      const { report } = await runDeepIntelligenceWithAI({
        rawRequest,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        locale,
        settings: state.settings,
      });
      res.json({ report });
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  app.post('/api/v1/evaluate', authenticateDeveloperKey, (req, res) => {
    const { promptText, targetModelId = 'anthropic-claude', activityType = 'software_dev', locale = 'en' } = req.body || {};
    if (!promptText || typeof promptText !== 'string') {
      res.status(400).json({ error: 'promptText is required.' });
      return;
    }
    const model = findModelProfile(targetModelId, storage.getState().customModels);
    const qualityReport = analyzePromptQuality(
      promptText,
      model,
      activityType as TaskActivityType,
      locale
    );
    const securityReport = runPromptSecurityAudit(promptText, locale);
    res.json({ qualityReport, securityReport, sections: parsePromptSections(promptText) });
  });

  app.post('/api/v1/convert', authenticateDeveloperKey, aiRateLimit, async (req, res) => {
    const { promptText, targetModelId = 'openai-chatgpt', locale = 'en' } = req.body || {};
    if (!promptText || typeof promptText !== 'string') {
      res.status(400).json({ error: 'promptText is required.' });
      return;
    }
    const state = storage.getState();
    const model = findModelProfile(targetModelId, state.customModels);
    if (!isGeminiConfigured()) {
      res.status(503).json({ error: 'AI engine unavailable for model conversion.' });
      return;
    }
    try {
      const result = await transformPromptWithAI({
        promptText,
        action: 'rewrite_for_model',
        targetModel: model,
        locale,
        settings: state.settings,
      });
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });
}
