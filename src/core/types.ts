export type UILocale = 'fa' | 'en';
export type ThemeMode = 'dark' | 'light';
export type OutputLanguage = 'fa' | 'en' | 'bilingual';

export type ModelCategory =
  | 'text_reasoning'
  | 'image_generation'
  | 'video_generation'
  | 'audio_music'
  | 'coding_dev';

export type TaskActivityType =
  | 'software_dev'
  | 'web_design'
  | 'cybersecurity'
  | 'ai_ml'
  | 'data_analysis'
  | 'image_generation'
  | 'video_generation'
  | 'audio_music'
  | 'research_analysis'
  | 'business_marketing'
  | 'content_creation'
  | 'education';

export type PromptQualityTier = 'quick' | 'professional' | 'expert';

export type PromptStrategy =
  | 'role_based'
  | 'contextual'
  | 'instruction_based'
  | 'few_shot'
  | 'structured_output'
  | 'explicit_reasoning_workflow'
  | 'step_by_step_decomposition'
  | 'constraint_based'
  | 'comparative_analysis'
  | 'iterative_refinement'
  | 'self_verification'
  | 'critique_and_revision'
  | 'multi_stage_workflow';

export type OptimizationGoal =
  | 'precision'
  | 'detail'
  | 'compression'
  | 'professionalize'
  | 'target_model_adaptation'
  | 'resolve_contradictions'
  | 'output_format'
  | 'multi_stage_workflow';

export type TransformAction =
  | 'translate_fa'
  | 'translate_en'
  | 'tone_formal'
  | 'tone_concise'
  | 'increase_detail'
  | 'shorten'
  | 'rewrite_for_model'
  | 'add_constraints'
  | 'convert_to_template'
  | 'explain_prompt';

export interface ModelProfile {
  id: string;
  name: string;
  vendor: string;
  category: ModelCategory;
  primaryUseCases: string[];
  recommendedFormat: string;
  knownLimitations: string[];
  dedicatedParameters: string[];
  verifiedCapabilities: string[];
  version: string;
  lastUpdated: string;
  promptingDirectives: string[];
  isCustom?: boolean;
}

export interface ActivityFormDetails {
  projectType?: string;
  programmingLanguage?: string;
  framework?: string;
  database?: string;
  coreFeatures?: string;
  complexityLevel?: string;
  expectedDeliverable?: string;
  subject?: string;
  visualStyle?: string;
  composition?: string;
  lighting?: string;
  cameraAngle?: string;
  aspectRatio?: string;
  visualDetails?: string;
  videoTopic?: string;
  duration?: string;
  sceneCount?: string;
  cameraMovement?: string;
  charactersAndSetting?: string;
  finalGoal?: string;
  researchTopic?: string;
  timeRange?: string;
  researchDepth?: string;
  sourceTypes?: string;
  reportStructure?: string;
  targetAudience?: string;
  audioType?: string;
  voiceOrGenre?: string;
  moodAndTempo?: string;
  audioDuration?: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  whyImportant: string;
  suggestedOptions: string[];
  isRequired?: boolean;
  dependsOnQuestionId?: string;
  dependsOnValue?: string;
}

export interface RequestAnalysis {
  mainObjective: string;
  taskCategory: TaskActivityType;
  targetModelId: string;
  expectedOutput: string;
  context: string;
  constraints: string[];
  requirements: string[];
  style: string;
  tone: string;
  technicalDetails: string[];
  qualityCriteria: string[];
  missingInformation: string[];
  assumptions: string[];
  clarificationQuestions: ClarificationQuestion[];
  recommendedStrategies: PromptStrategy[];
  ambiguityLevel: 'low' | 'medium' | 'high';
}

export interface PromptSectionItem {
  key: string;
  title: string;
  content: string;
}

export interface QualityCriterionScore {
  id:
    | 'objective_clarity'
    | 'information_completeness'
    | 'instruction_quality'
    | 'model_alignment'
    | 'constraints_coverage'
    | 'output_format_clarity'
    | 'evaluability'
    | 'ambiguity_control';
  labelFa: string;
  labelEn: string;
  score: number;
  weight: number;
  note: string;
}

export interface PromptQualityReport {
  overallScore: number;
  disclaimer: string;
  criteria: QualityCriterionScore[];
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
}

