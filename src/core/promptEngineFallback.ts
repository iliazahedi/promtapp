import { analyzePromptQuality } from './promptAnalyzer';
import {
  ActivityFormDetails,
  ClarificationQuestion,
  GeneratedPromptVariant,
  ModelProfile,
  OptimizationDiagnostic,
  OptimizationGoal,
  OptimizationResult,
  OutputLanguage,
  PromptGenerationResult,
  PromptQualityTier,
  PromptSectionItem,
  PromptStrategy,
  RequestAnalysis,
  TaskActivityType,
} from './types';

function collectProvidedDetails(details?: ActivityFormDetails): string[] {
  if (!details) return [];
  const entries: [string, string | undefined][] = [
    ['Project Type', details.projectType],
    ['Language', details.programmingLanguage],
    ['Framework', details.framework],
    ['Database', details.database],
    ['Core Features', details.coreFeatures],
    ['Complexity', details.complexityLevel],
    ['Deliverable', details.expectedDeliverable],
    ['Subject', details.subject],
    ['Visual Style', details.visualStyle],
    ['Composition', details.composition],
    ['Lighting', details.lighting],
    ['Camera Angle', details.cameraAngle],
    ['Aspect Ratio', details.aspectRatio],
    ['Visual Details', details.visualDetails],
    ['Video Topic', details.videoTopic],
    ['Duration', details.duration],
    ['Scene Count', details.sceneCount],
    ['Camera Movement', details.cameraMovement],
    ['Characters & Setting', details.charactersAndSetting],
    ['Final Goal', details.finalGoal],
    ['Research Topic', details.researchTopic],
    ['Time Range', details.timeRange],
    ['Research Depth', details.researchDepth],
    ['Source Types', details.sourceTypes],
    ['Report Structure', details.reportStructure],
    ['Target Audience', details.targetAudience],
    ['Audio Type', details.audioType],
    ['Voice/Genre', details.voiceOrGenre],
    ['Mood/Tempo', details.moodAndTempo],
    ['Audio Duration', details.audioDuration],
  ];
  return entries
    .filter(([, v]) => v && v.trim().length > 0)
    .map(([k, v]) => `${k}: ${v!.trim()}`);
}

