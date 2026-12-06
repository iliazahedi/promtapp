import {
  ABEvaluationCriteria,
  ABExperiment,
  ABVariant,
  ActivityFormDetails,
  AgentDefinition,
  AgentExecutionRecord,
  AgentToolDefinition,
  AppBlueprint,
  AppPrototypeArtifact,
  ApiRequestLogEntry,
  AuditEvent,
  AutomationRule,
  BenchmarkSuite,
  BillingRecord,
  ContextConflict,
  DebugReport,
  DeepIntelligenceReport,
  EngineSettings,
  ExpertToolId,
  FeatureFlags,
  IntegrationItem,
  KnowledgeGraphData,
  MarketplaceCategory,
  MarketplaceProduct,
  MarketplacePurchase,
  MarketplaceReport,
  MarketplaceReview,
  ModelProfile,
  ModelRouterMode,
  ModelRouterResult,
  MultiAgentWorkflow,
  MultiAgentRunRecord,
  MultiModelComparisonResult,
  MultimodalInputRequest,
  MultimodalPromptResult,
  OptimizationGoal,
  OptimizationResult,
  OrganizationPolicy,
  OrganizationSubscription,
  OutputLanguage,
  PersonalAIProfile,
  PlanTier,
  PromptCollection,
  PromptComment,
  PromptEvolutionRecord,
  PromptFolder,
  PromptGenerationResult,
  PromptQualityTier,
  PromptReadinessIndex,
  PromptTemplate,
  PromptVariableDef,
  ProviderPricingConfig,
  RequestAnalysis,
  SavedPrompt,
  SecurityAuditReport,
  SubscriptionPlan,
  SystemIncident,
  SystemLogEntry,
  SystemUser,
  TaskActivityType,
  TeamWorkspace,
  TestCase,
  TestSuite,
  TransformAction,
  UsageLedgerEntry,
  UsageStats,
  WebhookConfig,
  WebhookDeliveryLog,
  WebhookEventType,
  WorkflowDefinition,
  WorkflowRunRecord,
  WorkspaceContextItem,
  WorkspaceLearningPreference,
} from '../core/types';

export interface ApiStatusResponse {
  geminiConfigured: boolean;
  activeEngineModel: string;
  supportedEngineModels: string[];
  environmentMode: string;
  usage: UsageStats;
  settings: EngineSettings;
}

export class ApiError extends Error {
  status: number;
  errorCode: string;

  constructor(message: string, status: number, errorCode = 'API_ERROR') {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
  }
}

let currentActorId = 'usr_admin';
let currentWorkspaceId = 'ws_personal';

export function setActorId(id: string) {
  currentActorId = id;
}

export function getActorId(): string {
  return currentActorId;
}

export function setWorkspaceId(id: string) {
  currentWorkspaceId = id;
}