export interface GeneratedPromptVariant {
  tier: 'standard' | 'precise' | 'expert';
  label: string;
  strategiesUsed: PromptStrategy[];
  fullPrompt: string;
  sections: PromptSectionItem[];
  adaptationNotes: string;
  qualityReport: PromptQualityReport;
}

export interface PromptGenerationResult {
  mode: 'ai-engine' | 'template-limited';
  engineModelUsed: string;
  targetModelId: string;
  analysis: RequestAnalysis;
  variants: GeneratedPromptVariant[];
  assumptions: string[];
  warnings: string[];
  generatedAt: string;
  tokenUsage?: { inputTokens: number; outputTokens: number };
}

export interface OptimizationDiagnostic {
  ambiguities: string[];
  contradictions: string[];
  unnecessaryInfo: string[];
  missingParts: string[];
  recommendedStructure: string;
}

export interface OptimizationResult {
  mode: 'ai-engine' | 'template-limited';
  engineModelUsed: string;
  originalPrompt: string;
  optimizedPrompt: string;
  goal: OptimizationGoal;
  targetModelId: string;
  diagnostic: OptimizationDiagnostic;
  beforeQuality: PromptQualityReport;
  afterQuality: PromptQualityReport;
  changesSummary: string[];
  generatedAt: string;
}

export interface DiffLine {
  type: 'unchanged' | 'added' | 'removed';
  text: string;
}

export interface PromptVersion {
  versionId: string;
  versionNumber: number;
  content: string;
  sections: PromptSectionItem[];
  targetModelId: string;
  qualityScore: number;
  changeNote: string;
  createdAt: string;
  createdBy: string;
}

export type VariableFieldType = 'text' | 'number' | 'select' | 'boolean' | 'multiselect';

export interface PromptVariableDef {
  name: string;
  label: string;
  type: VariableFieldType;
  defaultValue?: string;
  required?: boolean;
  options?: string[];
  validationPattern?: string;
}

export type PublicShareVisibility = 'private' | 'anyone_with_link' | 'public';

export interface SavedPrompt {
  id: string;
  title: string;
  rawRequest: string;
  content: string;
  sections: PromptSectionItem[];
  targetModelId: string;
  activityType: TaskActivityType;
  category: string;
  subCategory?: string;
  folderId?: string;
  collectionIds?: string[];
  workspaceId?: string;
  qualityTier: PromptQualityTier;
  outputLanguage: OutputLanguage;
  tags: string[];
  variableDefs?: PromptVariableDef[];
  shareVisibility?: PublicShareVisibility;
  shareSlug?: string;
  approvedVersionId?: string;
  isFavorite: boolean;
  isArchived?: boolean;
  isDeleted: boolean;
  deletedAt?: string;
  qualityReport: PromptQualityReport;
  versions: PromptVersion[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromptTemplate {
  id: string;
  title: string;
  description: string;
  category: string;
  activityType: TaskActivityType;
  recommendedModelId: string;
  templateBody: string;
  variables: string[];
  variableDefs?: PromptVariableDef[];
  isBuiltIn: boolean;
  createdAt: string;
}

export type UserRole = 'admin' | 'architect' | 'member';
export type WorkspaceRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'suspended';
  promptsCreated: number;
  lastActiveAt: string;
}

export interface SystemLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error';
  action: string;
  message: string;
  actor: string;
  modelId?: string;
}

export interface EngineSettings {
  defaultEngineModel: 'gemini-4-hydrogen' | 'gemini-4-neon' | 'gemini-4-carbon' | 'gemini-3.1-flash-lite';
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  maxOutputLengthPreset: 'concise' | 'balanced' | 'comprehensive';
  dailyRequestLimit: number;
  rateLimitPerMinute: number;
  allowTemplateFallback: boolean;
  retentionDays: number;
  customGlobalInstructions: string;
}

export interface UsageStats {
  totalGenerations: number;
  totalOptimizations: number;
  totalTransformations: number;
  totalPlaygroundRuns: number;
  requestsLastMinute: number;
  requestsToday: number;
  averageQualityScore: number;
  lastEngineError: string | null;
}

export interface ProviderStatusInfo {
  geminiConfigured: boolean;
  activeEngineModel: string;
  supportedEngineModels: string[];
  environmentMode: string;
}

// ==================== PROMPTFORGE 2.0 TYPES ====================