export function analyzeRequestDeterministic(params: {
  rawRequest: string;
  targetModel: ModelProfile;
  activityType: TaskActivityType;
  details?: ActivityFormDetails;
  outputLanguage: OutputLanguage;
}): RequestAnalysis {
  const { rawRequest, targetModel, activityType, details, outputLanguage } = params;
  const trimmed = rawRequest.trim();
  const detailItems = collectProvidedDetails(details);
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;

  const missing: string[] = [];
  const questions: ClarificationQuestion[] = [];
  const assumptions: string[] = [];

  if (
    (activityType === 'software_dev' || activityType === 'web_design' || activityType === 'cybersecurity') &&
    !details?.framework &&
    !/(react|next|vue|node|python|django|fastapi|express|go|rust)/i.test(trimmed)
  ) {
    missing.push('Tech stack / framework preference');
    questions.push({
      id: 'q_stack',
      question:
        outputLanguage === 'fa'
          ? 'فناوری یا فریمورک ترجیحی شما برای این پروژه چیست؟'
          : 'Which technology stack or framework do you prefer for this project?',
      whyImportant:
        outputLanguage === 'fa'
          ? 'انتخاب پشته فناوری، معماری فایل‌ها و استاندارد کد را تعیین می‌کند.'
          : 'Determines architecture, file structure, and code conventions.',
      suggestedOptions: ['TypeScript + React / Node.js', 'Next.js + PostgreSQL', 'Python + FastAPI'],
    });
    assumptions.push(
      outputLanguage === 'fa'
        ? 'در صورت عدم تعیین، معماری ماژولار TypeScript استاندارد فرض می‌شود.'
        : 'Assuming a standard modular TypeScript architecture if unspecified.'
    );
  }

  if (
    activityType === 'image_generation' &&
    !details?.aspectRatio &&
    !/(16:9|4:3|1:1|9:16|3:4|--ar)/i.test(trimmed)
  ) {
    missing.push('Aspect ratio and visual medium');
    questions.push({
      id: 'q_aspect',
      question:
        outputLanguage === 'fa'
          ? 'نسبت تصویر و سبک بصری مورد نظر چیست؟'
          : 'What aspect ratio and visual medium do you need?',
      whyImportant:
        outputLanguage === 'fa'
          ? 'ترکیب‌بندی و پارامترهای مدل تصویرساز به نسبت ابعاد وابسته است.'
          : 'Framing and model parameters depend directly on aspect ratio.',
      suggestedOptions: ['16:9 Cinematic', '1:1 Editorial Square', '3:4 Vertical Portrait'],
    });
    assumptions.push(
      outputLanguage === 'fa'
        ? 'نسبت تصویر 16:9 با نورپردازی متوازن فرض شده است.'
        : 'Defaulting to 16:9 aspect ratio with balanced lighting.'
    );
  }

  if (
    activityType === 'video_generation' &&
    !details?.cameraMovement &&
    !/(pan|dolly|orbit|static|tracking|حرکت|دوربین)/i.test(trimmed)
  ) {
    missing.push('Camera movement and clip duration');
    questions.push({
      id: 'q_camera',
      question:
        outputLanguage === 'fa'
          ? 'حرکت دوربین و مدت زمان هر صحنه چگونه باشد؟'
          : 'What camera movement and clip pacing should be used?',
      whyImportant:
        outputLanguage === 'fa'
          ? 'مدل‌های ویدئویی بدون مشخص‌کردن مسیر دوربین، حرکت ناپایدار تولید می‌کنند.'
          : 'Video models need explicit camera trajectory for temporal continuity.',
      suggestedOptions: ['Slow dolly-in (5s)', 'Aerial tracking shot (8s)', 'Static tripod close-up (5s)'],
    });
  }

  if (wordCount < 8 && questions.length === 0) {
    missing.push('Target audience and concrete deliverable criteria');
    questions.push({
      id: 'q_scope',
      question:
        outputLanguage === 'fa'
          ? 'مخاطب هدف و خروجی دقیق مورد انتظار شما چیست؟'
          : 'Who is the target audience and what exact deliverable format do you expect?',
      whyImportant:
        outputLanguage === 'fa'
          ? 'وضوح مخاطب و خروجی از تولید پاسخ‌های کلی جلوگیری می‌کند.'
          : 'Clarifying audience and deliverable prevents generic output.',
      suggestedOptions: ['Production Specification', 'Executive Summary', 'Step-by-Step Guide'],
    });
  }

  const strategies: PromptStrategy[] = ['role_based', 'instruction_based', 'constraint_based'];
  if (targetModel.category === 'coding_dev' || activityType === 'software_dev') {
    strategies.push('step_by_step_decomposition', 'self_verification', 'structured_output');
  } else if (activityType === 'research_analysis' || activityType === 'data_analysis') {
    strategies.push('explicit_reasoning_workflow', 'comparative_analysis', 'structured_output');
  } else if (targetModel.category === 'text_reasoning') {
    strategies.push('contextual', 'structured_output');
  }

  return {
    mainObjective: trimmed,
    taskCategory: activityType,
    targetModelId: targetModel.id,
    expectedOutput:
      details?.expectedDeliverable ||
      (targetModel.category === 'image_generation'
        ? 'High-craft visual composition aligned with model parameters'
        : targetModel.category === 'video_generation'
        ? 'Temporally coherent video shot specification'
        : 'Structured, verifiable, production-ready output'),
    context: detailItems.length > 0 ? detailItems.join(' | ') : 'Provided via user request',
    constraints: [
      'Avoid fabricated claims or unverified assumptions',
      `Respect ${targetModel.name} formatting conventions`,
    ],
    requirements: detailItems.length > 0 ? detailItems : ['Fulfill the core user objective accurately'],
    style: details?.visualStyle || 'Clear, structured, professional',
    tone: 'Authoritative and practical',
    technicalDetails: detailItems,
    qualityCriteria: ['Accuracy', 'Completeness', 'Model-native formatting'],
    missingInformation: missing,
    assumptions:
      assumptions.length > 0
        ? assumptions
        : [
            outputLanguage === 'fa'
              ? 'فرض بر تولید خروجی استاندارد و قابل استفاده در محیط واقعی است.'
              : 'Assuming production-ready standards where optional parameters are omitted.',
          ],
    clarificationQuestions: questions.slice(0, 3),
    recommendedStrategies: Array.from(new Set(strategies)),
    ambiguityLevel: questions.length >= 2 || wordCount < 6 ? 'high' : questions.length === 1 ? 'medium' : 'low',
  };
}

