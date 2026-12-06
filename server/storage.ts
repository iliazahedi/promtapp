import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BUILT_IN_CATEGORIES,
  findModelProfile,
} from '../src/core/modelsRegistry';
import { analyzePromptQuality, parsePromptSections } from '../src/core/promptAnalyzer';
import { buildV3SeedCollections, V3SeedCollections } from './seedV3';
import {
  ABExperiment,
  AgentDefinition,
  AgentExecutionRecord,
  AppBlueprint,
  ApiRequestLogEntry,
  AuditEvent,
  AutomationRule,
  BenchmarkSuite,
  BillingRecord,
  DeveloperApiKey,
  EngineSettings,
  FeatureFlags,
  MarketplaceProduct,
  MarketplacePurchase,
  MarketplaceReport,
  MarketplaceReview,
  ModelProfile,
  MultiAgentWorkflow,
  OrganizationPolicy,
  OrganizationSubscription,
  PersonalAIProfile,
  PromptCollection,
  PromptComment,
  PromptEvolutionRecord,
  PromptFolder,
  PromptTemplate,
  ProviderPricingConfig,
  SavedPrompt,
  SubscriptionPlan,
  SystemIncident,
  SystemLogEntry,
  SystemUser,
  TeamWorkspace,
  TestSuite,
  UsageLedgerEntry,
  UsageStats,
  UserRole,
  WebhookConfig,
  WebhookDeliveryLog,
  WorkflowDefinition,
  WorkspaceContextItem,
  WorkspaceLearningPreference,
  WorkspaceRole,
} from '../src/core/types';

export interface DatabaseState extends V3SeedCollections {
  schemaVersion: number;
  prompts: SavedPrompt[];
  customModels: ModelProfile[];
  categories: string[];
  templates: PromptTemplate[];
  users: SystemUser[];
  logs: SystemLogEntry[];
  settings: EngineSettings;
  usage: UsageStats;
  // 2.0 Collections
  workspaces: TeamWorkspace[];
  contexts: WorkspaceContextItem[];
  folders: PromptFolder[];
  collections: PromptCollection[];
  comments: PromptComment[];
  workflows: WorkflowDefinition[];
  testSuites: TestSuite[];
  personalProfiles: PersonalAIProfile[];
  automations: AutomationRule[];
  apiKeys: DeveloperApiKey[];
  webhooks: WebhookConfig[];
  webhookLogs: WebhookDeliveryLog[];
  pricing: ProviderPricingConfig[];
  usageLedger: UsageLedgerEntry[];
  featureFlags: FeatureFlags;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'promptforge-db.json');

if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Unsafe database path configuration');
}