// Part 1: Smart Prompt Intelligence
export interface DeepIntelligenceReport {
  id: string;
  mode: 'ai-engine' | 'template-limited';
  requestSummary: string;
  detectedGoal: string;
  subGoals: string[];
  domainSpecialty: string;
  explicitRequirements: string[];
  implicitRequirements: string[];
  extractedInfo: string[];
  missingInfo: string[];
  contradictions: string[];
  technicalConstraints: string[];
  expectedOutput: string;
  requiredExpertiseLevel: 'beginner' | 'intermediate' | 'senior' | 'principal';
  projectComplexity: 'low' | 'moderate' | 'high' | 'enterprise';
  potentialRisks: string[];
  assumptions: string[];
  improvementSuggestions: string[];
  recommendedPromptStructure: string;
  recommendedStrategies: PromptStrategy[];
  completenessPercent: number;
  adaptiveQuestions: ClarificationQuestion[];
  generatedAt: string;
}

// Part 2: Prompt Testing Lab
export type TestScenarioCategory =
  | 'normal'
  | 'complex'
  | 'incomplete'
  | 'contradictory'
  | 'out_of_scope';

export interface TestCase {
  id: string;
  name: string;
  category: TestScenarioCategory;
  input: string;
  expectedCriteria: string;
  expectedFormat?: 'markdown' | 'json' | 'xml' | 'text';
}

export interface TestRunResult {
  testCaseId: string;
  testName: string;
  category: TestScenarioCategory;
  input: string;
  expectedCriteria: string;
  actualOutput: string;
  passed: boolean;
  rubricScore: number; // 0-100 explicit evaluation rubric
  formatCompliant: boolean;
  failureReason: string;
  improvementSuggestion: string;
  tokenUsage?: { inputTokens: number; outputTokens: number };
  executedAt: string;
}

export interface TestSuite {
  id: string;
  promptId?: string;
  title: string;
  promptTemplate: string;
  targetModelId: string;
  testCases: TestCase[];
  lastRunResults: TestRunResult[];
  passRate: number;
  createdAt: string;
  updatedAt: string;
}

// Part 3: Multi-Model Comparison
export interface ModelComparisonItem {
  modelId: string;
  modelName: string;
  vendor: string;
  promptText: string;
  structureNotes: string;
  constraintsHighlight: string[];
  outputFormatSpec: string;
  qualityReport: PromptQualityReport;
}

export interface MultiModelComparisonResult {
  mode: 'ai-engine' | 'template-limited';
  rawRequest: string;
  activityType: TaskActivityType;
  items: ModelComparisonItem[];
  keyDifferences: string[];
  recommendedModelId: string;
  recommendationReason: string;
  generatedAt: string;
}

// Part 4: Prompt Workflow Studio
export type WorkflowNodeType =
  | 'input'
  | 'prompt'
  | 'ai_model'
  | 'analysis'
  | 'condition'
  | 'validation'
  | 'output'
  | 'human_review';

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  promptTemplate?: string;
  modelId?: string;
  conditionExpression?: string; // e.g., "contains:json" or "min_length:50"
  validationRule?: string;
  x: number;
  y: number;
}

export interface WorkflowEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  conditionLabel?: string;
}

export interface WorkflowNodeRunState {
  nodeId: string;
  nodeLabel: string;
  nodeType: WorkflowNodeType;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'waiting_review' | 'skipped';
  inputSnapshot: string;
  outputSnapshot: string;
  error?: string;
  durationMs: number;
}

export interface WorkflowRunRecord {
  runId: string;
  workflowId: string;
  status: 'running' | 'completed' | 'failed' | 'paused_for_review';
  nodeStates: WorkflowNodeRunState[];
  finalOutput: string;
  startedAt: string;
  completedAt?: string;
  totalStepsExecuted: number;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  workspaceId: string;
  maxSteps: number;
  timeoutMs: number;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  lastRun?: WorkflowRunRecord;
  createdAt: string;
  updatedAt: string;
}

// Part 5: Prompt Debugger & Security Analyzer
export type DebugIssueType =
  | 'ambiguous_instructions'
  | 'conflicting_instructions'
  | 'missing_context'
  | 'redundant_instructions'
  | 'unclear_output_format'
  | 'unrealistic_expectations'
  | 'missing_constraints'
  | 'poor_task_decomposition'
  | 'inconsistent_terminology'
  | 'excessive_complexity';