function formatSectionsForModel(
  sections: PromptSectionItem[],
  model: ModelProfile
): string {
  if (model.id === 'anthropic-claude') {
    return sections
      .map((s) => `<${s.key}>\n${s.content}\n</${s.key}>`)
      .join('\n\n');
  }
  if (model.category === 'image_generation' || model.category === 'video_generation') {
    return sections.map((s) => s.content).join('\n\n');
  }
  return sections.map((s) => `## ${s.title}\n${s.content}`).join('\n\n');
}

function buildVariantSections(params: {
  tier: 'standard' | 'precise' | 'expert';
  rawRequest: string;
  targetModel: ModelProfile;
  activityType: TaskActivityType;
  details?: ActivityFormDetails;
  outputLanguage: OutputLanguage;
  analysis: RequestAnalysis;
  clarifications?: Record<string, string>;
}): PromptSectionItem[] {
  const { tier, rawRequest, targetModel, activityType, details, outputLanguage, analysis, clarifications } = params;
  const isFa = outputLanguage === 'fa';
  const clarificationLines = clarifications
    ? Object.entries(clarifications)
        .filter(([, v]) => v && v.trim())
        .map(([k, v]) => `- ${k}: ${v.trim()}`)
    : [];
  const detailLines = collectProvidedDetails(details);

  if (targetModel.category === 'image_generation') {
    const subject = details?.subject || rawRequest.trim();
    const style = details?.visualStyle || 'editorial realism, tactile material detail';
    const lighting = details?.lighting || 'measured directional key light with natural ambient fill';
    const composition = details?.composition || 'balanced rule-of-thirds framing, clear focal depth';
    const camera = details?.cameraAngle || '35mm lens eye-level shot';
    const ar = details?.aspectRatio || '16:9';

    if (targetModel.id === 'midjourney') {
      const base = `${subject}, ${composition}, ${lighting}, ${camera}, ${style} --ar ${ar} --stylize ${
        tier === 'expert' ? '250' : tier === 'precise' ? '150' : '100'
      } --no watermark, text artifacts, blurry edges`;
      return [{ key: 'midjourney_prompt', title: 'Midjourney Prompt', content: base }];
    }
    if (targetModel.id === 'stable-diffusion') {
      return [
        {
          key: 'positive_prompt',
          title: 'Positive Prompt',
          content: `(${subject}:1.2), ${composition}, ${lighting}, ${camera}, ${style}, crisp focus, realistic textures`,
        },
        {
          key: 'negative_prompt',
          title: 'Negative Prompt',
          content: 'lowres, blurry, deformed anatomy, watermark, signature, overexposed highlights, cluttered background',
        },
      ];
    }
    return [
      {
        key: 'visual_brief',
        title: isFa ? 'پرامپت تصویر' : 'Image Prompt',
        content: `Create a high-craft image of ${subject}. Composition: ${composition}. Lighting: ${lighting}. Camera: ${camera}. Style & textures: ${style}. Aspect ratio: ${ar}.`,
      },
    ];
  }

  if (targetModel.category === 'video_generation') {
    const topic = details?.videoTopic || rawRequest.trim();
    const duration = details?.duration || '6 seconds';
    const cameraMove = details?.cameraMovement || 'smooth controlled dolly tracking forward';
    const setting = details?.charactersAndSetting || 'consistent subject identity in atmospheric environment';
    return [
      {
        key: 'shot_script',
        title: isFa ? 'توصیف حرکت و سکانس' : 'Temporal Shot Specification',
        content: `Shot (${duration}): ${cameraMove}. Subject & Setting: ${setting}. Action progression: ${topic}. Lighting & Color: ${
          details?.lighting || 'cinematic natural illumination with consistent color grading'
        }. Maintain strict temporal continuity and natural motion physics across all frames.`,
      },
    ];
  }

  const sections: PromptSectionItem[] = [
    {
      key: 'role_definition',
      title: isFa ? 'تعریف نقش (Role)' : 'Role Definition',
      content: isFa
        ? `شما یک متخصص ارشد در حوزه ${activityType.replace('_', ' ')} هستید که خروجی دقیق، ساختاریافته و قابل اجرا تولید می‌کنید.`
        : `Act as a Principal Specialist in ${activityType.replace('_', ' ')}, delivering accurate, production-ready work.`,
    },
    {
      key: 'objective',
      title: isFa ? 'هدف اصلی (Objective)' : 'Objective',
      content: rawRequest.trim(),
    },
  ];

  if (detailLines.length > 0 || clarificationLines.length > 0 || tier !== 'standard') {
    sections.push({
      key: 'context',
      title: isFa ? 'زمینه و ورودی‌ها (Context & Input)' : 'Context & Input Information',
      content: [...detailLines, ...clarificationLines, ...analysis.assumptions].join('\n'),
    });
  }

  sections.push({
    key: 'requirements',
    title: isFa ? 'الزامات اجرایی (Requirements)' : 'Requirements',
    content:
      activityType === 'software_dev' || targetModel.category === 'coding_dev'
        ? isFa
          ? '- طراحی معماری ماژولار و ساختار فایل‌های شفاف\n- اعتبارسنجی ورودی‌ها و مدیریت کامل خطا\n- ارائه تست‌های واحد و معیار پذیرش فنی'
          : '- Provide modular architecture and clear file layout\n- Include input validation and explicit error handling\n- Include unit tests and concrete acceptance checks'
        : isFa
        ? '- پوشش دقیق هدف اصلی بدون حاشیه‌پردازی\n- تفکیک اطلاعات تأییدشده از فرضیات\n- رعایت ساختار منطقی و قابل بررسی'
        : '- Address the primary objective thoroughly without filler\n- Separate verified facts from stated assumptions\n- Maintain clear, verifiable structure',
  });

  sections.push({
    key: 'constraints',
    title: isFa ? 'محدودیت‌ها (Constraints)' : 'Constraints',
    content: isFa
      ? '- از فرض‌سازی یا ارائه جزئیات ساختگی خودداری کنید.\n- اگر اطلاعاتی مبهم است، فرض منطقی خود را صریح اعلام کنید.\n- از تناقض در خروجی نهایی پرهیز کنید.'
      : '- Do not fabricate facts, APIs, or unverified metrics.\n- State assumptions explicitly when inputs are underspecified.\n- Keep output internally consistent without contradictions.',
  });

  if (tier === 'precise' || tier === 'expert') {
    sections.push({
      key: 'workflow',
      title: isFa ? 'روند اجرا (Execution Workflow)' : 'Execution Workflow',
      content: isFa
        ? '1. نیاز و محدودیت‌ها را خلاصه و تایید کنید.\n2. ساختار راه‌حل و گام‌های بررسی‌پذیر را ارائه دهید.\n3. خروجی نهایی را مطابق معیارهای کیفیت بازبینی کنید.'
        : '1. Summarize core requirements and stated assumptions.\n2. Execute the solution through verifiable milestones.\n3. Audit the deliverable against acceptance criteria before finalizing.',
    });
    sections.push({
      key: 'expected_output',
      title: isFa ? 'قالب خروجی مورد انتظار (Expected Output)' : 'Expected Output Format',
      content:
        outputLanguage === 'fa'
          ? 'خروجی را به زبان فارسی، با سرفصل‌های مشخص و قابل اجرا ارائه دهید.'
          : outputLanguage === 'bilingual'
          ? 'Provide structured output with clear headings in English and concise Persian summary.'
          : 'Deliver structured Markdown sections with concise, actionable deliverables.',
    });
  }

  if (tier === 'expert') {
    sections.push({
      key: 'validation_criteria',
      title: isFa ? 'معیارهای پذیرش و مدیریت خطا (Validation & Error Handling)' : 'Validation Criteria & Error Handling',
      content: isFa
        ? '- بررسی انطباق کامل با تمام الزامات و محدودیت‌ها\n- مشخص کردن ریسک‌ها، حالت‌های مرزی (Edge Cases) و راهکار مواجهه با خطا\n- ارائه فهرست تحویلی نهایی (Final Deliverables)'
        : '- Verify alignment against every requirement and constraint\n- Document edge cases, failure modes, and recovery paths\n- Conclude with a concise Final Deliverables checklist',
    });
  }

  return sections;
}