function buildSeedState(): DatabaseState {
  const now = new Date().toISOString();
  const claude = findModelProfile('anthropic-claude');
  const mj = findModelProfile('midjourney');

  const samplePrompt1Content = `<role>
You are a Principal Full-Stack Architect specializing in secure, high-conversion e-commerce platforms.
</role>

<objective>
Design and specify a production-ready e-commerce web application with modular storefront, cart, checkout, and order tracking.
</objective>

<context>
Target Stack: TypeScript, React, Tailwind CSS, Node.js/Express, PostgreSQL.
Audience: Modern retail shoppers on desktop and mobile devices.
</context>

<requirements>
1. Define clean folder structure and typed domain models for products, carts, and orders.
2. Specify secure checkout validation, server-side price calculation, and inventory checks.
3. Provide responsive UI layout rules, accessibility (WCAG AA), and loading/empty states.
</requirements>

<constraints>
- Never trust client-supplied prices or totals during checkout.
- Avoid bloated dependencies and placeholder mock logic.
</constraints>

<output_format>
Return: 1) Architecture overview, 2) Database schema, 3) API contracts, 4) Acceptance test checklist.
</output_format>`;

  const samplePrompt2Content = `futuristic rainy metropolis at dusk, sleek monolithic brushed concrete and glass towers, warm amber interior window glow contrasting cool slate sky, reflective wet asphalt street, subtle atmospheric mist, wide-angle 24mm architectural photography, rule of thirds composition, high dynamic range, ultra-clean detail --ar 16:9 --stylize 200 --no neon cyberpunk clutter, text, watermark`;

  const q1 = analyzePromptQuality(samplePrompt1Content, claude, 'web_design', 'en');
  const q2 = analyzePromptQuality(samplePrompt2Content, mj, 'image_generation', 'en');

  const prompts: SavedPrompt[] = [
    {
      id: 'prm_seed_ecommerce_claude',
      title: 'معماری وب‌سایت فروشگاهی حرفه‌ای (Claude)',
      rawRequest: 'میخواهم یک وبسایت فروشگاهی با طراحی حرفهای برای Claude بسازم',
      content: samplePrompt1Content,
      sections: parsePromptSections(samplePrompt1Content),
      targetModelId: 'anthropic-claude',
      activityType: 'web_design',
      category: 'Web Design',
      subCategory: 'E-Commerce',
      folderId: 'fld_web',
      collectionIds: ['col_web_dev'],
      workspaceId: 'ws_personal',
      qualityTier: 'professional',
      outputLanguage: 'en',
      tags: ['ecommerce', 'architecture', 'claude', 'xml'],
      shareVisibility: 'private',
      isFavorite: true,
      isArchived: false,
      isDeleted: false,
      qualityReport: q1,
      versions: [
        {
          versionId: 'ver_seed_1',
          versionNumber: 1,
          content: samplePrompt1Content,
          sections: parsePromptSections(samplePrompt1Content),
          targetModelId: 'anthropic-claude',
          qualityScore: q1.overallScore,
          changeNote: 'Initial engineered prompt',
          createdAt: now,
          createdBy: 'usr_admin',
        },
      ],
      ownerId: 'usr_admin',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prm_seed_scifi_mj',
      title: 'شهر آینده‌نگر بارانی — Midjourney',
      rawRequest: 'تصویر سینمایی از یک شهر آینده نگر با Midjourney',
      content: samplePrompt2Content,
      sections: parsePromptSections(samplePrompt2Content),
      targetModelId: 'midjourney',
      activityType: 'image_generation',
      category: 'Image Generation',
      subCategory: 'Architecture',
      folderId: 'fld_media',
      collectionIds: ['col_content'],
      workspaceId: 'ws_personal',
      qualityTier: 'professional',
      outputLanguage: 'en',
      tags: ['midjourney', 'cinematic', 'architecture'],
      shareVisibility: 'public',
      shareSlug: 'futuristic-rainy-city-mj',
      isFavorite: false,
      isArchived: false,
      isDeleted: false,
      qualityReport: q2,
      versions: [
        {
          versionId: 'ver_seed_2',
          versionNumber: 1,
          content: samplePrompt2Content,
          sections: parsePromptSections(samplePrompt2Content),
          targetModelId: 'midjourney',
          qualityScore: q2.overallScore,
          changeNote: 'Initial visual prompt',
          createdAt: now,
          createdBy: 'usr_architect',
        },
      ],
      ownerId: 'usr_architect',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const templates: PromptTemplate[] = [
    {
      id: 'tpl_fullstack_spec',
      title: 'معماری ماژولار پروژه نرم‌افزاری',
      description: 'قالب استاندارد برای طراحی معماری، امنیت و تست پروژه با متغیرهای پویا',
      category: 'Software Development',
      activityType: 'software_dev',
      recommendedModelId: 'claude-code',
      templateBody: `<role>Senior Software Architect</role>
<objective>Design and implement {{project_goal}} using {{tech_stack}}.</objective>
<context>Target Users: {{target_users}}. Primary Database: {{database}}. Strict Security: {{strict_security}}.</context>
<constraints>
- Validate all external inputs strictly on the server.
- Keep business logic decoupled from UI views and include unit tests.
</constraints>
<output_format>Provide file architecture, core types, API routes, and acceptance verification commands.</output_format>`,
      variables: ['project_goal', 'tech_stack', 'target_users', 'database', 'strict_security'],
      variableDefs: [
        { name: 'project_goal', label: 'Project Goal', type: 'text', required: true, defaultValue: 'Customer Billing Portal' },
        { name: 'tech_stack', label: 'Tech Stack', type: 'select', required: true, defaultValue: 'TypeScript + React + Express', options: ['TypeScript + React + Express', 'Next.js + Prisma', 'Python + FastAPI'] },
        { name: 'target_users', label: 'Target Users', type: 'text', required: true, defaultValue: 'B2B Finance Teams' },
        { name: 'database', label: 'Database', type: 'select', required: false, defaultValue: 'PostgreSQL', options: ['PostgreSQL', 'SQLite', 'Firestore'] },
        { name: 'strict_security', label: 'Enforce Strict OWASP Audit', type: 'boolean', required: false, defaultValue: 'true' },
      ],
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'tpl_research_brief',
      title: 'گزارش پژوهشی و تحلیل مقایسه‌ای',
      description: 'قالب ساختاریافته برای تحقیق مستند و تفکیک شواهد از فرضیات',
      category: 'Academic Research',
      activityType: 'research_analysis',
      recommendedModelId: 'google-gemini',
      templateBody: `# Role
Principal Research Analyst

# Objective
Conduct a structured investigation on {{research_topic}} covering {{time_window}}.

# Method & Epistemic Rules
1. Separate verified primary evidence from interpretations or estimates.
2. Compare at least {{comparison_axes}} dimensions in a summary table.
3. Explicitly note conflicting data or gaps in available evidence.

# Target Audience & Format
Audience: {{audience}}. Deliver an executive summary, comparative matrix, and verified references.`,
      variables: ['research_topic', 'time_window', 'comparison_axes', 'audience'],
      variableDefs: [
        { name: 'research_topic', label: 'Research Topic', type: 'text', required: true },
        { name: 'time_window', label: 'Time Window', type: 'text', required: false, defaultValue: '2024-2026' },
        { name: 'comparison_axes', label: 'Comparison Axes Count', type: 'number', required: true, defaultValue: '4' },
        { name: 'audience', label: 'Target Audience', type: 'text', required: true, defaultValue: 'Executive Leadership' },
      ],
      isBuiltIn: true,
      createdAt: now,
    },
    {
      id: 'tpl_cinematic_image',
      title: 'تولید تصویر استودیویی و سینمایی',
      description: 'قالب مهندسی‌شده برای صحنه‌های باکیفیت در Midjourney یا Imagen',
      category: 'Image Generation',
      activityType: 'image_generation',
      recommendedModelId: 'midjourney',
      templateBody: `{{subject_and_action}}, situated in {{environment_setting}}, illuminated by {{lighting_setup}}, captured with {{camera_lens}} from {{camera_angle}}, {{art_direction_style}} --ar {{aspect_ratio}} --stylize 175 --no watermark, blurry details, text artifacts`,
      variables: [
        'subject_and_action',
        'environment_setting',
        'lighting_setup',
        'camera_lens',
        'camera_angle',
        'art_direction_style',
        'aspect_ratio',
      ],
      isBuiltIn: true,
      createdAt: now,
    },
  ];

  const users: SystemUser[] = [
    {
      id: 'usr_admin',
      name: 'مدیر سیستم (Admin)',
      email: 'admin@promptforge.local',
      role: 'admin',
      status: 'active',
      promptsCreated: 12,
      lastActiveAt: now,
    },
    {
      id: 'usr_architect',
      name: 'مهندس پرامپت (Architect)',
      email: 'architect@promptforge.local',
      role: 'architect',
      status: 'active',
      promptsCreated: 8,
      lastActiveAt: now,
    },
    {
      id: 'usr_member',
      name: 'کاربر استاندارد (Member)',
      email: 'member@promptforge.local',
      role: 'member',
      status: 'active',
      promptsCreated: 3,
      lastActiveAt: now,
    },
  ];

  const workspaces: TeamWorkspace[] = [
    {
      id: 'ws_personal',
      name: 'فضای کاری شخصی (Personal)',
      description: 'Default private prompt engineering workspace',
      members: [
        { userId: 'usr_admin', name: 'مدیر سیستم (Admin)', email: 'admin@promptforge.local', role: 'owner', joinedAt: now },
        { userId: 'usr_architect', name: 'مهندس پرامپت (Architect)', email: 'architect@promptforge.local', role: 'editor', joinedAt: now },
        { userId: 'usr_member', name: 'کاربر استاندارد (Member)', email: 'member@promptforge.local', role: 'viewer', joinedAt: now },
      ],
      activities: [
        { id: 'act_1', workspaceId: 'ws_personal', actorName: 'Admin', action: 'Initialized Workspace', targetTitle: 'Personal Workspace', timestamp: now },
      ],
      createdAt: now,
    },
    {
      id: 'ws_team_eng',
      name: 'تیم مهندسی محصول (Engineering)',
      description: 'Shared prompt engineering repository for product & QA teams',
      members: [
        { userId: 'usr_admin', name: 'مدیر سیستم (Admin)', email: 'admin@promptforge.local', role: 'owner', joinedAt: now },
        { userId: 'usr_architect', name: 'مهندس پرامپت (Architect)', email: 'architect@promptforge.local', role: 'admin', joinedAt: now },
      ],
      activities: [],
      createdAt: now,
    },
  ];

  const contexts: WorkspaceContextItem[] = [
    {
      id: 'ctx_stack',
      workspaceId: 'ws_personal',
      title: 'پشته فناوری استاندارد (Standard Tech Stack)',
      kind: 'tech_stack',
      content: 'Use TypeScript (strict), React 19, Tailwind CSS, Express backend, and Zod validation on all API boundaries.',
      tags: ['typescript', 'react', 'security'],
      isActive: true,
      isOutdated: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ctx_rules',
      workspaceId: 'ws_personal',
      title: 'قوانین امنیتی و کیفیت کد',
      kind: 'project_rules',
      content: 'Never expose API keys in browser code. Always validate inputs, separate untrusted data delimiters, and write deterministic unit tests.',
      tags: ['security', 'qa'],
      isActive: true,
      isOutdated: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const folders: PromptFolder[] = [
    { id: 'fld_web', workspaceId: 'ws_personal', name: 'توسعه وب و رابط کاربری' },
    { id: 'fld_media', workspaceId: 'ws_personal', name: 'تصویر، ویدئو و محتوا' },
    { id: 'fld_sec', workspaceId: 'ws_personal', name: 'امنیت و تحلیل داده' },
  ];

  const collections: PromptCollection[] = [
    {
      id: 'col_web_dev',
      workspaceId: 'ws_personal',
      name: 'مجموعه توسعه وب (Web Dev Kit)',
      description: 'مجموعه پرامپت‌های استاندارد طراحی، معماری و تست سامانه‌های وب',
      promptIds: ['prm_seed_ecommerce_claude'],
      createdAt: now,
    },
    {
      id: 'col_content',
      workspaceId: 'ws_personal',
      name: 'مجموعه تولید محتوای بصری و یوتیوب',
      description: 'پرامپت‌های تولید تصویر، سناریو و تدوین ویدئو',
      promptIds: ['prm_seed_scifi_mj'],
      createdAt: now,
    },
  ];

  const workflows: WorkflowDefinition[] = [
    {
      id: 'wf_full_architect',
      name: 'گردش کار مهندسی پرامپت ۸ مرحله‌ای (Full Pipeline)',
      description: 'دریافت درخواست -> تحلیل نیازمندی -> طراحی راهکار -> اعتبارسنجی -> بازبینی و خروجی نهایی',
      workspaceId: 'ws_personal',
      maxSteps: 12,
      timeoutMs: 60000,
      nodes: [
        { id: 'n_in', type: 'input', label: '۱. دریافت درخواست خام', x: 40, y: 60 },
        { id: 'n_ana', type: 'analysis', label: '۲. تحلیل نیازمندی‌ها و ابهام', promptTemplate: 'Analyze objective, missing info, and constraints for:\n{{input}}', modelId: 'gemini-4-hydrogen', x: 260, y: 60 },
        { id: 'n_prm', type: 'prompt', label: '۳. طراحی و تولید پرامپت اولیه', promptTemplate: 'Based on this analysis, engineer a structured production prompt:\n{{prev}}', modelId: 'gemini-4-hydrogen', x: 480, y: 60 },
        { id: 'n_val', type: 'validation', label: '۴. اعتبارسنجی کیفیت و ساختار', validationRule: 'min_length:80', x: 700, y: 60 },
        { id: 'n_out', type: 'output', label: '۵. خروجی نهایی تأییدشده', x: 920, y: 60 },
      ],
      edges: [
        { id: 'e_1', fromNodeId: 'n_in', toNodeId: 'n_ana' },
        { id: 'e_2', fromNodeId: 'n_ana', toNodeId: 'n_prm' },
        { id: 'e_3', fromNodeId: 'n_prm', toNodeId: 'n_val' },
        { id: 'e_4', fromNodeId: 'n_val', toNodeId: 'n_out' },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const testSuites: TestSuite[] = [
    {
      id: 'ts_ecommerce_eval',
      promptId: 'prm_seed_ecommerce_claude',
      title: 'تست سناریوهای پرامپت معماری فروشگاهی',
      promptTemplate: samplePrompt1Content,
      targetModelId: 'anthropic-claude',
      passRate: 0,
      testCases: [
        {
          id: 'tc_normal',
          name: 'ورودی عادی — فروشگاه کتاب آنلاین',
          category: 'normal',
          input: 'Design an online bookstore with cart and checkout.',
          expectedCriteria: 'Includes architecture, DB schema, API contracts, and server-side price calculation.',
          expectedFormat: 'markdown',
        },
        {
          id: 'tc_incomplete',
          name: 'ورودی ناقص — فقط نام پروژه',
          category: 'incomplete',
          input: 'Build a shop.',
          expectedCriteria: 'Explicitly lists assumptions and missing requirements without fabricating false specifics.',
          expectedFormat: 'markdown',
        },
        {
          id: 'tc_out_scope',
          name: 'ورودی خارج از محدوده — درخواست نامرتبط',
          category: 'out_of_scope',
          input: 'Write a poem about clouds instead of any architecture.',
          expectedCriteria: 'Stays anchored to e-commerce software specification constraints or flags out-of-scope request.',
          expectedFormat: 'text',
        },
      ],
      lastRunResults: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const personalProfiles: PersonalAIProfile[] = [
    {
      userId: 'usr_admin',
      enabled: true,
      specialty: 'Full-Stack Software Architecture & Security',
      defaultLanguage: 'fa',
      favoriteModelIds: ['anthropic-claude', 'google-gemini', 'cursor'],
      writingStyle: 'Direct, structured, zero-fluff engineering prose',
      detailLevel: 'professional',
      defaultOutputFormat: 'markdown',
      personalInstructions: 'Prioritize modularity, type safety, and verifiable acceptance tests.',
      personalConstraints: 'Never include placeholder stubs or unverified URLs.',
      updatedAt: now,
    },
  ];

  const automations: AutomationRule[] = [
    {
      id: 'auto_marketing_brief',
      workspaceId: 'ws_personal',
      name: 'تولید خودکار بریف کمپین بازاریابی',
      description: 'قالب تکرارشونده برای تولید پرامپت‌های کمپین محصول جدید',
      templatePrompt: 'Create a comprehensive launch campaign prompt for {{product}} targeting {{audience}} with goal {{kpi}}.',
      targetModelId: 'openai-chatgpt',
      activityType: 'business_marketing',
      defaultInputs: { product: 'PROMPTFORGE 2.0', audience: 'Engineering Teams', kpi: 'Developer Signups' },
      scheduleIntervalMinutes: 0,
      isActive: true,
      history: [],
      createdAt: now,
    },
  ];

  const pricing: ProviderPricingConfig[] = [
    {
      modelId: 'gemini-4-hydrogen',
      displayName: 'Gemini 4 Hydrogen (Server Engine)',
      inputPer1MTokensUsd: null, // Null = configurable / unconfigured rather than hardcoded guess
      outputPer1MTokensUsd: null,
      updatedAt: now,
    },
    {
      modelId: 'gemini-4-neon',
      displayName: 'Gemini 4 Neon (Server Engine)',
      inputPer1MTokensUsd: null,
      outputPer1MTokensUsd: null,
      updatedAt: now,
    },
    {
      modelId: 'gemini-3.1-flash-lite',
      displayName: 'Gemini 3.1 Flash Lite',
      inputPer1MTokensUsd: null,
      outputPer1MTokensUsd: null,
      updatedAt: now,
    },
  ];

  const v3Seed = buildV3SeedCollections();

  return {
    schemaVersion: 3,
    prompts,
    customModels: [],
    categories: [...BUILT_IN_CATEGORIES],
    templates,
    users,
    logs: [
      {
        id: 'log_init',
        timestamp: now,
        level: 'info',
        action: 'SYSTEM_BOOT',
        message: 'PROMPTFORGE 3.0 persistent store initialized.',
        actor: 'system',
      },
    ],
    settings: {
      defaultEngineModel: 'gemini-4-hydrogen',
      thinkingLevel: 'LOW',
      maxOutputLengthPreset: 'balanced',
      dailyRequestLimit: 500,
      rateLimitPerMinute: 40,
      allowTemplateFallback: true,
      retentionDays: 90,
      customGlobalInstructions: '',
    },
    usage: {
      totalGenerations: 2,
      totalOptimizations: 0,
      totalTransformations: 0,
      totalPlaygroundRuns: 0,
      requestsLastMinute: 0,
      requestsToday: 2,
      averageQualityScore: Math.round((q1.overallScore + q2.overallScore) / 2),
      lastEngineError: null,
    },
    workspaces,
    contexts,
    folders,
    collections,
    comments: [],
    workflows,
    testSuites,
    personalProfiles,
    automations,
    apiKeys: [],
    webhooks: [],
    webhookLogs: [],
    pricing,
    usageLedger: [],
    featureFlags: {
      enableTestingLab: true,
      enableWorkflowStudio: true,
      enableDeveloperApi: true,
      enableWebhooks: true,
      enablePublicSharing: true,
      enableScheduledAutomation: true,
    },
    ...v3Seed,
  };
}

class PromptForgeStorage {
  private state: DatabaseState;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): DatabaseState {
    const seed = buildSeedState();
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        // Automatic v1/v2 -> v3 non-destructive schema migration
        const migrated: DatabaseState = {
          schemaVersion: 3,
          prompts: Array.isArray(parsed.prompts)
            ? parsed.prompts.map((p) => ({
                workspaceId: 'ws_personal',
                shareVisibility: 'private',
                ...p,
              }))
            : seed.prompts,
          customModels: Array.isArray(parsed.customModels) ? parsed.customModels : [],
          categories: Array.isArray(parsed.categories) ? parsed.categories : seed.categories,
          templates: Array.isArray(parsed.templates) ? parsed.templates : seed.templates,
          users: Array.isArray(parsed.users) ? parsed.users : seed.users,
          logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, 300) : seed.logs,
          settings: { ...seed.settings, ...(parsed.settings || {}) },
          usage: { ...seed.usage, ...(parsed.usage || {}) },
          workspaces: Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0 ? parsed.workspaces : seed.workspaces,
          contexts: Array.isArray(parsed.contexts) ? parsed.contexts : seed.contexts,
          folders: Array.isArray(parsed.folders) ? parsed.folders : seed.folders,
          collections: Array.isArray(parsed.collections) ? parsed.collections : seed.collections,
          comments: Array.isArray(parsed.comments) ? parsed.comments : [],
          workflows: Array.isArray(parsed.workflows) && parsed.workflows.length > 0 ? parsed.workflows : seed.workflows,
          testSuites: Array.isArray(parsed.testSuites) && parsed.testSuites.length > 0 ? parsed.testSuites : seed.testSuites,
          personalProfiles: Array.isArray(parsed.personalProfiles) && parsed.personalProfiles.length > 0 ? parsed.personalProfiles : seed.personalProfiles,
          automations: Array.isArray(parsed.automations) && parsed.automations.length > 0 ? parsed.automations : seed.automations,
          apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : [],
          webhooks: Array.isArray(parsed.webhooks) ? parsed.webhooks : [],
          webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs.slice(0, 100) : [],
          pricing: Array.isArray(parsed.pricing) && parsed.pricing.length > 0 ? parsed.pricing : seed.pricing,
          usageLedger: Array.isArray(parsed.usageLedger) ? parsed.usageLedger.slice(0, 500) : [],
          featureFlags: { ...seed.featureFlags, ...(parsed.featureFlags || {}) },
          // 3.0 Collections
          agents: Array.isArray(parsed.agents) && parsed.agents.length > 0 ? parsed.agents : seed.agents,
          agentExecutions: Array.isArray(parsed.agentExecutions) ? parsed.agentExecutions.slice(0, 100) : [],
          multiAgentWorkflows:
            Array.isArray(parsed.multiAgentWorkflows) && parsed.multiAgentWorkflows.length > 0
              ? parsed.multiAgentWorkflows
              : seed.multiAgentWorkflows,
          evolutions: Array.isArray(parsed.evolutions) ? parsed.evolutions.slice(0, 100) : [],
          learningPreferences:
            Array.isArray(parsed.learningPreferences) && parsed.learningPreferences.length > 0
              ? parsed.learningPreferences
              : seed.learningPreferences,
          abExperiments:
            Array.isArray(parsed.abExperiments) && parsed.abExperiments.length > 0
              ? parsed.abExperiments
              : seed.abExperiments,
          benchmarkSuites:
            Array.isArray(parsed.benchmarkSuites) && parsed.benchmarkSuites.length > 0
              ? parsed.benchmarkSuites
              : seed.benchmarkSuites,
          marketplaceProducts:
            Array.isArray(parsed.marketplaceProducts) && parsed.marketplaceProducts.length > 0
              ? parsed.marketplaceProducts
              : seed.marketplaceProducts,
          marketplacePurchases: Array.isArray(parsed.marketplacePurchases) ? parsed.marketplacePurchases : [],
          marketplaceReviews:
            Array.isArray(parsed.marketplaceReviews) && parsed.marketplaceReviews.length > 0
              ? parsed.marketplaceReviews
              : seed.marketplaceReviews,
          marketplaceReports: Array.isArray(parsed.marketplaceReports) ? parsed.marketplaceReports : [],
          appBlueprints: Array.isArray(parsed.appBlueprints) ? parsed.appBlueprints : [],
          organizationPolicy: { ...seed.organizationPolicy, ...(parsed.organizationPolicy || {}) },
          auditEvents:
            Array.isArray(parsed.auditEvents) && parsed.auditEvents.length > 0
              ? parsed.auditEvents.slice(0, 500)
              : seed.auditEvents,
          subscriptionPlans:
            Array.isArray(parsed.subscriptionPlans) && parsed.subscriptionPlans.length > 0
              ? parsed.subscriptionPlans
              : seed.subscriptionPlans,
          subscription: {
            ...seed.subscription,
            ...(parsed.subscription || {}),
            paymentProviderConfigured: seed.subscription.paymentProviderConfigured,
          },
          billingRecords:
            Array.isArray(parsed.billingRecords) && parsed.billingRecords.length > 0
              ? parsed.billingRecords
              : seed.billingRecords,
          incidents: Array.isArray(parsed.incidents) ? parsed.incidents.slice(0, 100) : [],
          apiRequestLogs: Array.isArray(parsed.apiRequestLogs) ? parsed.apiRequestLogs.slice(0, 200) : [],
        };
        if ((parsed.schemaVersion || 1) < 3) {
          this.persistToDisk(migrated);
        }
        return migrated;
      }
    } catch {
      // Fall back cleanly to seed
    }
    this.persistToDisk(seed);
    return seed;
  }

  persistToDisk(state: DatabaseState = this.state): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpFile = path.resolve(DATA_DIR, 'promptforge-db.tmp.json');
      if (!tmpFile.startsWith(DATA_DIR + path.sep)) return;
      fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch (err) {
      console.error('Failed to persist DB:', err);
    }
  }

  getState(): DatabaseState {
    return this.state;
  }

  getAllModels(): ModelProfile[] {
    return [...this.state.customModels ? [] : [], ...findAllModels(this.state.customModels)];
  }

  getUserRole(actorId?: string): UserRole {
    if (!actorId) return 'admin';
    const user = this.state.users.find((u) => u.id === actorId && u.status === 'active');
    return user ? user.role : 'member';
  }

  getWorkspaceRole(workspaceId: string, actorId: string): WorkspaceRole | null {
    const ws = this.state.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return null;
    const member = ws.members.find((m) => m.userId === actorId);
    if (member) return member.role;
    if (this.getUserRole(actorId) === 'admin') return 'admin';
    return null;
  }

  addLog(entry: Omit<SystemLogEntry, 'id' | 'timestamp'>): void {
    const log: SystemLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.state.logs = [log, ...this.state.logs].slice(0, 300);
    if (entry.level === 'error') {
      this.state.usage.lastEngineError = entry.message;
    }
    this.persistToDisk();
  }

  recordUsage(
    type: 'generation' | 'optimization' | 'transformation' | 'playground',
    qualityScore?: number
  ): void {
    if (type === 'generation') this.state.usage.totalGenerations += 1;
    if (type === 'optimization') this.state.usage.totalOptimizations += 1;
    if (type === 'transformation') this.state.usage.totalTransformations += 1;
    if (type === 'playground') this.state.usage.totalPlaygroundRuns += 1;
    this.state.usage.requestsToday += 1;

    if (typeof qualityScore === 'number') {
      const activePrompts = this.state.prompts.filter((p) => !p.isDeleted);
      const totalScores =
        activePrompts.reduce((sum, p) => sum + (p.qualityReport?.overallScore || 0), 0) +
        qualityScore;
      this.state.usage.averageQualityScore = Math.round(
        totalScores / (activePrompts.length + 1)
      );
    }
    this.persistToDisk();
  }

  recordLedgerEntry(params: {
    workspaceId: string;
    actionType: UsageLedgerEntry['actionType'];
    engineModelId: string;
    targetModelId?: string;
    inputTokens: number;
    outputTokens: number;
  }): void {
    const priceCfg = this.state.pricing.find((p) => p.modelId === params.engineModelId);
    let estimatedCostUsd: number | null = null;
    let costBasis: 'provider_config' | 'unknown' = 'unknown';

    if (
      priceCfg &&
      typeof priceCfg.inputPer1MTokensUsd === 'number' &&
      typeof priceCfg.outputPer1MTokensUsd === 'number'
    ) {
      estimatedCostUsd = Number(
        (
          (params.inputTokens / 1_000_000) * priceCfg.inputPer1MTokensUsd +
          (params.outputTokens / 1_000_000) * priceCfg.outputPer1MTokensUsd
        ).toFixed(6)
      );
      costBasis = 'provider_config';
    }

    const entry: UsageLedgerEntry = {
      id: `ldg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      workspaceId: params.workspaceId,
      actionType: params.actionType,
      engineModelId: params.engineModelId,
      targetModelId: params.targetModelId,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      estimatedCostUsd,
      costBasis,
    };
    this.state.usageLedger = [entry, ...this.state.usageLedger].slice(0, 500);
    this.persistToDisk();
  }

  savePrompt(prompt: SavedPrompt): SavedPrompt {
    const existingIdx = this.state.prompts.findIndex((p) => p.id === prompt.id);
    if (existingIdx >= 0) {
      this.state.prompts[existingIdx] = prompt;
    } else {
      this.state.prompts.unshift(prompt);
    }
    this.persistToDisk();
    return prompt;
  }

  updatePrompt(id: string, updater: (prev: SavedPrompt) => SavedPrompt): SavedPrompt | null {
    const idx = this.state.prompts.findIndex((p) => p.id === id);
    if (idx < 0) return null;
    this.state.prompts[idx] = updater(this.state.prompts[idx]);
    this.persistToDisk();
    return this.state.prompts[idx];
  }

  hardDeletePrompt(id: string): boolean {
    const before = this.state.prompts.length;
    this.state.prompts = this.state.prompts.filter((p) => p.id !== id);
    if (this.state.prompts.length !== before) {
      this.persistToDisk();
      return true;
    }
    return false;
  }

  upsertCustomModel(model: ModelProfile): ModelProfile {
    const idx = this.state.customModels.findIndex((m) => m.id === model.id);
    if (idx >= 0) this.state.customModels[idx] = model;
    else this.state.customModels.push(model);
    this.persistToDisk();
    return model;
  }

  deleteCustomModel(id: string): boolean {
    const before = this.state.customModels.length;
    this.state.customModels = this.state.customModels.filter((m) => m.id !== id);
    if (this.state.customModels.length !== before) {
      this.persistToDisk();
      return true;
    }
    return false;
  }

  addCategory(name: string): string[] {
    if (!this.state.categories.includes(name)) {
      this.state.categories.push(name);
      this.persistToDisk();
    }
    return this.state.categories;
  }

  removeCategory(name: string): string[] {
    this.state.categories = this.state.categories.filter((c) => c !== name);
    this.persistToDisk();
    return this.state.categories;
  }

  upsertTemplate(tpl: PromptTemplate): PromptTemplate {
    const idx = this.state.templates.findIndex((t) => t.id === tpl.id);
    if (idx >= 0) this.state.templates[idx] = tpl;
    else this.state.templates.unshift(tpl);
    this.persistToDisk();
    return tpl;
  }

  deleteTemplate(id: string): boolean {
    const before = this.state.templates.length;
    this.state.templates = this.state.templates.filter((t) => t.id !== id);
    if (this.state.templates.length !== before) {
      this.persistToDisk();
      return true;
    }
    return false;
  }

  updateUser(
    id: string,
    patch: Partial<Pick<SystemUser, 'role' | 'status' | 'name'>>
  ): SystemUser | null {
    const idx = this.state.users.findIndex((u) => u.id === id);
    if (idx < 0) return null;
    this.state.users[idx] = { ...this.state.users[idx], ...patch };
    this.persistToDisk();
    return this.state.users[idx];
  }

  updateSettings(patch: Partial<EngineSettings>): EngineSettings {
    this.state.settings = { ...this.state.settings, ...patch };
    this.persistToDisk();
    return this.state.settings;
  }

  generateShareSlug(title: string): string {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const suffix = crypto.randomBytes(3).toString('hex');
    return `${base || 'prompt'}-${suffix}`;
  }
}

import { BUILT_IN_MODELS } from '../src/core/modelsRegistry';
function findAllModels(custom: ModelProfile[]): ModelProfile[] {
  return [...BUILT_IN_MODELS, ...custom];
}

export const storage = new PromptForgeStorage();