export interface DebugIssue {
  id: string;
  issueType: DebugIssueType;
  severity: 'low' | 'medium' | 'high';
  originalText: string;
  reason: string;
  suggestion: string;
  revisedText: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface DebugReport {
  mode: 'ai-engine' | 'template-limited';
  originalPrompt: string;
  revisedPrompt: string;
  issues: DebugIssue[];
  summary: string;
  generatedAt: string;
}

export type SecurityRiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface SecurityFinding {
  id: string;
  category:
    | 'prompt_injection'
    | 'malicious_instruction'
    | 'policy_conflict'
    | 'secret_exfiltration'
    | 'pii_exposure'
    | 'untrusted_external_content';
  severity: SecurityRiskLevel;
  matchedSnippet: string;
  explanation: string;
  remediation: string;
}

export interface SecurityAuditReport {
  overallRisk: SecurityRiskLevel;
  findings: SecurityFinding[];
  boundaryRecommendations: string[];
  advisoryDisclaimer: string;
  auditedAt: string;
}

// Part 6: Knowledge & Context Management
export interface WorkspaceContextItem {
  id: string;
  workspaceId: string;
  title: string;
  kind: 'project_overview' | 'tech_stack' | 'project_rules' | 'glossary' | 'constraints' | 'uploaded_doc';
  content: string;
  tags: string[];
  isActive: boolean;
  isOutdated: boolean;
  version: number;
  sourceFileName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContextConflict {
  itemAId: string;
  itemATitle: string;
  itemBId: string;
  itemBTitle: string;
  conflictDescription: string;
}

// Part 7 & 8: Folders, Smart Collections, Team Workspaces & Comments
export interface PromptFolder {
  id: string;
  workspaceId: string;
  name: string;
  parentId?: string;
}

export interface PromptCollection {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  promptIds: string[];
  createdAt: string;
}

export interface TeamWorkspaceMember {
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface PromptComment {
  id: string;
  promptId: string;
  authorId: string;
  authorName: string;
  body: string;
  suggestedEdit?: string;
  status: 'open' | 'resolved' | 'approved';
  createdAt: string;
}

export interface WorkspaceActivityEntry {
  id: string;
  workspaceId: string;
  actorName: string;
  action: string;
  targetTitle: string;
  timestamp: string;
}

export interface TeamWorkspace {
  id: string;
  name: string;
  description: string;
  members: TeamWorkspaceMember[];
  activities: WorkspaceActivityEntry[];
  createdAt: string;
}

// Part 9: Prompt Analytics & Cost Intelligence
export interface ProviderPricingConfig {
  modelId: string;
  displayName: string;
  inputPer1MTokensUsd: number | null; // null = unknown/unconfigured
  outputPer1MTokensUsd: number | null;
  updatedAt: string;
}

export interface UsageLedgerEntry {
  id: string;
  timestamp: string;
  workspaceId: string;
  actionType:
    | 'generation'
    | 'intelligence'
    | 'testing'
    | 'comparison'
    | 'workflow'
    | 'debugger'
    | 'expert_tool'
    | 'optimization'
    | 'playground'
    | 'api_v1'
    | 'agent'
    | 'multi_agent'
    | 'evolution'
    | 'ab_testing'
    | 'multimodal'
    | 'app_builder';
  engineModelId: string;
  targetModelId?: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number | null;
  costBasis: 'provider_config' | 'unknown';
}

// Part 10: Expert Tools
export type ExpertToolId =
  | 'compressor'
  | 'expander'
  | 'translator'
  | 'rewriter'
  | 'structurer'
  | 'merger'
  | 'splitter'
  | 'explainer'
  | 'from_example'
  | 'format_converter';

// Part 11: Personalization & Automation
export interface PersonalAIProfile {
  userId: string;
  enabled: boolean;
  specialty: string;
  defaultLanguage: OutputLanguage;
  favoriteModelIds: string[];
  writingStyle: string;
  detailLevel: PromptQualityTier;
  defaultOutputFormat: 'markdown' | 'xml' | 'json' | 'plain';
  personalInstructions: string;
  personalConstraints: string;
  updatedAt: string;
}

export interface AutomationRunRecord {
  id: string;
  timestamp: string;
  status: 'success' | 'error';
  inputSummary: string;
  outputPreview: string;
  error?: string;
}

export interface AutomationRule {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  templatePrompt: string;
  targetModelId: string;
  activityType: TaskActivityType;
  defaultInputs: Record<string, string>;
  scheduleIntervalMinutes: number; // 0 = manual/event only
  isActive: boolean;
  lastRunAt?: string;
  nextRunAt?: string;
  history: AutomationRunRecord[];
  createdAt: string;
}

// Part 13 & 14: Developer API, Webhooks & Feature Flags
export interface DeveloperApiKey {
  id: string;
  name: string;
  keyPrefix: string; // e.g., pf_live_ab12...
  keyHash: string;
  scopes: string[];
  isRevoked: boolean;
  requestsCount: number;
  lastUsedAt?: string;
  createdAt: string;
}

export type WebhookEventType =
  | 'prompt.generated'
  | 'prompt.optimized'
  | 'test.completed'
  | 'workflow.completed'
  | 'workflow.failed';

export interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  secret: string;
  isActive: boolean;
  createdAt: string;
}

export interface WebhookDeliveryLog {
  id: string;
  webhookId: string;
  event: WebhookEventType;
  status: 'delivered' | 'failed' | 'blocked_ssrf';
  httpStatus?: number;
  error?: string;
  timestamp: string;
}

export interface FeatureFlags {
  enableTestingLab: boolean;
  enableWorkflowStudio: boolean;
  enableDeveloperApi: boolean;
  enableWebhooks: boolean;
  enablePublicSharing: boolean;
  enableScheduledAutomation: boolean;
}

// ==================== PROMPTFORGE 3.0 TYPES ====================

// Part 1: Autonomous AI Agent Studio
export type AgentAutonomyLevel = 'supervised' | 'semi_autonomous' | 'autonomous_bounded';
export type AgentToolPermissionLevel = 'read' | 'write' | 'sensitive';

export interface AgentToolDefinition {
  id: string;
  name: string;
  descriptionFa: string;
  descriptionEn: string;
  permissionLevel: AgentToolPermissionLevel;
  requiresApproval: boolean;
  inputSchemaSummary: string;
  isBuiltIn: boolean;
}

export interface AgentMemoryEntry {
  id: string;
  key: string;
  value: string;
  updatedAt: string;
}

export interface AgentVersion {
  versionId: string;
  versionNumber: number;
  systemInstructions: string;
  modelId: string;
  allowedToolIds: string[];
  changeNote: string;
  createdAt: string;
}

export interface AgentDefinition {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  rolePersona: string;
  mission: string;
  systemInstructions: string;
  modelId: string;
  allowedToolIds: string[];
  knowledgeContextIds: string[];
  memory: AgentMemoryEntry[];
  autonomyLevel: AgentAutonomyLevel;
  approvalRequiredToolIds: string[];
  maxSteps: number;
  maxTokensBudget: number;
  isPublished: boolean;
  templateCategory?: string;
  versions: AgentVersion[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentStepLog {
  stepNumber: number;
  kind: 'plan' | 'tool_call' | 'approval_gate' | 'synthesis' | 'error';
  title: string;
  detail: string;
  toolId?: string;
  toolInput?: string;
  toolOutput?: string;
  status: 'completed' | 'awaiting_approval' | 'rejected' | 'failed';
  durationMs: number;
  timestamp: string;
}

export interface AgentExecutionRecord {
  executionId: string;
  agentId: string;
  agentName: string;
  workspaceId: string;
  userInput: string;
  mode: 'ai-engine' | 'template-limited';
  status: 'running' | 'awaiting_approval' | 'completed' | 'failed' | 'rejected';
  pendingApprovalStep?: number;
  steps: AgentStepLog[];
  finalOutput: string;
  totalTokens: number;
  startedAt: string;
  completedAt?: string;
  error?: string;
}

// Part 2: Multi-Agent Visual Workflow Studio
export type MultiAgentNodeType =
  | 'agent'
  | 'model'
  | 'tool'
  | 'prompt'
  | 'router'
  | 'condition'
  | 'memory'
  | 'knowledge'
  | 'validation'
  | 'human_approval'
  | 'output';

export interface MultiAgentNode {
  id: string;
  type: MultiAgentNodeType;
  label: string;
  agentId?: string;
  modelId?: string;
  toolId?: string;
  promptTemplate?: string;
  routerMode?: ModelRouterMode;
  conditionExpression?: string;
  memoryKey?: string;
  contextId?: string;
  validationRule?: string;
  x: number;
  y: number;
}

export interface MultiAgentEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  branchType: 'normal' | 'true' | 'false' | 'error';
  conditionLabel?: string;
}

export interface MultiAgentNodeRunState {
  nodeId: string;
  nodeLabel: string;
  nodeType: MultiAgentNodeType;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'awaiting_approval' | 'skipped';
  inputSnapshot: string;
  outputSnapshot: string;
  error?: string;
  tokensUsed: number;
  durationMs: number;
}

export interface MultiAgentRunRecord {
  runId: string;
  workflowId: string;
  isSimulation: boolean;
  status: 'running' | 'completed' | 'failed' | 'paused' | 'awaiting_approval';
  sharedContext: Record<string, string>;
  nodeStates: MultiAgentNodeRunState[];
  finalOutput: string;
  totalTokens: number;
  startedAt: string;
  completedAt?: string;
}

export interface MultiAgentWorkflow {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  maxSteps: number;
  maxDepth: number;
  maxTokensBudget: number;
  timeoutMs: number;
  nodes: MultiAgentNode[];
  edges: MultiAgentEdge[];
  lastRun?: MultiAgentRunRecord;
  createdAt: string;
  updatedAt: string;
}

// Part 3: Adaptive Prompt Evolution Engine
export interface PromptEvolutionRecord {
  id: string;
  workspaceId: string;
  promptId?: string;
  promptTitle: string;
  originalPrompt: string;
  candidatePrompt: string;
  diagnosisSummary: string;
  weaknessesFound: string[];
  changesApplied: string[];
  baselineScore: number;
  candidateScore: number;
  baselineTestPassRate: number;
  candidateTestPassRate: number;
  status: 'pending_approval' | 'approved' | 'rejected' | 'rolled_back';
  mode: 'ai-engine' | 'template-limited';
  createdAt: string;
  decidedAt?: string;
}

export interface WorkspaceLearningPreference {
  workspaceId: string;
  preferredStrategies: PromptStrategy[];
  avoidPatterns: string[];
  strictFormatPreference: 'xml' | 'markdown' | 'json' | 'auto';
  autoSuggestEvolution: boolean;
  updatedAt: string;
}

// Part 4: A/B Testing & Benchmark Engine
export interface ABVariant {
  id: string;
  label: string;
  promptText: string;
  targetModelId: string;
}

export interface ABEvaluationCriteria {
  accuracyWeight: number;
  instructionFollowingWeight: number;
  completenessWeight: number;
  consistencyWeight: number;
  formatComplianceWeight: number;
  relevanceWeight: number;
  minAcceptableScore: number;
}

export interface ABVariantMetrics {
  variantId: string;
  variantLabel: string;
  accuracy: number;
  instructionFollowing: number;
  completeness: number;
  consistency: number;
  formatCompliance: number;
  relevance: number;
  weightedScore: number;
  avgLatencyMs: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  estimatedCostUsd: number | null;
  passedThreshold: boolean;
  sampleOutputs: Array<{ input: string; output: string; deterministicFormatOk: boolean; judgeNotes: string }>;
}

export interface ABExperiment {
  id: string;
  workspaceId: string;
  title: string;
  testInputs: string[];
  expectedFormat: 'markdown' | 'json' | 'xml' | 'text';
  variants: ABVariant[];
  criteria: ABEvaluationCriteria;
  results: ABVariantMetrics[];
  winnerVariantId?: string;
  judgeDisclaimer: string;
  mode: 'ai-engine' | 'template-limited';
  createdAt: string;
  lastRunAt?: string;
}

export interface BenchmarkSuite {
  id: string;
  name: string;
  domain: TaskActivityType;
  promptsCount: number;
  lastAvgScore: number;
  updatedAt: string;
}

// Part 5: Prompt Marketplace
export type MarketplaceCategory =
  | 'Software Engineering'
  | 'Web & UI Design'
  | 'Cybersecurity'
  | 'AI & Agents'
  | 'Data Science'
  | 'Image Generation'
  | 'Video & Cinema'
  | 'Audio & Music'
  | 'Research & Academic'
  | 'Marketing & Growth'
  | 'Business Strategy'
  | 'Productivity'
  | 'Education';

export interface MarketplaceProduct {
  id: string;
  title: string;
  summary: string;
  category: MarketplaceCategory;
  targetModelId: string;
  pricingType: 'free' | 'paid';
  priceUsd: number;
  isFeatured: boolean;
  isCollectionPack?: boolean;
  authorId: string;
  authorName: string;
  authorBio: string;
  version: string;
  licenseType: 'standard_commercial' | 'personal_use' | 'open_mit';
  refundPolicy: string;
  tags: string[];
  previewSnippet: string; // Always safe public preview
  fullPromptBody: string; // MUST BE REDACTED server-side unless free or purchased/owned
  viewsCount: number;
  salesCount: number;
  ratingAvg: number;
  ratingCount: number;
  moderationStatus: 'approved' | 'under_review' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface MarketplacePurchase {
  id: string;
  productId: string;
  productTitle: string;
  buyerId: string;
  amountUsd: number;
  paymentProvider: 'free_claim' | 'stripe';
  paymentStatus: 'completed' | 'refund_requested' | 'refunded';
  licenseKey: string;
  createdAt: string;
}

export interface MarketplaceReview {
  id: string;
  productId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface MarketplaceReport {
  id: string;
  productId: string;
  reporterId: string;
  reason: 'broken_prompt' | 'misleading' | 'unsafe_content' | 'copyright' | 'refund_complaint';
  details: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  createdAt: string;
}

// Part 6: Prompt Quality Intelligence 3.0
export interface Quality3CriterionScore {
  id:
    | 'clarity'
    | 'context'
    | 'structure'
    | 'model_compatibility'
    | 'constraint_coverage'
    | 'output_specification'
    | 'reliability'
    | 'security_risk';
  labelFa: string;
  labelEn: string;
  score: number;
  weight: number;
  explanation: string;
}

export interface PromptReadinessIndex {
  overallScore: number;
  readinessTier: 'production_candidate' | 'review_recommended' | 'needs_engineering';
  metricType: 'structural_heuristic';
  criteria: Quality3CriterionScore[];
  strengths: string[];
  weaknesses: string[];
  criticalIssues: string[];
  improvementSuggestions: string[];
  recommendedStrategy: PromptStrategy;
  disclaimer: string;
  analyzedAt: string;
}

// Part 7: Multimodal Prompt Engineering
export type MultimodalKind = 'image' | 'pdf_doc' | 'audio' | 'video' | 'structured_data';

export interface MultimodalInputRequest {
  kind: MultimodalKind;
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  targetModelId: string;
  outputLanguage: OutputLanguage;
  userGoal?: string;
}

export interface MultimodalPromptResult {
  kind: MultimodalKind;
  mode: 'ai-engine' | 'unavailable';
  engineModelUsed: string;
  extractedAnalysis: {
    subject?: string;
    composition?: string;
    lighting?: string;
    cameraAngle?: string;
    colorPalette?: string[];
    visualStyle?: string;
    environment?: string;
    visibleDetails?: string[];
    aspectRatio?: string;
    transcript?: string;
    speechStyle?: string;
    soundscape?: string;
    summary?: string;
  };
  generatedPrompt: string;
  notes: string[];
  warnings: string[];
  analyzedAt: string;
}

// Part 8: Intelligent Model Router
export type ModelRouterMode =
  | 'cheapest'
  | 'fastest'
  | 'highest_capability'
  | 'best_balanced'
  | 'user_preferred';

export interface ModelRouterRecommendation {
  modelId: string;
  modelName: string;
  vendor: string;
  category: ModelCategory;
  score: number;
  estimatedCostTier: 'low' | 'medium' | 'high' | 'unknown';
  configuredInputPer1M: number | null;
  configuredOutputPer1M: number | null;
  latencyTier: 'fast' | 'moderate' | 'deliberate';
  supportsTools: boolean;
  supportsMultimodal: boolean;
  contextWindowLabel: string;
  availableByPolicy: boolean;
  reason: string;
}

export interface ModelRouterResult {
  mode: ModelRouterMode;
  detectedActivity: TaskActivityType;
  recommendedModelId: string;
  fallbackModelId: string;
  rankings: ModelRouterRecommendation[];
  explanation: string;
}

// Part 9: AI Knowledge Graph
export type KnowledgeGraphNodeType =
  | 'workspace'
  | 'prompt'
  | 'model'
  | 'agent'
  | 'workflow'
  | 'context'
  | 'tool'
  | 'test_suite';

export interface KnowledgeGraphNode {
  id: string;
  type: KnowledgeGraphNodeType;
  label: string;
  subtitle: string;
  workspaceId?: string;
  metricsLabel?: string;
}

export interface KnowledgeGraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  relationship:
    | 'targets_model'
    | 'belongs_to_workspace'
    | 'uses_tool'
    | 'uses_context'
    | 'contains_agent'
    | 'tests_prompt'
    | 'uses_model';
}

export interface KnowledgeGraphInsight {
  id: string;
  severity: 'info' | 'warning';
  kind: 'duplicate_prompt' | 'context_conflict' | 'orphan_asset' | 'missing_tests';
  title: string;
  description: string;
  relatedNodeIds: string[];
}

export interface KnowledgeGraphData {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  insights: KnowledgeGraphInsight[];
  generatedAt: string;
}

// Part 10: AI App Builder
export interface AppBlueprint {
  id: string;
  workspaceId: string;
  appName: string;
  ideaSummary: string;
  purpose: string;
  userRoles: string[];
  coreFeatures: string[];
  architectureSummary: string;
  recommendedAIProvider: string;
  dataModels: Array<{ entity: string; fields: string[] }>;
  workflowSteps: string[];
  securityRules: string[];
  integrations: string[];
  deploymentPlan: string;
  mode: 'ai-engine' | 'template-limited';
  createdAt: string;
}

export interface AppPrototypeArtifact {
  blueprintId: string;
  generatedPrompts: Array<{ role: string; promptText: string }>;
  apiContractSummary: string[];
  previewHtmlDoc: string; // Safe static HTML/Tailwind preview for sandboxed iframe (no external scripts)
  securityReviewNote: string;
  generatedAt: string;
}

// Part 11 & 16: Enterprise Governance & Security Audit
export interface OrganizationPolicy {
  organizationName: string;
  enforceWorkspaceIsolation: boolean;
  allowedModelIds: string[]; // empty = all allowed
  allowedToolIds: string[]; // empty = all non-sensitive allowed
  allowPublicSharing: boolean;
  requireApprovalForSensitiveAgentTools: boolean;
  approvedTemplateIds: string[];
  maxDailyOrgRequests: number;
  dataRetentionDays: number;
  redactSensitiveLogs: boolean;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actorId: string;
  actorRole: UserRole;
  workspaceId: string;
  category: 'governance' | 'agent' | 'workflow' | 'marketplace' | 'billing' | 'security' | 'api_key';
  action: string;
  targetId?: string;
  outcome: 'allowed' | 'blocked' | 'completed';
  detail: string;
}

// Part 12: Integration Hub & Developer Logs
export type IntegrationCategory =
  | 'ai_providers'
  | 'developer_tools'
  | 'automation_platforms'
  | 'productivity_tools'
  | 'cloud_storage'
  | 'document_services'
  | 'communication_platforms';

export interface IntegrationItem {
  id: string;
  name: string;
  category: IntegrationCategory;
  description: string;
  envVarName: string;
  configured: boolean;
  statusLabel: string;
  capabilities: string[];
}

export interface ApiRequestLogEntry {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  keyPrefix: string;
  statusCode: number;
  latencyMs: number;
}

// Part 13: Advanced Observability & Incident Management
export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus = 'open' | 'investigating' | 'mitigated' | 'resolved';

export interface SystemIncident {
  id: string;
  title: string;
  affectedModule: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  notes: string;
  createdAt: string;
  resolvedAt?: string;
}

// Part 15: Subscription & Monetization
export type PlanTier = 'free' | 'pro' | 'team' | 'enterprise';

export interface SubscriptionPlan {
  id: PlanTier;
  name: string;
  monthlyPriceUsd: number;
  monthlyRequestsLimit: number;
  maxAgents: number;
  maxMultiAgentWorkflows: number;
  maxWorkspaces: number;
  allowMarketplaceSelling: boolean;
  allowEnterpriseGovernance: boolean;
  features: string[];
}

export interface OrganizationSubscription {
  planId: PlanTier;
  status: 'active' | 'trialing' | 'past_due';
  trialEndsAt?: string;
  currentPeriodEnd: string;
  paymentProviderConfigured: boolean;
  stripeCustomerId?: string;
}

export interface BillingRecord {
  id: string;
  invoiceNumber: string;
  planId: PlanTier;
  amountUsd: number;
  status: 'paid' | 'free_tier' | 'pending_provider';
  description: string;
  createdAt: string;
}