export function generatePromptTemplateFallback(params: {
  rawRequest: string;
  targetModel: ModelProfile;
  activityType: TaskActivityType;
  qualityTier: PromptQualityTier;
  outputLanguage: OutputLanguage;
  details?: ActivityFormDetails;
  clarifications?: Record<string, string>;
  multiVersion?: boolean;
}): PromptGenerationResult {
  const analysis = analyzeRequestDeterministic(params);
  const tiers: ('standard' | 'precise' | 'expert')[] = params.multiVersion
    ? ['standard', 'precise', 'expert']
    : [
        params.qualityTier === 'quick'
          ? 'standard'
          : params.qualityTier === 'professional'
          ? 'precise'
          : 'expert',
      ];

  const locale = params.outputLanguage === 'en' ? 'en' : 'fa';

  const variants: GeneratedPromptVariant[] = tiers.map((tier) => {
    const sections = buildVariantSections({
      tier,
      rawRequest: params.rawRequest,
      targetModel: params.targetModel,
      activityType: params.activityType,
      details: params.details,
      outputLanguage: params.outputLanguage,
      analysis,
      clarifications: params.clarifications,
    });
    const fullPrompt = formatSectionsForModel(sections, params.targetModel);
    const qualityReport = analyzePromptQuality(
      fullPrompt,
      params.targetModel,
      params.activityType,
      locale
    );
    const strategiesUsed: PromptStrategy[] =
      tier === 'standard'
        ? ['role_based', 'instruction_based']
        : tier === 'precise'
        ? ['role_based', 'contextual', 'constraint_based', 'structured_output']
        : [
            'role_based',
            'contextual',
            'step_by_step_decomposition',
            'constraint_based',
            'self_verification',
            'structured_output',
          ];

    return {
      tier,
      label:
        tier === 'standard'
          ? locale === 'fa'
            ? 'نسخه استاندارد (سریع)'
            : 'Standard (Quick)'
          : tier === 'precise'
          ? locale === 'fa'
            ? 'نسخه دقیق و حرفه‌ای'
            : 'Precise (Professional)'
          : locale === 'fa'
          ? 'نسخه تخصصی و پیشرفته'
          : 'Expert (Advanced)',
      strategiesUsed,
      fullPrompt,
      sections,
      adaptationNotes: `Formatted for ${params.targetModel.name}: ${params.targetModel.recommendedFormat}`,
      qualityReport,
    };
  });

  return {
    mode: 'template-limited',
    engineModelUsed: 'structural-template-engine',
    targetModelId: params.targetModel.id,
    analysis,
    variants,
    assumptions: analysis.assumptions,
    warnings: [
      locale === 'fa'
        ? 'خروجی در حالت محدود مبتنی بر قالب (Template Mode) تولید شده است زیرا موتور هوش مصنوعی متصل نیست یا انتخاب نشده است.'
        : 'Generated in Limited Template Mode (AI engine is not connected or template fallback was selected).',
    ],
    generatedAt: new Date().toISOString(),
  };
}

