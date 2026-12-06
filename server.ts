import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { findModelProfile } from './src/core/modelsRegistry';
import { analyzePromptQuality, parsePromptSections } from './src/core/promptAnalyzer';
import {
  analyzeRequestDeterministic,
  generatePromptTemplateFallback,
  optimizePromptTemplateFallback,
} from './src/core/promptEngineFallback';
import {
  ActivityFormDetails,
  ModelProfile,
  OptimizationGoal,
  OutputLanguage,
  PromptQualityTier,
  SavedPrompt,
  TaskActivityType,
  TransformAction,
} from './src/core/types';
import {
  analyzeRequestWithAI,
  generatePromptWithAI,
  isGeminiConfigured,
  optimizePromptWithAI,
  runPlaygroundWithAI,
  transformPromptWithAI,
} from './server/aiEngine';
import {
  createRateLimitMiddleware,
  safeIdSchema,
  sanitizePlainLabel,
  sanitizeUpstreamError,
  SlidingWindowRateLimiter,
} from './server/security';
import {
  checkModelAllowedByGovernance,
  checkPlanQuota,
  recordAuditEvent,
} from './server/governance';
import { registerV2Routes } from './server/routesV2';
import { registerV3Routes } from './server/routesV3';
import { storage } from './server/storage';
import { dispatchWebhookEvent, startAutomationScheduler } from './server/workflowAndScheduler';

const PORT = 3000;
const rateLimiter = new SlidingWindowRateLimiter();

const activityTypeSchema = z.enum([
  'software_dev',
  'web_design',
  'cybersecurity',
  'ai_ml',
  'data_analysis',
  'image_generation',
  'video_generation',
  'audio_music',
  'research_analysis',
  'business_marketing',
  'content_creation',
  'education',
]);

const outputLanguageSchema = z.enum(['fa', 'en', 'bilingual']);
const qualityTierSchema = z.enum(['quick', 'professional', 'expert']);

const analyzeSchema = z.object({
  rawRequest: z.string().min(2).max(8000),
  targetModelId: safeIdSchema,
  activityType: activityTypeSchema,
  outputLanguage: outputLanguageSchema.default('fa'),
  details: z.record(z.string(), z.string().max(1000)).optional(),
  useTemplateFallback: z.boolean().optional(),
});

const generateSchema = analyzeSchema.extend({
  qualityTier: qualityTierSchema.default('professional'),
  multiVersion: z.boolean().default(false),
  clarifications: z.record(z.string(), z.string().max(1500)).optional(),
  existingAnalysis: z.any().optional(),
  contextIds: z.array(safeIdSchema).optional(),
  applyPersonalProfile: z.boolean().default(true),
});

const optimizeSchema = z.object({
  originalPrompt: z.string().min(2).max(16000),
  goal: z.enum([
    'precision',
    'detail',
    'compression',
    'professionalize',
    'target_model_adaptation',
    'resolve_contradictions',
    'output_format',
    'multi_stage_workflow',
  ]),
  targetModelId: safeIdSchema,
  activityType: activityTypeSchema.default('software_dev'),
  locale: z.enum(['fa', 'en']).default('fa'),
  useTemplateFallback: z.boolean().optional(),
});

const transformSchema = z.object({
  promptText: z.string().min(2).max(16000),
  action: z.enum([
    'translate_fa',
    'translate_en',
    'tone_formal',
    'tone_concise',
    'increase_detail',
    'shorten',
    'rewrite_for_model',
    'add_constraints',
    'convert_to_template',
    'explain_prompt',
  ]),
  targetModelId: safeIdSchema,
  extraInstruction: z.string().max(1000).optional(),
  locale: z.enum(['fa', 'en']).default('fa'),
});

const variableDefSchema = z.object({
  name: z.string().min(1).max(60),
  label: z.string().min(1).max(120),
  type: z.enum(['text', 'number', 'select', 'boolean', 'multiselect']),
  required: z.boolean().default(false),
  defaultValue: z.string().max(400).optional(),
  options: z.array(z.string().max(120)).optional(),
  regexPattern: z.string().max(200).optional(),
  description: z.string().max(240).optional(),
});

