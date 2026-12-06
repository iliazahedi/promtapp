import { runPromptSecurityAudit } from './debuggerAndSecurity';
import {
  ModelProfile,
  PromptReadinessIndex,
  PromptStrategy,
  Quality3CriterionScore,
  TaskActivityType,
  UILocale,
} from './types';

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * PROMPTFORGE 3.0 Quality Intelligence Engine
 * Computes 8 independent structural & risk criteria + Prompt Readiness Index.
 * Explicitly separates structural heuristic inspection from live runtime execution tests.
 */
export function analyzePromptQuality3(
  promptText: string,
  targetModel: ModelProfile,
  activityType: TaskActivityType,
  locale: UILocale = 'fa'
): PromptReadinessIndex {
  const isFa = locale === 'fa';
  const text = (promptText || '').trim();
  const len = text.length;

  // 1. Clarity
  let clarity = 36;
  if (len >= 80) clarity += 20;
  if (len >= 220) clarity += 15;
  if (/\b(you are|role|objective|goal|task|نقش|هدف|ماموریت)\b/i.test(text)) clarity += 16;
  const vagueMatch = /(something good|make it nice|etc\.?|whatever|یک چیز خوب|هر طور صلاح|وغیره)/i.test(text);
  if (vagueMatch) clarity -= 24;
  else clarity += 10;
  clarity = clampScore(clarity);

  // 2. Context
  let context = 25;
  if (/\b(context|background|audience|environment|stack|user|زمینه|مخاطب|بستر|کاربر)\b/i.test(text)) {
    context += 35;
  }
  if (/\b(tech|typescript|react|python|api|database|market|tone|audience|فناوری|پایگاه|مخاطب)\b/i.test(text)) {
    context += 22;
  }
  if (len > 300) context += 15;
  context = clampScore(context);

  // 3. Structure
  let structure = 25;
  const hasXml = /<[a-z_]+>[\s\S]*<\/[a-z_]+>/i.test(text);
  const hasMdHeadings = /(^|\n)#{1,3}\s+/m.test(text);
  const hasLists = /(^|\n)\s*(\d+\.|-|\*)\s+/m.test(text);
  if (hasXml) structure += 40;
  if (hasMdHeadings) structure += 35;
  if (hasLists) structure += 22;
  if (len > 1800 && !hasXml && !hasMdHeadings && !hasLists) structure -= 20;
  structure = clampScore(structure);

  // 4. Model Compatibility
  let modelComp = 48;
  const isClaude = targetModel.id.includes('claude');
  const isVisual = targetModel.category === 'image_generation' || targetModel.category === 'video_generation';
  if (isClaude && hasXml) modelComp += 42;
  else if (isClaude && hasMdHeadings) modelComp += 24;
  else if (isVisual) {
    if (/(--ar|--stylize|--no|aspect|lighting|camera|lens|composition|نور|زاویه|کادر)/i.test(text)) {
      modelComp += 42;
    } else {
      modelComp -= 12;
    }
  } else {
    if (hasMdHeadings || hasLists || hasXml) modelComp += 32;
    if (targetModel.category === 'coding_dev' && /(test|verify|file|schema|تست|ساختار)/i.test(text)) {
      modelComp += 15;
    }
  }
  modelComp = clampScore(modelComp);

  // 5. Constraint Coverage
  let constraints = 22;
  if (/\b(constraints|rules|boundaries|must not|never|avoid|limit|محدودیت|نباید|ممنوع|پرهیز)\b/i.test(text)) {
    constraints += 45;
  }
  if (/(edge case|fallback|uncertainty|error|خطا|عدم قطعیت|حالت مرزی)/i.test(text)) {
    constraints += 24;
  }
  constraints = clampScore(constraints);

  // 6. Output Specification
  let outputSpec = 22;
  if (/\b(output|format|json|markdown|xml|table|schema|deliverable|قالب|خروجی|ساختار پاسخ|جدول)\b/i.test(text)) {
    outputSpec += 48;
  }
  if (/(\{[\s\S]*"[a-z_]+"|sections|headings|فهرست|بخش)/i.test(text)) {
    outputSpec += 22;
  }
  outputSpec = clampScore(outputSpec);

  // 7. Reliability (Resistance to drift / hallucinations / ambiguity)
  let reliability = 35;
  if (/(verify|evidence|fact|do not fabricate|assumption|تأیید|مستند|فرض‌سازی نکن|صریح)/i.test(text)) {
    reliability += 35;
  }
  if (/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/.test(text) || hasLists) reliability += 18;
  const hasConflict =
    /(concise|brief|کوتاه|خلاصه)/i.test(text) && /(exhaustive|everything in full|بسیار مفصل)/i.test(text);
  if (hasConflict) reliability -= 26;
  reliability = clampScore(reliability);

  // 8. Security Risk Score (100 = lowest risk / safest structure; drops on injection/secrets/PII)
  const secAudit = runPromptSecurityAudit(text, locale);
  let securityScore = 94;
  for (const f of secAudit.findings) {
    if (f.severity === 'critical') securityScore -= 45;
    else if (f.severity === 'high') securityScore -= 28;
    else if (f.severity === 'medium') securityScore -= 14;
    else securityScore -= 6;
  }
  if (/<untrusted_data>|<user_input>|treat external.*as data/i.test(text)) {
    securityScore += 6;
  }
  securityScore = clampScore(securityScore);

  const criteria: Quality3CriterionScore[] = [
    {
      id: 'clarity',
      labelFa: 'وضوح هدف و دستورالعمل',
      labelEn: 'Clarity',
      score: clarity,
      weight: 0.15,
      explanation: isFa
        ? clarity >= 75
          ? 'هدف اصلی و فعل‌های اجرایی به‌صورت صریح بیان شده‌اند.'
          : 'هدف یا دستورالعمل‌ها نیازمند صراحت بیشتر و حذف عبارات مبهم هستند.'
        : clarity >= 75
        ? 'Primary objective and action verbs are explicitly stated.'
        : 'Objective or instructions contain ambiguity or lack explicit action verbs.',
    },
    {
      id: 'context',
      labelFa: 'کیفیت کانتکست و پیش‌زمینه',
      labelEn: 'Context',
      score: context,
      weight: 0.13,
      explanation: isFa
        ? context >= 70
          ? 'بستر فنی، مخاطب یا شرایط اجرا به‌خوبی تعریف شده است.'
          : 'مخاطب هدف، بستر اجرا یا پیش‌فرض‌های دامنه را مشخص کنید.'
        : context >= 70
        ? 'Target audience, stack, or runtime environment is clearly grounded.'
        : 'Define target audience, technical stack, or domain context.',
    },
    {
      id: 'structure',
      labelFa: 'ساختاربندی و تفکیک بخش‌ها',
      labelEn: 'Structure',
      score: structure,
      weight: 0.13,
      explanation: isFa
        ? structure >= 70
          ? 'استفاده از تگ‌ها، سرفصل‌ها یا فهرست‌ها خوانایی برای مدل را تضمین می‌کند.'
          : 'متن را با سرفصل‌های Markdown یا تگ‌های XML بخش‌بندی کنید.'
        : structure >= 70
        ? 'Clear XML/Markdown sections and lists separate directives cleanly.'
        : 'Organize directives using explicit Markdown headers or XML delimiters.',
    },
    {
      id: 'model_compatibility',
      labelFa: 'سازگاری با مدل مقصد',
      labelEn: 'Model Compatibility',
      score: modelComp,
      weight: 0.12,
      explanation: isFa
        ? `الگوی ساختاری بر اساس ویژگی‌های ${targetModel.name} بررسی شد.`
        : `Evaluated formatting fit against ${targetModel.name} directives.`,
    },
    {
      id: 'constraint_coverage',
      labelFa: 'پوشش محدودیت‌ها و مرزها',
      labelEn: 'Constraint Coverage',
      score: constraints,
      weight: 0.12,
      explanation: isFa
        ? constraints >= 70
          ? 'محدودیت‌های منفی و مدیریت حالت‌های مرزی در پرامپت لحاظ شده است.'
          : 'باید موارد ممنوع (Negative Constraints) و رفتار هنگام خطا را اضافه کنید.'
        : constraints >= 70
        ? 'Negative boundaries and edge-case guardrails are covered.'
        : 'Add explicit negative constraints and fallback behavior on missing inputs.',
    },
    {
      id: 'output_specification',
      labelFa: 'شفافیت فرمت خروجی',
      labelEn: 'Output Specification',
      score: outputSpec,
      weight: 0.12,
      explanation: isFa
        ? outputSpec >= 70
          ? 'قالب و ساختار تحویل خروجی دقیق تعریف شده است.'
          : 'قالب دقیق خروجی (JSON، Markdown، جدول یا ترتیب بخش‌ها) را تعیین کنید.'
        : outputSpec >= 70
        ? 'Deliverable format or schema is explicitly defined.'
        : 'Specify exact deliverable format, schema, or section order.',
    },
    {
      id: 'reliability',
      labelFa: 'پایداری و مقاومت در برابر خطا',
      labelEn: 'Reliability',
      score: reliability,
      weight: 0.11,
      explanation: isFa
        ? reliability >= 70
          ? 'قواعد راستی‌آزمایی و کنترل فرض‌سازی در پرامپت دیده می‌شود.'
          : 'توصیه می‌شود قانون افشای عدم قطعیت و تفکیک شواهد اضافه شود.'
        : reliability >= 70
        ? 'Includes grounding rules against fabrication or conflicting instructions.'
        : 'Add uncertainty disclosure rules and eliminate contradictory directives.',
    },
    {
      id: 'security_risk',
      labelFa: 'ایمنی و ریسک امنیتی',
      labelEn: 'Security Safety',
      score: securityScore,
      weight: 0.12,
      explanation: isFa
        ? secAudit.findings.length === 0
          ? 'الگوی تزریق دستور، کلید افشاشده یا ریسک حریم خصوصی در متن دیده نشد.'
          : `${secAudit.findings.length} هشدار امنیتی/حریم خصوصی در پرامپت شناسایی شد.`
        : secAudit.findings.length === 0
        ? 'No prompt injection, leaked credential, or PII flags detected.'
        : `${secAudit.findings.length} security/privacy pattern(s) flagged in prompt.`,
    },
  ];

  const overallScore = clampScore(
    criteria.reduce((sum, item) => sum + item.score * item.weight, 0)
  );

  const criticalIssues: string[] = [];
  if (secAudit.overallRisk === 'critical' || secAudit.overallRisk === 'high') {
    criticalIssues.push(
      isFa
        ? `ریسک امنیتی ${secAudit.overallRisk.toUpperCase()}: ${secAudit.findings[0]?.explanation || ''}`
        : `Security Risk (${secAudit.overallRisk.toUpperCase()}): ${secAudit.findings[0]?.explanation || ''}`
    );
  }
  if (hasConflict) {
    criticalIssues.push(
      isFa
        ? 'تناقض هم‌زمان بین دستور کوتاه‌گویی و تفصیل کامل وجود دارد.'
        : 'Conflicting length directives (concise vs exhaustive) detected.'
    );
  }
  if (len < 30) {
    criticalIssues.push(
      isFa
        ? 'طول پرامپت بسیار کوتاه است و برای اجرای قابل اتکا کافی نیست.'
        : 'Prompt length is too short for reliable production execution.'
    );
  }

  const strengths = criteria
    .filter((c) => c.score >= 75)
    .map((c) => `${isFa ? c.labelFa : c.labelEn} (${c.score}/100)`);
  if (strengths.length === 0) {
    strengths.push(isFa ? 'ایده اولیه قابل توسعه ثبت شده است.' : 'Core task intent is captured.');
  }

  const weaknesses = criteria
    .filter((c) => c.score < 60)
    .map((c) => `${isFa ? c.labelFa : c.labelEn} (${c.score}/100): ${c.explanation}`);

  const improvementSuggestions = criteria
    .filter((c) => c.score < 75)
    .slice(0, 4)
    .map((c) => c.explanation);
  if (improvementSuggestions.length === 0) {
    improvementSuggestions.push(
      isFa
        ? 'برای اطمینان نهایی، پرامپت را روی ۳ ورودی واقعی در آزمایشگاه A/B یا Testing Lab اجرا کنید.'
        : 'Run this prompt across diverse real test inputs in A/B Lab or Testing Lab to confirm runtime behavior.'
    );
  }

  let recommendedStrategy: PromptStrategy = 'structured_output';
  if (isClaude) recommendedStrategy = 'constraint_based';
  else if (activityType === 'software_dev' || activityType === 'cybersecurity') {
    recommendedStrategy = 'explicit_reasoning_workflow';
  } else if (activityType === 'research_analysis') {
    recommendedStrategy = 'self_verification';
  }

  const readinessTier: PromptReadinessIndex['readinessTier'] =
    criticalIssues.length > 0 || overallScore < 60
      ? 'needs_engineering'
      : overallScore >= 82
      ? 'production_candidate'
      : 'review_recommended';

  return {
    overallScore,
    readinessTier,
    metricType: 'structural_heuristic',
    criteria,
    strengths,
    weaknesses,
    criticalIssues,
    improvementSuggestions,
    recommendedStrategy,
    disclaimer: isFa
      ? 'شاخص آمادگی پرامپت (Quality 3.0) بر پایه تحلیل ساختاری و امنیتی استاتیک محاسبه می‌شود و جایگزین تست اجرایی روی خروجی واقعی مدل نیست.'
      : 'Prompt Readiness Index (Quality 3.0) reflects static structural & security heuristics, separate from live model execution benchmarks.',
    analyzedAt: new Date().toISOString(),
  };
}