export function optimizePromptTemplateFallback(params: {
  originalPrompt: string;
  goal: OptimizationGoal;
  targetModel: ModelProfile;
  activityType: TaskActivityType;
  locale: 'fa' | 'en';
}): OptimizationResult {
  const beforeQuality = analyzePromptQuality(
    params.originalPrompt,
    params.targetModel,
    params.activityType,
    params.locale
  );

  const ambiguities: string[] = [];
  if (params.originalPrompt.trim().split(/\s+/).length < 20) {
    ambiguities.push(
      params.locale === 'fa'
        ? 'پرامپت بسیار کوتاه است و زمینه یا محدودیت‌های کافی ندارد.'
        : 'Prompt is too brief and lacks context or scope boundaries.'
    );
  }
  const missingParts: string[] = [];
  if (!/(constraint|avoid|must not|نباید|محدودیت)/i.test(params.originalPrompt)) {
    missingParts.push('Constraints / Boundaries');
  }
  if (!/(output|format|json|markdown|قالب|خروجی)/i.test(params.originalPrompt)) {
    missingParts.push('Expected Output Format');
  }

  const diagnostic: OptimizationDiagnostic = {
    ambiguities,
    contradictions: [],
    unnecessaryInfo: [],
    missingParts,
    recommendedStructure: params.targetModel.recommendedFormat,
  };

  const generated = generatePromptTemplateFallback({
    rawRequest: params.originalPrompt,
    targetModel: params.targetModel,
    activityType: params.activityType,
    qualityTier: params.goal === 'compression' ? 'quick' : 'professional',
    outputLanguage: params.locale === 'fa' ? 'fa' : 'en',
  });

  const optimizedPrompt = generated.variants[0].fullPrompt;
  const afterQuality = analyzePromptQuality(
    optimizedPrompt,
    params.targetModel,
    params.activityType,
    params.locale
  );

  return {
    mode: 'template-limited',
    engineModelUsed: 'structural-template-engine',
    originalPrompt: params.originalPrompt,
    optimizedPrompt,
    goal: params.goal,
    targetModelId: params.targetModel.id,
    diagnostic,
    beforeQuality,
    afterQuality,
    changesSummary: [
      `Restructured for ${params.targetModel.name}`,
      ...missingParts.map((m) => `Added missing section: ${m}`),
    ],
    generatedAt: new Date().toISOString(),
  };
}