const savePromptSchema = z.object({
  id: safeIdSchema.optional(),
  title: z.string().min(1).max(200),
  rawRequest: z.string().max(8000).default(''),
  content: z.string().min(1).max(30000),
  targetModelId: safeIdSchema,
  activityType: activityTypeSchema,
  category: z.string().min(1).max(80),
  subCategory: z.string().max(80).optional(),
  folderId: safeIdSchema.optional(),
  collectionIds: z.array(safeIdSchema).max(20).optional(),
  variableDefs: z.array(variableDefSchema).max(30).optional(),
  qualityTier: qualityTierSchema.default('professional'),
  outputLanguage: outputLanguageSchema.default('fa'),
  tags: z.array(z.string().max(40)).max(20).default([]),
  changeNote: z.string().max(200).optional(),
});

const customModelSchema = z.object({
  id: safeIdSchema.optional(),
  name: z.string().min(2).max(120),
  vendor: z.string().min(1).max(80),
  category: z.enum([
    'text_reasoning',
    'image_generation',
    'video_generation',
    'audio_music',
    'coding_dev',
  ]),
  primaryUseCases: z.array(z.string().max(160)).min(1).max(10),
  recommendedFormat: z.string().min(2).max(400),
  knownLimitations: z.array(z.string().max(200)).max(10).default([]),
  dedicatedParameters: z.array(z.string().max(100)).max(10).default([]),
  verifiedCapabilities: z.array(z.string().max(100)).max(10).default([]),
  version: z.string().max(60).default('Custom v1'),
  promptingDirectives: z.array(z.string().max(250)).min(1).max(10),
});

function getActorId(req: express.Request): string {
  const header = req.headers['x-actor-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(header)) {
    return header;
  }
  return 'usr_admin';
}

function getWorkspaceId(req: express.Request): string {
  const header = req.headers['x-workspace-id'];
  if (typeof header === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(header)) {
    return header;
  }
  return 'ws_personal';
}