export function getWorkspaceId(): string {
  return currentWorkspaceId;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  headers.set('x-actor-id', currentActorId);
  headers.set('x-workspace-id', currentWorkspaceId);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch(url, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(
        data.error || data.message || `Request failed (${res.status})`,
        res.status,
        data.errorCode || 'API_ERROR'
      );
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out after 35s. You can use Template Mode.', 503, 'CLIENT_TIMEOUT');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export const apiClient = {
  getStatus: () => requestJson<ApiStatusResponse>('/api/status'),

  analyzeRequest: (payload: {
    rawRequest: string;
    targetModelId: string;
    activityType: TaskActivityType;
    outputLanguage: OutputLanguage;
    details?: ActivityFormDetails;
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ mode: 'ai-engine' | 'template-limited'; analysis: RequestAnalysis }>(
      '/api/prompts/analyze',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  generatePrompt: (payload: {
    rawRequest: string;
    targetModelId: string;
    activityType: TaskActivityType;
    qualityTier: PromptQualityTier;
    outputLanguage: OutputLanguage;
    details?: ActivityFormDetails;
    multiVersion?: boolean;
    clarifications?: Record<string, string>;
    existingAnalysis?: RequestAnalysis;
    useTemplateFallback?: boolean;
    contextIds?: string[];
    applyPersonalProfile?: boolean;
  }) =>
    requestJson<PromptGenerationResult>('/api/prompts/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  optimizePrompt: (payload: {
    originalPrompt: string;
    goal: OptimizationGoal;
    targetModelId: string;
    activityType: TaskActivityType;
    locale: 'fa' | 'en';
    useTemplateFallback?: boolean;
  }) =>
    requestJson<OptimizationResult>('/api/prompts/optimize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  transformPrompt: (payload: {
    promptText: string;
    action: TransformAction;
    targetModelId: string;
    extraInstruction?: string;
    locale: 'fa' | 'en';
  }) =>
    requestJson<{ resultText: string; explanation?: string; engineModelUsed: string }>(
      '/api/prompts/transform',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  runPlayground: (promptText: string) =>
    requestJson<{ outputText: string; engineModelUsed: string }>('/api/playground/run', {
      method: 'POST',
      body: JSON.stringify({ promptText }),
    }),

  batchGenerate: (payload: {
    items: Array<{
      rawRequest: string;
      targetModelId: string;
      activityType: TaskActivityType;
    }>;
    outputLanguage: OutputLanguage;
    qualityTier: PromptQualityTier;
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ results: PromptGenerationResult[] }>('/api/prompts/batch', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLibrary: () =>
    requestJson<{
      prompts: SavedPrompt[];
      categories: string[];
      templates: PromptTemplate[];
      folders?: PromptFolder[];
      collections?: PromptCollection[];
    }>('/api/library'),

  savePrompt: (payload: {
    id?: string;
    title: string;
    rawRequest: string;
    content: string;
    targetModelId: string;
    activityType: TaskActivityType;
    category: string;
    subCategory?: string;
    folderId?: string;
    collectionIds?: string[];
    variableDefs?: PromptVariableDef[];
    qualityTier: PromptQualityTier;
    outputLanguage: OutputLanguage;
    tags: string[];
    changeNote?: string;
  }) =>
    requestJson<{ prompt: SavedPrompt }>('/api/library', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  patchPrompt: (
    id: string,
    patch: {
      isFavorite?: boolean;
      isDeleted?: boolean;
      isArchived?: boolean;
      folderId?: string | null;
      collectionIds?: string[];
      approvedVersionId?: string;
      restoreVersionId?: string;
    }
  ) =>
    requestJson<{ prompt: SavedPrompt }>(`/api/library/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  duplicatePrompt: (id: string) =>
    requestJson<{ prompt: SavedPrompt }>(`/api/library/${id}/duplicate`, {
      method: 'POST',
    }),

  hardDeletePrompt: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/library/${id}`, { method: 'DELETE' }),

  importLibrary: (prompts: Array<Record<string, unknown>>) =>
    requestJson<{ importedCount: number; prompts: SavedPrompt[] }>('/api/library/import', {
      method: 'POST',
      body: JSON.stringify({ prompts }),
    }),

  getModels: () => requestJson<{ models: ModelProfile[] }>('/api/models'),

  saveCustomModel: (model: Partial<ModelProfile>) =>
    requestJson<{ model: ModelProfile }>('/api/models', {
      method: 'POST',
      body: JSON.stringify(model),
    }),

  deleteCustomModel: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/models/${id}`, { method: 'DELETE' }),

  getAdminOverview: () =>
    requestJson<{
      users: SystemUser[];
      categories: string[];
      templates: PromptTemplate[];
      logs: SystemLogEntry[];
      settings: EngineSettings;
      usage: UsageStats;
      stats: {
        totalPrompts: number;
        archivedPrompts: number;
        totalModels: number;
        customModels: number;
      };
    }>('/api/admin/overview'),

  updateSettings: (patch: Partial<EngineSettings>) =>
    requestJson<{ settings: EngineSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  addCategory: (name: string) =>
    requestJson<{ categories: string[] }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  deleteCategory: (name: string) =>
    requestJson<{ categories: string[] }>(`/api/admin/categories/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    }),

  createTemplate: (tpl: {
    title: string;
    description: string;
    category: string;
    activityType: TaskActivityType;
    recommendedModelId: string;
    templateBody: string;
  }) =>
    requestJson<{ template: PromptTemplate }>('/api/admin/templates', {
      method: 'POST',
      body: JSON.stringify(tpl),
    }),

  deleteTemplate: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/admin/templates/${id}`, {
      method: 'DELETE',
    }),

  updateUser: (id: string, patch: { role?: string; status?: string }) =>
    requestJson<{ user: SystemUser }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // ==================== PROMPTFORGE 2.0 ENDPOINTS ====================

  // Part 1: Deep Intelligence
  runDeepIntelligence: (payload: {
    rawRequest: string;
    targetModelId: string;
    activityType: TaskActivityType;
    locale: 'fa' | 'en';
    previousAnswers?: Record<string, string>;
    contextIds?: string[];
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ report: DeepIntelligenceReport }>('/api/v2/intelligence/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Part 2: Testing Lab
  getTestSuites: () => requestJson<{ suites: TestSuite[] }>('/api/v2/testing/suites'),

  saveTestSuite: (payload: {
    id?: string;
    title: string;
    promptTemplate: string;
    targetModelId: string;
    testCases: TestCase[];
  }) =>
    requestJson<{ suite: TestSuite }>('/api/v2/testing/suites', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runTestSuite: (id: string, locale: 'fa' | 'en') =>
    requestJson<{ suite: TestSuite }>(`/api/v2/testing/suites/${id}/run`, {
      method: 'POST',
      body: JSON.stringify({ locale }),
    }),

  // Part 3: Multi-Model Comparison
  runMultiModelComparison: (payload: {
    rawRequest: string;
    modelIds: string[];
    activityType: TaskActivityType;
    outputLanguage: OutputLanguage;
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ result: MultiModelComparisonResult }>('/api/v2/comparison/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Part 4: Workflow Studio
  getWorkflows: () => requestJson<{ workflows: WorkflowDefinition[] }>('/api/v2/workflows'),

  saveWorkflow: (payload: Partial<WorkflowDefinition>) =>
    requestJson<{ workflow: WorkflowDefinition }>('/api/v2/workflows', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  duplicateWorkflow: (id: string) =>
    requestJson<{ workflow: WorkflowDefinition }>(`/api/v2/workflows/${id}/duplicate`, {
      method: 'POST',
    }),

  runWorkflow: (
    id: string,
    payload: { initialInput?: string; retryFromNodeId?: string; approveReviewNodeId?: string }
  ) =>
    requestJson<{ workflow: WorkflowDefinition; run: WorkflowRunRecord }>(
      `/api/v2/workflows/${id}/run`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Part 5: Debugger & Security Analyzer
  runDebuggerAndSecurity: (payload: {
    promptText: string;
    locale: 'fa' | 'en';
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ debugReport: DebugReport; securityReport: SecurityAuditReport }>(
      '/api/v2/debugger/analyze',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Part 6: Context Library
  getContexts: () =>
    requestJson<{ items: WorkspaceContextItem[]; conflicts: ContextConflict[] }>('/api/v2/context'),

  saveContext: (payload: {
    id?: string;
    title: string;
    kind: WorkspaceContextItem['kind'];
    content: string;
    tags?: string[];
    isActive?: boolean;
    isOutdated?: boolean;
    fileName?: string;
  }) =>
    requestJson<{ item: WorkspaceContextItem; conflicts: ContextConflict[] }>('/api/v2/context', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteContext: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/v2/context/${id}`, { method: 'DELETE' }),

  // Part 7 & 8: Folders, Collections, Sharing, Workspaces & Comments
  getCollectionsAndFolders: () =>
    requestJson<{ folders: PromptFolder[]; collections: PromptCollection[] }>(
      '/api/v2/library/collections'
    ),

  createCollection: (payload: { name: string; description?: string; promptIds?: string[] }) =>
    requestJson<{ collection: PromptCollection }>('/api/v2/library/collections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createFolder: (name: string) =>
    requestJson<{ folder: PromptFolder }>('/api/v2/library/folders', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  updatePromptShare: (id: string, visibility: 'private' | 'anyone_with_link' | 'public') =>
    requestJson<{ prompt: SavedPrompt }>(`/api/v2/library/${id}/share`, {
      method: 'PATCH',
      body: JSON.stringify({ visibility }),
    }),

  getPublicSharedPrompt: (slug: string) =>
    requestJson<{
      sharedPrompt: {
        id: string;
        title: string;
        content: string;
        targetModelId: string;
        category: string;
        tags: string[];
        updatedAt: string;
      };
    }>(`/api/v2/share/${encodeURIComponent(slug)}`),

  getWorkspaces: () =>
    requestJson<{ workspaces: TeamWorkspace[]; comments: PromptComment[] }>('/api/v2/workspaces'),

  createWorkspace: (payload: { name: string; description?: string }) =>
    requestJson<{ workspace: TeamWorkspace }>('/api/v2/workspaces', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  inviteWorkspaceMember: (
    workspaceId: string,
    payload: { name: string; email: string; role: 'admin' | 'editor' | 'viewer' }
  ) =>
    requestJson<{ workspace: TeamWorkspace }>(`/api/v2/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addPromptComment: (promptId: string, payload: { body: string; suggestedEdit?: string }) =>
    requestJson<{ comment: PromptComment }>(`/api/v2/prompts/${promptId}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCommentStatus: (commentId: string, status: 'open' | 'resolved' | 'approved') =>
    requestJson<{ comment: PromptComment }>(`/api/v2/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Part 9: Analytics & Pricing
  getAnalytics: () =>
    requestJson<{
      summary: {
        totalPrompts: number;
        totalGenerations: number;
        totalOptimizations: number;
        totalTestsRun: number;
        totalTestsPassed: number;
        testPassRate: number;
        workflowsCount: number;
        workflowSuccessRate: number;
        modelsUsedCount: number;
        averageQualityScore: number;
        totalInputTokens: number;
        totalOutputTokens: number;
        totalCostUsd: number | null;
      };
      categoryCounts: Record<string, number>;
      modelCounts: Record<string, number>;
      pricing: ProviderPricingConfig[];
      ledger: UsageLedgerEntry[];
      versionPerformance: Array<{
        id: string;
        title: string;
        versions: Array<{ version: string; score: number }>;
      }>;
    }>('/api/v2/analytics'),

  updatePricing: (payload: {
    modelId: string;
    inputPer1MTokensUsd: number | null;
    outputPer1MTokensUsd: number | null;
  }) =>
    requestJson<{ pricing: ProviderPricingConfig[] }>('/api/v2/pricing', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Part 10: Expert Tools
  runExpertTool: (payload: {
    toolId: ExpertToolId;
    inputText: string;
    secondaryInput?: string;
    targetFormat?: 'markdown' | 'json' | 'xml';
    targetLanguage?: 'fa' | 'en';
    toneOrStyle?: string;
    locale: 'fa' | 'en';
  }) =>
    requestJson<{
      toolId: ExpertToolId;
      outputText: string;
      notes: string;
      engineModelUsed: string;
      tokenUsage: { inputTokens: number; outputTokens: number };
    }>('/api/v2/expert-tools/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Part 11: Personal Profile & Automations
  getPersonalProfile: () =>
    requestJson<{ profile: PersonalAIProfile }>('/api/v2/personal-profile'),

  updatePersonalProfile: (payload: Omit<PersonalAIProfile, 'userId' | 'updatedAt'>) =>
    requestJson<{ profile: PersonalAIProfile }>('/api/v2/personal-profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAutomations: () => requestJson<{ automations: AutomationRule[] }>('/api/v2/automations'),

  createAutomation: (payload: {
    name: string;
    description?: string;
    templatePrompt: string;
    targetModelId: string;
    activityType?: TaskActivityType;
    defaultInputs?: Record<string, string>;
    scheduleIntervalMinutes?: number;
    isActive?: boolean;
  }) =>
    requestJson<{ automation: AutomationRule }>('/api/v2/automations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runAutomation: (id: string, inputs?: Record<string, string>) =>
    requestJson<{ automation: AutomationRule }>(`/api/v2/automations/${id}/run`, {
      method: 'POST',
      body: JSON.stringify({ inputs }),
    }),

  // Part 13 & 14: Developer Keys, Webhooks & Feature Flags
  getDeveloperOverview: () =>
    requestJson<{
      apiKeys: Array<{
        id: string;
        name: string;
        keyPrefix: string;
        scopes: string[];
        isRevoked: boolean;
        requestsCount: number;
        lastUsedAt?: string;
        createdAt: string;
      }>;
      webhooks: WebhookConfig[];
      webhookLogs: WebhookDeliveryLog[];
      featureFlags: FeatureFlags;
    }>('/api/v2/developer/overview'),

  createDeveloperKey: (payload: { name: string; scopes: string[] }) =>
    requestJson<{
      apiKey: {
        id: string;
        name: string;
        keyPrefix: string;
        scopes: string[];
        createdAt: string;
      };
      oneTimeRawKey: string;
    }>('/api/v2/developer/keys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  revokeDeveloperKey: (id: string) =>
    requestJson<{ revoked: boolean }>(`/api/v2/developer/keys/${id}`, { method: 'DELETE' }),

  createWebhook: (payload: { name: string; url: string; events: WebhookEventType[] }) =>
    requestJson<{ webhook: WebhookConfig }>('/api/v2/developer/webhooks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteWebhook: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/v2/developer/webhooks/${id}`, { method: 'DELETE' }),

  updateFeatureFlags: (patch: Partial<FeatureFlags>) =>
    requestJson<{ featureFlags: FeatureFlags }>('/api/v2/admin/feature-flags', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // ==================== PROMPTFORGE 3.0 ENDPOINTS ====================

  getCommandCenter: () =>
    requestJson<{
      geminiConfigured: boolean;
      activeEngineModel: string;
      workspaceId: string;
      stats: {
        promptsCount: number;
        totalPromptsAllWorkspaces: number;
        agentsCount: number;
        multiAgentFlowsCount: number;
        abExperimentsCount: number;
        marketplaceCount: number;
        openIncidentsCount: number;
        pendingApprovalsCount: number;
        requestsToday: number;
        dailyOrgLimit: number;
        averageQualityScore: number;
      };
      plan: SubscriptionPlan;
      subscription: OrganizationSubscription;
      recentPrompts: SavedPrompt[];
      activeAgents: AgentDefinition[];
      multiAgentWorkflows: MultiAgentWorkflow[];
      recentExecutions: AgentExecutionRecord[];
      pendingApprovals: Array<{ id: string; type: 'agent' | 'evolution'; title: string; startedAt: string }>;
      openIncidents: SystemIncident[];
      recentAuditEvents: AuditEvent[];
    }>('/api/v3/command-center'),

  // Part 1: AI Agent Studio
  getAgents: () =>
    requestJson<{
      agents: AgentDefinition[];
      templates: Array<{
        templateId: string;
        categoryFa: string;
        categoryEn: string;
        nameFa: string;
        nameEn: string;
        descriptionFa: string;
        descriptionEn: string;
        rolePersona: string;
        mission: string;
        systemInstructions: string;
        recommendedModelId: string;
        defaultToolIds: string[];
        autonomyLevel: AgentDefinition['autonomyLevel'];
      }>;
      tools: AgentToolDefinition[];
      executions: AgentExecutionRecord[];
    }>('/api/v3/agents'),

  saveAgent: (payload: Partial<AgentDefinition>) =>
    requestJson<{ agent: AgentDefinition }>('/api/v3/agents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  duplicateAgent: (id: string) =>
    requestJson<{ agent: AgentDefinition }>(`/api/v3/agents/${id}/duplicate`, {
      method: 'POST',
    }),

  deleteAgent: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/v3/agents/${id}`, { method: 'DELETE' }),

  executeAgent: (
    id: string,
    payload: { userInput: string; triggerToolId?: string; useTemplateFallback?: boolean }
  ) =>
    requestJson<{ execution: AgentExecutionRecord }>(`/api/v3/agents/${id}/execute`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  approveAgentExecution: (execId: string, approved: boolean) =>
    requestJson<{ execution: AgentExecutionRecord }>(
      `/api/v3/agents/executions/${execId}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ approved }),
      }
    ),

  // Part 2: Multi-Agent Workflows
  getMultiAgentWorkflows: () =>
    requestJson<{ workflows: MultiAgentWorkflow[] }>('/api/v3/multi-agent-workflows'),

  saveMultiAgentWorkflow: (payload: Partial<MultiAgentWorkflow>) =>
    requestJson<{ workflow: MultiAgentWorkflow }>('/api/v3/multi-agent-workflows', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runMultiAgentWorkflow: (
    id: string,
    payload: {
      initialInput?: string;
      isSimulation?: boolean;
      approveNodeId?: string;
      retryNodeId?: string;
    }
  ) =>
    requestJson<{ workflow: MultiAgentWorkflow; run: MultiAgentRunRecord }>(
      `/api/v3/multi-agent-workflows/${id}/run`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Part 3: Adaptive Prompt Evolution
  getEvolutionOverview: () =>
    requestJson<{
      evolutions: PromptEvolutionRecord[];
      learningPreference: WorkspaceLearningPreference;
    }>('/api/v3/evolution'),

  proposeEvolution: (payload: {
    promptId?: string;
    promptTitle: string;
    originalPrompt: string;
    targetModelId: string;
    feedbackNotes?: string;
    locale: 'fa' | 'en';
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ evolution: PromptEvolutionRecord }>('/api/v3/evolution/propose', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  decideEvolution: (id: string, decision: 'approved' | 'rejected' | 'rolled_back') =>
    requestJson<{ evolution: PromptEvolutionRecord }>(`/api/v3/evolution/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),

  updateLearningPreferences: (
    payload: Omit<WorkspaceLearningPreference, 'workspaceId' | 'updatedAt'>
  ) =>
    requestJson<{ learningPreference: WorkspaceLearningPreference }>(
      '/api/v3/evolution/preferences',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  // Part 4: A/B Testing & Benchmarks
  getABTesting: () =>
    requestJson<{ experiments: ABExperiment[]; benchmarks: BenchmarkSuite[] }>(
      '/api/v3/ab-testing'
    ),

  runABExperiment: (payload: {
    title: string;
    testInputs: string[];
    expectedFormat: 'markdown' | 'json' | 'xml' | 'text';
    variants: ABVariant[];
    criteria?: ABEvaluationCriteria;
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ experiment: ABExperiment }>('/api/v3/ab-testing/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Part 5: Prompt Marketplace
  getMarketplace: () =>
    requestJson<{
      categories: MarketplaceCategory[];
      products: Array<MarketplaceProduct & { isUnlocked: boolean }>;
      purchases: MarketplacePurchase[];
      reviews: MarketplaceReview[];
      reports: MarketplaceReport[];
      paymentProviderConfigured: boolean;
    }>('/api/v3/marketplace'),

  publishMarketplaceProduct: (payload: {
    title: string;
    summary: string;
    category: MarketplaceCategory;
    targetModelId: string;
    pricingType: 'free' | 'paid';
    priceUsd: number;
    licenseType: 'standard_commercial' | 'personal_use' | 'open_mit';
    refundPolicy: string;
    tags: string[];
    previewSnippet: string;
    fullPromptBody: string;
  }) =>
    requestJson<{ product: MarketplaceProduct & { isUnlocked: boolean } }>(
      '/api/v3/marketplace/products',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  acquireMarketplaceProduct: (id: string) =>
    requestJson<{
      unlocked: boolean;
      fullPromptBody: string;
      purchase: MarketplacePurchase;
    }>(`/api/v3/marketplace/products/${id}/acquire`, { method: 'POST' }),

  addMarketplaceReview: (id: string, payload: { rating: number; comment: string }) =>
    requestJson<{ review: MarketplaceReview; product: MarketplaceProduct }>(
      `/api/v3/marketplace/products/${id}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  reportMarketplaceProduct: (
    id: string,
    payload: {
      reason: 'broken_prompt' | 'misleading' | 'unsafe_content' | 'copyright' | 'refund_complaint';
      details: string;
    }
  ) =>
    requestJson<{ report: MarketplaceReport }>(
      `/api/v3/marketplace/products/${id}/report`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  moderateMarketplaceProduct: (
    id: string,
    moderationStatus: 'approved' | 'under_review' | 'suspended'
  ) =>
    requestJson<{ product: MarketplaceProduct }>(
      `/api/v3/marketplace/products/${id}/moderate`,
      {
        method: 'PATCH',
        body: JSON.stringify({ moderationStatus }),
      }
    ),

  // Part 6: Quality Intelligence 3.0
  analyzeQuality3: (payload: {
    promptText: string;
    targetModelId: string;
    activityType?: TaskActivityType;
    locale: 'fa' | 'en';
  }) =>
    requestJson<{ readiness: PromptReadinessIndex }>('/api/v3/quality-v3/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Part 7: Multimodal Studio
  analyzeMultimodal: (payload: MultimodalInputRequest) =>
    requestJson<{ result: MultimodalPromptResult }>('/api/v3/multimodal/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Part 8: Intelligent Model Router
  recommendModels: (payload: {
    requestText: string;
    mode: ModelRouterMode;
    requireMultimodal?: boolean;
    requireTools?: boolean;
    maxBudgetPer1MUsd?: number | null;
  }) =>
    requestJson<{ result: ModelRouterResult }>('/api/v3/router/recommend', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Part 9: Knowledge Graph
  getKnowledgeGraph: (workspaceId?: string) =>
    requestJson<{ graph: KnowledgeGraphData }>(
      workspaceId
        ? `/api/v3/knowledge-graph?workspaceId=${encodeURIComponent(workspaceId)}`
        : '/api/v3/knowledge-graph'
    ),

  // Part 10: AI App Builder
  getAppBlueprints: () =>
    requestJson<{ blueprints: AppBlueprint[] }>('/api/v3/app-builder'),

  generateAppBlueprint: (payload: {
    idea: string;
    locale: 'fa' | 'en';
    useTemplateFallback?: boolean;
  }) =>
    requestJson<{ blueprint: AppBlueprint }>('/api/v3/app-builder/blueprint', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  buildAppPrototype: (blueprintId: string) =>
    requestJson<{ prototype: AppPrototypeArtifact }>(
      `/api/v3/app-builder/${blueprintId}/prototype`,
      { method: 'POST' }
    ),

  // Part 11 & 16: Enterprise Governance
  getGovernance: () =>
    requestJson<{
      policy: OrganizationPolicy;
      auditEvents: AuditEvent[];
      models: Array<{ id: string; name: string; vendor: string }>;
      tools: AgentToolDefinition[];
      templates: Array<{ id: string; title: string }>;
      analytics: {
        totalPrompts: number;
        totalAgents: number;
        totalMultiAgentWorkflows: number;
        blockedEventsCount: number;
      };
    }>('/api/v3/governance'),

  updateGovernancePolicy: (patch: Partial<OrganizationPolicy>) =>
    requestJson<{ policy: OrganizationPolicy }>('/api/v3/governance/policy', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // Part 12: Integration Hub & Key Rotation
  getIntegrations: () =>
    requestJson<{
      integrations: IntegrationItem[];
      apiRequestLogs: ApiRequestLogEntry[];
      apiKeysCount: number;
    }>('/api/v3/integrations'),

  rotateDeveloperKey: (id: string) =>
    requestJson<{
      apiKey: { id: string; name: string; keyPrefix: string; scopes: string[]; createdAt: string };
      oneTimeRawKey: string;
    }>(`/api/v3/developer/keys/${id}/rotate`, { method: 'POST' }),

  // Part 13: Observability & Incidents
  getObservability: () =>
    requestJson<{
      metrics: {
        requestsToday: number;
        totalLedgerCalls: number;
        providerErrorCount: number;
        agentExecutionsCount: number;
        agentFailuresCount: number;
        multiAgentRunsCount: number;
        multiAgentFailuresCount: number;
        apiAvailabilityPercent: number;
        activeAutomationsCount: number;
        totalTokens: number;
        totalCostUsd: number | null;
      };
      incidents: SystemIncident[];
      replays: Array<{
        id: string;
        kind: 'agent' | 'multi_agent';
        name: string;
        status: string;
        mode: string;
        totalTokens: number;
        startedAt: string;
        steps: Array<{
          label: string;
          status: string;
          durationMs: number;
          detail: string;
          output: string;
        }>;
        finalOutputPreview: string;
      }>;
      recentErrors: SystemLogEntry[];
    }>('/api/v3/observability'),

  createIncident: (payload: {
    title: string;
    affectedModule: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    notes: string;
  }) =>
    requestJson<{ incident: SystemIncident }>('/api/v3/observability/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateIncident: (
    id: string,
    patch: { status?: SystemIncident['status']; notes?: string }
  ) =>
    requestJson<{ incident: SystemIncident }>(`/api/v3/observability/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // Part 15: Subscription & Billing
  getBilling: () =>
    requestJson<{
      plans: SubscriptionPlan[];
      subscription: OrganizationSubscription;
      billingRecords: BillingRecord[];
      usage: {
        requestsToday: number;
        agentsCount: number;
        multiAgentWorkflowsCount: number;
        workspacesCount: number;
      };
    }>('/api/v3/billing'),

  updatePlanConfig: (
    planId: PlanTier,
    patch: Partial<
      Pick<
        SubscriptionPlan,
        'monthlyPriceUsd' | 'monthlyRequestsLimit' | 'maxAgents' | 'maxMultiAgentWorkflows' | 'maxWorkspaces'
      >
    >
  ) =>
    requestJson<{ plan: SubscriptionPlan }>(`/api/v3/billing/plans/${planId}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  subscribeToPlan: (planId: PlanTier) =>
    requestJson<{
      subscription: OrganizationSubscription;
      billingRecords: BillingRecord[];
    }>('/api/v3/billing/subscribe', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),
};