function requireAdmin(req: express.Request, res: express.Response): boolean {
  const actorId = getActorId(req);
  const role = storage.getUserRole(actorId);
  if (role !== 'admin') {
    res.status(403).json({
      error: 'Admin role required for this action.',
      errorCode: 'FORBIDDEN_ADMIN_ONLY',
    });
    return false;
  }
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  const aiRateLimit = createRateLimitMiddleware(
    rateLimiter,
    () => storage.getState().settings.rateLimitPerMinute
  );

  // Health & Provider Status (never leaks secret values)
  app.get('/api/status', (_req, res) => {
    const state = storage.getState();
    res.json({
      geminiConfigured: isGeminiConfigured(),
      activeEngineModel: state.settings.defaultEngineModel,
      supportedEngineModels: [
        'gemini-4-hydrogen',
        'gemini-4-neon',
        'gemini-4-carbon',
        'gemini-3.1-flash-lite',
      ],
      environmentMode: process.env.NODE_ENV || 'development',
      usage: state.usage,
      settings: state.settings,
    });
  });

  // 1. Analyze Request
  app.post('/api/prompts/analyze', aiRateLimit, async (req, res) => {
    const parsed = analyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid analysis input', details: parsed.error.flatten() });
      return;
    }

    const { rawRequest, targetModelId, activityType, outputLanguage, details, useTemplateFallback } =
      parsed.data;
    const model = findModelProfile(targetModelId, storage.getState().customModels);
    const settings = storage.getState().settings;

    if (!isGeminiConfigured() || useTemplateFallback) {
      if (!settings.allowTemplateFallback && !isGeminiConfigured()) {
        res.status(503).json({
          error: 'AI engine is not configured and template fallback is disabled.',
          errorCode: 'MISSING_API_KEY',
        });
        return;
      }
      const analysis = analyzeRequestDeterministic({
        rawRequest,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        details: details as ActivityFormDetails,
        outputLanguage: outputLanguage as OutputLanguage,
      });
      res.json({ mode: 'template-limited', analysis });
      return;
    }

    try {
      const analysis = await analyzeRequestWithAI({
        rawRequest,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        details: details as ActivityFormDetails,
        outputLanguage: outputLanguage as OutputLanguage,
        settings,
      });
      res.json({ mode: 'ai-engine', analysis });
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      storage.addLog({
        level: 'error',
        action: 'ANALYZE_REQUEST',
        message: safe.message,
        actor: getActorId(req),
        modelId: targetModelId,
      });
      res.status(safe.status).json(safe);
    }
  });

  // 2. Generate Engineered Prompt(s)
  app.post('/api/prompts/generate', aiRateLimit, async (req, res) => {
    const parsed = generateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid generation input', details: parsed.error.flatten() });
      return;
    }

    const state = storage.getState();
    if (state.usage.requestsToday >= state.settings.dailyRequestLimit) {
      res.status(429).json({
        error: 'Daily workspace generation limit reached. Adjust quota in Admin Settings.',
        errorCode: 'DAILY_QUOTA_REACHED',
      });
      return;
    }

    const workspaceId = getWorkspaceId(req);
    const actorId = getActorId(req);
    const quotaCheck = checkPlanQuota('requests');
    if (!quotaCheck.allowed) {
      res.status(429).json({
        error: quotaCheck.reason,
        errorCode: 'GOVERNANCE_QUOTA_REACHED',
      });
      return;
    }
    const modelCheck = checkModelAllowedByGovernance(parsed.data.targetModelId);
    if (!modelCheck.allowed) {
      recordAuditEvent({
        actorId,
        actorRole: storage.getUserRole(actorId),
        workspaceId,
        category: 'security',
        action: 'GENERATE_BLOCKED_BY_GOVERNANCE',
        targetId: parsed.data.targetModelId,
        outcome: 'blocked',
        detail: modelCheck.reason || 'Disallowed model requested',
      });
      res.status(403).json({
        error: modelCheck.reason,
        errorCode: 'MODEL_BLOCKED_BY_GOVERNANCE',
      });
      return;
    }

    const {
      rawRequest,
      targetModelId,
      activityType,
      qualityTier,
      outputLanguage,
      details,
      multiVersion,
      clarifications,
      existingAnalysis,
      useTemplateFallback,
      contextIds,
      applyPersonalProfile,
    } = parsed.data;
    const model = findModelProfile(targetModelId, state.customModels);
    const activeContexts = state.contexts.filter(
      (c) =>
        c.workspaceId === workspaceId &&
        c.isActive &&
        (!contextIds || contextIds.includes(c.id))
    );
    const personalProfile = applyPersonalProfile
      ? state.personalProfiles.find((p) => p.userId === actorId && p.enabled)
      : undefined;

    if (!isGeminiConfigured() || useTemplateFallback) {
      if (!state.settings.allowTemplateFallback && !isGeminiConfigured()) {
        res.status(503).json({
          error: 'Gemini API is not configured on the server.',
          errorCode: 'MISSING_API_KEY',
        });
        return;
      }
      const result = generatePromptTemplateFallback({
        rawRequest,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        qualityTier: qualityTier as PromptQualityTier,
        outputLanguage: outputLanguage as OutputLanguage,
        details: details as ActivityFormDetails,
        clarifications,
        multiVersion,
      });
      storage.recordUsage('generation', result.variants[0]?.qualityReport.overallScore);
      storage.addLog({
        level: 'warning',
        action: 'GENERATE_TEMPLATE_MODE',
        message: `Generated prompt in limited template mode for ${model.name}`,
        actor: actorId,
        modelId: model.id,
      });
      res.json(result);
      return;
    }

    try {
      const result = await generatePromptWithAI({
        rawRequest,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        qualityTier: qualityTier as PromptQualityTier,
        outputLanguage: outputLanguage as OutputLanguage,
        details: details as ActivityFormDetails,
        clarifications,
        multiVersion,
        existingAnalysis,
        contexts: activeContexts,
        personalProfile,
        settings: state.settings,
      });
      storage.recordUsage('generation', result.variants[0]?.qualityReport.overallScore);
      if (result.tokenUsage) {
        storage.recordLedgerEntry({
          workspaceId,
          actionType: 'generation',
          engineModelId: result.engineModelUsed,
          targetModelId: model.id,
          ...result.tokenUsage,
        });
      }
      storage.addLog({
        level: 'info',
        action: 'GENERATE_PROMPT',
        message: `Generated ${result.variants.length} variant(s) for ${model.name}`,
        actor: actorId,
        modelId: model.id,
      });
      void dispatchWebhookEvent(
        'prompt.generated',
        { targetModelId: model.id, activityType, qualityTier, variantCount: result.variants.length },
        `gen_${Date.now()}`
      );
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      storage.addLog({
        level: 'error',
        action: 'GENERATE_PROMPT',
        message: safe.message,
        actor: getActorId(req),
        modelId: model.id,
      });
      res.status(safe.status).json(safe);
    }
  });

  // 3. Optimize Existing Prompt
  app.post('/api/prompts/optimize', aiRateLimit, async (req, res) => {
    const parsed = optimizeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid optimization input', details: parsed.error.flatten() });
      return;
    }

    const state = storage.getState();
    const { originalPrompt, goal, targetModelId, activityType, locale, useTemplateFallback } =
      parsed.data;
    const model = findModelProfile(targetModelId, state.customModels);

    if (!isGeminiConfigured() || useTemplateFallback) {
      const result = optimizePromptTemplateFallback({
        originalPrompt,
        goal: goal as OptimizationGoal,
        targetModel: model,
        activityType: activityType as TaskActivityType,
        locale,
      });
      storage.recordUsage('optimization', result.afterQuality.overallScore);
      res.json(result);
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
      storage.recordUsage('optimization', result.afterQuality.overallScore);
      if (result.tokenUsage) {
        storage.recordLedgerEntry({
          workspaceId: getWorkspaceId(req),
          actionType: 'optimization',
          engineModelId: result.engineModelUsed,
          targetModelId: model.id,
          ...result.tokenUsage,
        });
      }
      storage.addLog({
        level: 'info',
        action: 'OPTIMIZE_PROMPT',
        message: `Optimized prompt (${goal}) for ${model.name}`,
        actor: getActorId(req),
        modelId: model.id,
      });
      void dispatchWebhookEvent(
        'prompt.optimized',
        { targetModelId: model.id, goal, scoreAfter: result.afterQuality.overallScore },
        `opt_${Date.now()}`
      );
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      storage.addLog({
        level: 'error',
        action: 'OPTIMIZE_PROMPT',
        message: safe.message,
        actor: getActorId(req),
        modelId: model.id,
      });
      res.status(safe.status).json(safe);
    }
  });

  // 4. Transform Prompt (Translate, Tone, Shorten, Rewrite Model, Constraints, Variables, Explain)
  app.post('/api/prompts/transform', aiRateLimit, async (req, res) => {
    const parsed = transformSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transformation input' });
      return;
    }

    const state = storage.getState();
    const { promptText, action, targetModelId, extraInstruction, locale } = parsed.data;
    const model = findModelProfile(targetModelId, state.customModels);

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'AI engine is not configured for intelligent transformations.',
        errorCode: 'MISSING_API_KEY',
      });
      return;
    }

    try {
      const result = await transformPromptWithAI({
        promptText,
        action: action as TransformAction,
        targetModel: model,
        extraInstruction,
        locale,
        settings: state.settings,
      });
      storage.recordUsage('transformation');
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      storage.addLog({
        level: 'error',
        action: 'TRANSFORM_PROMPT',
        message: safe.message,
        actor: getActorId(req),
        modelId: model.id,
      });
      res.status(safe.status).json(safe);
    }
  });

  // 5. Playground Execution (explicitly executes on server Gemini engine, distinct from target model)
  app.post('/api/playground/run', aiRateLimit, async (req, res) => {
    const parsed = z.object({ promptText: z.string().min(1).max(20000) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Prompt text is required.' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Gemini API is not configured on the server.',
        errorCode: 'MISSING_API_KEY',
      });
      return;
    }
    try {
      const result = await runPlaygroundWithAI({
        promptText: parsed.data.promptText,
        settings: storage.getState().settings,
      });
      storage.recordUsage('playground');
      res.json(result);
    } catch (err) {
      const safe = sanitizeUpstreamError(err);
      res.status(safe.status).json(safe);
    }
  });

  // 6. Batch Prompt Generation
  app.post('/api/prompts/batch', aiRateLimit, async (req, res) => {
    const parsed = z
      .object({
        items: z
          .array(
            z.object({
              rawRequest: z.string().min(2).max(2000),
              targetModelId: safeIdSchema,
              activityType: activityTypeSchema,
            })
          )
          .min(1)
          .max(5),
        outputLanguage: outputLanguageSchema.default('fa'),
        qualityTier: qualityTierSchema.default('professional'),
        useTemplateFallback: z.boolean().optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'Provide 1 to 5 valid batch requests.' });
      return;
    }

    const state = storage.getState();
    const results = [];
    for (const item of parsed.data.items) {
      const model = findModelProfile(item.targetModelId, state.customModels);
      if (!isGeminiConfigured() || parsed.data.useTemplateFallback) {
        results.push(
          generatePromptTemplateFallback({
            rawRequest: item.rawRequest,
            targetModel: model,
            activityType: item.activityType as TaskActivityType,
            qualityTier: parsed.data.qualityTier as PromptQualityTier,
            outputLanguage: parsed.data.outputLanguage as OutputLanguage,
          })
        );
      } else {
        try {
          results.push(
            await generatePromptWithAI({
              rawRequest: item.rawRequest,
              targetModel: model,
              activityType: item.activityType as TaskActivityType,
              qualityTier: parsed.data.qualityTier as PromptQualityTier,
              outputLanguage: parsed.data.outputLanguage as OutputLanguage,
              settings: state.settings,
            })
          );
        } catch (err) {
          const safe = sanitizeUpstreamError(err);
          res.status(safe.status).json(safe);
          return;
        }
      }
    }
    res.json({ results });
  });

  // 7. Library CRUD & Versioning
  app.get('/api/library', (req, res) => {
    const state = storage.getState();
    const wsId = getWorkspaceId(req);
    const workspacePrompts = state.prompts.filter(
      (p) => !p.workspaceId || p.workspaceId === wsId
    );
    res.json({
      prompts: workspacePrompts,
      categories: state.categories,
      templates: state.templates,
      folders: state.folders.filter((f) => f.workspaceId === wsId),
      collections: state.collections.filter((c) => c.workspaceId === wsId),
    });
  });

  app.post('/api/library', (req, res) => {
    const parsed = savePromptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid prompt payload', details: parsed.error.flatten() });
      return;
    }
    const actorId = getActorId(req);
    const wsId = getWorkspaceId(req);
    const data = parsed.data;
    const model = findModelProfile(data.targetModelId, storage.getState().customModels);
    const qualityReport = analyzePromptQuality(
      data.content,
      model,
      data.activityType as TaskActivityType,
      data.outputLanguage === 'en' ? 'en' : 'fa'
    );
    const sections = parsePromptSections(data.content);
    const now = new Date().toISOString();

    if (data.id) {
      const updated = storage.updatePrompt(data.id, (prev) => {
        const nextVersionNum = (prev.versions[0]?.versionNumber || prev.versions.length) + 1;
        return {
          ...prev,
          title: sanitizePlainLabel(data.title, 200),
          content: data.content,
          sections,
          targetModelId: data.targetModelId,
          activityType: data.activityType as TaskActivityType,
          category: sanitizePlainLabel(data.category, 80),
          subCategory: data.subCategory ? sanitizePlainLabel(data.subCategory, 80) : prev.subCategory,
          folderId: data.folderId ?? prev.folderId,
          collectionIds: data.collectionIds ?? prev.collectionIds,
          variableDefs: data.variableDefs ?? prev.variableDefs,
          qualityTier: data.qualityTier as PromptQualityTier,
          outputLanguage: data.outputLanguage as OutputLanguage,
          tags: data.tags.map((t) => sanitizePlainLabel(t, 40)).filter(Boolean),
          qualityReport,
          updatedAt: now,
          versions: [
            {
              versionId: `ver_${Date.now()}`,
              versionNumber: nextVersionNum,
              content: data.content,
              sections,
              targetModelId: data.targetModelId,
              qualityScore: qualityReport.overallScore,
              changeNote: sanitizePlainLabel(data.changeNote || `Updated v${nextVersionNum}`, 180),
              createdAt: now,
              createdBy: actorId,
            },
            ...prev.versions,
          ].slice(0, 30),
        };
      });
      if (!updated) {
        res.status(404).json({ error: 'Prompt not found' });
        return;
      }
      res.json({ prompt: updated });
      return;
    }

    const newPrompt: SavedPrompt = {
      id: `prm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: sanitizePlainLabel(data.title, 200),
      rawRequest: data.rawRequest,
      content: data.content,
      sections,
      targetModelId: data.targetModelId,
      activityType: data.activityType as TaskActivityType,
      category: sanitizePlainLabel(data.category, 80),
      subCategory: data.subCategory ? sanitizePlainLabel(data.subCategory, 80) : undefined,
      folderId: data.folderId,
      collectionIds: data.collectionIds || [],
      variableDefs: data.variableDefs || [],
      workspaceId: wsId,
      qualityTier: data.qualityTier as PromptQualityTier,
      outputLanguage: data.outputLanguage as OutputLanguage,
      tags: data.tags.map((t) => sanitizePlainLabel(t, 40)).filter(Boolean),
      shareVisibility: 'private',
      isFavorite: false,
      isArchived: false,
      isDeleted: false,
      qualityReport,
      versions: [
        {
          versionId: `ver_${Date.now()}`,
          versionNumber: 1,
          content: data.content,
          sections,
          targetModelId: data.targetModelId,
          qualityScore: qualityReport.overallScore,
          changeNote: sanitizePlainLabel(data.changeNote || 'Initial saved version', 180),
          createdAt: now,
          createdBy: actorId,
        },
      ],
      ownerId: actorId,
      createdAt: now,
      updatedAt: now,
    };

    storage.savePrompt(newPrompt);
    res.status(201).json({ prompt: newPrompt });
  });

  app.patch('/api/library/:id', (req, res) => {
    const idCheck = safeIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const body = z
      .object({
        isFavorite: z.boolean().optional(),
        isDeleted: z.boolean().optional(),
        isArchived: z.boolean().optional(),
        folderId: z.string().nullable().optional(),
        collectionIds: z.array(safeIdSchema).optional(),
        approvedVersionId: z.string().optional(),
        restoreVersionId: z.string().optional(),
      })
      .safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: 'Invalid patch' });
      return;
    }
    const updated = storage.updatePrompt(idCheck.data, (prev) => {
      if (body.data.restoreVersionId) {
        const targetVer = prev.versions.find((v) => v.versionId === body.data.restoreVersionId);
        if (targetVer) {
          const nextNum = (prev.versions[0]?.versionNumber || prev.versions.length) + 1;
          const now = new Date().toISOString();
          return {
            ...prev,
            content: targetVer.content,
            sections: targetVer.sections,
            targetModelId: targetVer.targetModelId,
            updatedAt: now,
            versions: [
              {
                versionId: `ver_${Date.now()}`,
                versionNumber: nextNum,
                content: targetVer.content,
                sections: targetVer.sections,
                targetModelId: targetVer.targetModelId,
                qualityScore: targetVer.qualityScore,
                changeNote: `Restored from v${targetVer.versionNumber}`,
                createdAt: now,
                createdBy: getActorId(req),
              },
              ...prev.versions,
            ],
          };
        }
      }
      return {
        ...prev,
        isFavorite: body.data.isFavorite ?? prev.isFavorite,
        isDeleted: body.data.isDeleted ?? prev.isDeleted,
        isArchived: body.data.isArchived ?? prev.isArchived,
        folderId: body.data.folderId === null ? undefined : (body.data.folderId ?? prev.folderId),
        collectionIds: body.data.collectionIds ?? prev.collectionIds,
        approvedVersionId: body.data.approvedVersionId ?? prev.approvedVersionId,
        deletedAt: body.data.isDeleted ? new Date().toISOString() : undefined,
        updatedAt: new Date().toISOString(),
      };
    });

    if (!updated) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }
    res.json({ prompt: updated });
  });

  app.post('/api/library/:id/duplicate', (req, res) => {
    const idCheck = safeIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const orig = storage.getState().prompts.find((p) => p.id === idCheck.data);
    if (!orig) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }
    const now = new Date().toISOString();
    const copy: SavedPrompt = {
      ...orig,
      id: `prm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `${orig.title} (Copy)`,
      isFavorite: false,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
      versions: [
        {
          ...orig.versions[0],
          versionId: `ver_${Date.now()}`,
          versionNumber: 1,
          changeNote: 'Duplicated prompt',
          createdAt: now,
        },
      ],
    };
    storage.savePrompt(copy);
    res.status(201).json({ prompt: copy });
  });

  app.delete('/api/library/:id', (req, res) => {
    const idCheck = safeIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const ok = storage.hardDeletePrompt(idCheck.data);
    if (!ok) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }
    res.json({ deleted: true });
  });

  // Import JSON bundle into library
  app.post('/api/library/import', (req, res) => {
    const parsed = z
      .object({
        prompts: z.array(savePromptSchema).min(1).max(20),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid import bundle' });
      return;
    }
    const imported: SavedPrompt[] = [];
    const now = new Date().toISOString();
    for (const item of parsed.data.prompts) {
      const model = findModelProfile(item.targetModelId, storage.getState().customModels);
      const q = analyzePromptQuality(item.content, model, item.activityType as TaskActivityType, 'fa');
      const sections = parsePromptSections(item.content);
      const p: SavedPrompt = {
        id: `prm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: sanitizePlainLabel(item.title, 200),
        rawRequest: item.rawRequest,
        content: item.content,
        sections,
        targetModelId: item.targetModelId,
        activityType: item.activityType as TaskActivityType,
        category: sanitizePlainLabel(item.category, 80),
        qualityTier: item.qualityTier as PromptQualityTier,
        outputLanguage: item.outputLanguage as OutputLanguage,
        tags: item.tags,
        isFavorite: false,
        isDeleted: false,
        qualityReport: q,
        versions: [
          {
            versionId: `ver_${Date.now()}`,
            versionNumber: 1,
            content: item.content,
            sections,
            targetModelId: item.targetModelId,
            qualityScore: q.overallScore,
            changeNote: 'Imported JSON',
            createdAt: now,
            createdBy: getActorId(req),
          },
        ],
        ownerId: getActorId(req),
        createdAt: now,
        updatedAt: now,
      };
      storage.savePrompt(p);
      imported.push(p);
    }
    res.status(201).json({ importedCount: imported.length, prompts: imported });
  });

  // 8. Model Registry Routes
  app.get('/api/models', (_req, res) => {
    res.json({ models: storage.getAllModels() });
  });

  app.post('/api/models', (req, res) => {
    const parsed = customModelSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid model profile', details: parsed.error.flatten() });
      return;
    }
    const data = parsed.data;
    const profile: ModelProfile = {
      id: data.id || `custom_${Date.now()}`,
      name: sanitizePlainLabel(data.name, 120),
      vendor: sanitizePlainLabel(data.vendor, 80),
      category: data.category,
      primaryUseCases: data.primaryUseCases,
      recommendedFormat: data.recommendedFormat,
      knownLimitations: data.knownLimitations,
      dedicatedParameters: data.dedicatedParameters,
      verifiedCapabilities: data.verifiedCapabilities,
      version: data.version,
      lastUpdated: new Date().toISOString().slice(0, 10),
      promptingDirectives: data.promptingDirectives,
      isCustom: true,
    };
    storage.upsertCustomModel(profile);
    storage.addLog({
      level: 'info',
      action: 'UPSERT_MODEL',
      message: `Saved custom model profile: ${profile.name}`,
      actor: getActorId(req),
      modelId: profile.id,
    });
    res.status(201).json({ model: profile });
  });

  app.delete('/api/models/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const idCheck = safeIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      res.status(400).json({ error: 'Invalid model ID' });
      return;
    }
    const ok = storage.deleteCustomModel(idCheck.data);
    if (!ok) {
      res.status(404).json({ error: 'Custom model not found' });
      return;
    }
    res.json({ deleted: true });
  });

  // 9. Admin Dashboard & Engine Settings Routes
  app.get('/api/admin/overview', (_req, res) => {
    const state = storage.getState();
    res.json({
      users: state.users,
      categories: state.categories,
      templates: state.templates,
      logs: state.logs,
      settings: state.settings,
      usage: state.usage,
      stats: {
        totalPrompts: state.prompts.filter((p) => !p.isDeleted).length,
        archivedPrompts: state.prompts.filter((p) => p.isDeleted).length,
        totalModels: storage.getAllModels().length,
        customModels: state.customModels.length,
      },
    });
  });

  app.put('/api/admin/settings', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const parsed = z
      .object({
        defaultEngineModel: z
          .enum(['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon', 'gemini-3.1-flash-lite'])
          .optional(),
        thinkingLevel: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
        maxOutputLengthPreset: z.enum(['concise', 'balanced', 'comprehensive']).optional(),
        dailyRequestLimit: z.number().int().min(10).max(10000).optional(),
        rateLimitPerMinute: z.number().int().min(5).max(300).optional(),
        allowTemplateFallback: z.boolean().optional(),
        retentionDays: z.number().int().min(7).max(3650).optional(),
        customGlobalInstructions: z.string().max(2000).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings update' });
      return;
    }
    const updated = storage.updateSettings(parsed.data);
    storage.addLog({
      level: 'info',
      action: 'UPDATE_SETTINGS',
      message: `Engine settings updated (model: ${updated.defaultEngineModel})`,
      actor: getActorId(req),
    });
    res.json({ settings: updated });
  });

  app.post('/api/admin/categories', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const parsed = z.object({ name: z.string().min(2).max(60) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid category name' });
      return;
    }
    const categories = storage.addCategory(sanitizePlainLabel(parsed.data.name, 60));
    res.status(201).json({ categories });
  });

  app.delete('/api/admin/categories/:name', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const categories = storage.removeCategory(req.params.name);
    res.json({ categories });
  });

  app.post('/api/admin/templates', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const parsed = z
      .object({
        title: z.string().min(2).max(140),
        description: z.string().max(300).default(''),
        category: z.string().min(1).max(80),
        activityType: activityTypeSchema,
        recommendedModelId: safeIdSchema,
        templateBody: z.string().min(10).max(8000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid template payload' });
      return;
    }
    const vars = Array.from(
      new Set(
        Array.from(parsed.data.templateBody.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)).map(
          (m) => m[1]
        )
      )
    );
    const tpl = storage.upsertTemplate({
      id: `tpl_${Date.now()}`,
      title: sanitizePlainLabel(parsed.data.title, 140),
      description: sanitizePlainLabel(parsed.data.description, 300),
      category: sanitizePlainLabel(parsed.data.category, 80),
      activityType: parsed.data.activityType as TaskActivityType,
      recommendedModelId: parsed.data.recommendedModelId,
      templateBody: parsed.data.templateBody,
      variables: vars,
      isBuiltIn: false,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ template: tpl });
  });

  app.delete('/api/admin/templates/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const ok = storage.deleteTemplate(req.params.id);
    res.json({ deleted: ok });
  });

  app.patch('/api/admin/users/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const parsed = z
      .object({
        role: z.enum(['admin', 'architect', 'member']).optional(),
        status: z.enum(['active', 'suspended']).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user update' });
      return;
    }
    const user = storage.updateUser(req.params.id, parsed.data);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    storage.addLog({
      level: 'info',
      action: 'UPDATE_USER_ROLE',
      message: `Updated user ${user.email} -> role=${user.role}, status=${user.status}`,
      actor: getActorId(req),
    });
    res.json({ user });
  });

  // Register PromptForge 2.0 & 3.0 API + Developer v1 routes
  registerV2Routes(app, aiRateLimit);
  registerV3Routes(app, aiRateLimit);

  // Vite / Static Frontend Serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PROMPTFORGE server running on http://0.0.0.0:${PORT}`);
    startAutomationScheduler();
  });
}

startServer();
