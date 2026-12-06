import {
  DiffLine,
  ModelProfile,
  PromptQualityReport,
  PromptSectionItem,
  QualityCriterionScore,
  TaskActivityType,
  UILocale,
} from './types';

const OBJECTIVE_MARKERS =
  /(objective|goal|build|create|design|generate|analyze|develop|write|implement|هدف|ساخت|طراحی|تولید|تحلیل|ایجاد|پیاده‌سازی)/i;
const CONSTRAINT_MARKERS =
  /(must not|do not|never|avoid|limit|constraint|restrict|without|only|no |محدودیت|نباید|ممنوع|پرهیز|حداکثر|حداقل|فقط|--no)/i;
const FORMAT_MARKERS =
  /(format|json|markdown|xml|table|csv|schema|structure|deliverable|section|--ar|aspect ratio|قالب|ساختار|خروجی|جدول|بخش)/i;
const VERIFICATION_MARKERS =
  /(verify|validate|criteria|acceptance|test|check|edge case|error handling|اعتبارسنجی|معیار|تست|بررسی|ارزیابی|خطا)/i;
const CONTEXT_MARKERS =
  /(context|audience|environment|background|stack|target|user|مخاطب|زمینه|محیط|کاربر|بستر|فناوری)/i;
const AMBIGUITY_WORDS =
  /(something nice|etc\.?|whatever|maybe|kind of|good quality|make it good|یک چیز خوب|هر طور|احتمالاً|وغیره|کیفیت بالا بدون)/gi;

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function analyzePromptQuality(
  promptText: string,
  model: ModelProfile,
  activityType: TaskActivityType,
  locale: UILocale = 'fa'
): PromptQualityReport {
  const text = promptText.trim();
  const wordCount = text ? text.split(/\s+/).length : 0;
  const lineCount = text ? text.split(/\n/).filter((l) => l.trim().length > 0).length : 0;

  // 1. Objective Clarity
  let objectiveScore = 30;
  if (OBJECTIVE_MARKERS.test(text)) objectiveScore += 35;
  if (wordCount >= 20) objectiveScore += 15;
  if (lineCount >= 2) objectiveScore += 10;
  if (text.length > 150) objectiveScore += 10;
  objectiveScore = clamp(objectiveScore);

  // 2. Information Completeness
  let completenessScore = 25;
  if (CONTEXT_MARKERS.test(text)) completenessScore += 25;
  if (wordCount >= 40) completenessScore += 20;
  if (wordCount >= 90) completenessScore += 15;
  if (lineCount >= 4) completenessScore += 15;
  completenessScore = clamp(completenessScore);

  // 3. Instruction Quality
  let instructionScore = 30;
  const hasBulletsOrSteps = /(^|\n)\s*(\d+\.|-|\*|<step|##)/m.test(text);
  if (hasBulletsOrSteps) instructionScore += 30;
  if (wordCount >= 35) instructionScore += 20;
  if (/(step|workflow|process|مرحله|روند|دستورالعمل)/i.test(text)) instructionScore += 15;
  instructionScore = clamp(instructionScore);

  // 4. Target Model Alignment
  let alignmentScore = 40;
  if (model.category === 'image_generation') {
    const hasVisualCues = /(lighting|camera|lens|composition|style|aspect|--ar|نور|دوربین|زاویه|ترکیب‌بندی|سبک)/i.test(
      text
    );
    if (hasVisualCues) alignmentScore += 40;
    if (model.id === 'midjourney' && /--(ar|stylize|v|no|raw)/.test(text)) alignmentScore += 20;
    if (model.id === 'stable-diffusion' && /(negative prompt|negative:)/i.test(text)) alignmentScore += 20;
  } else if (model.category === 'video_generation') {
    const hasVideoCues = /(camera|motion|pan|dolly|tracking|scene|seconds|lighting|حرکت|سکانس|ثانیه|دوربین)/i.test(
      text
    );
    if (hasVideoCues) alignmentScore += 50;
  } else if (model.category === 'audio_music') {
    const hasAudioCues = /(bpm|tempo|voice|tone|genre|instrument|pause|ریتم|صدا|گوینده|مکث|ساز)/i.test(text);
    if (hasAudioCues) alignmentScore += 50;
  } else if (model.category === 'coding_dev') {
    const hasCodeCues = /(architecture|file|type|test|security|api|error|معماری|فایل|تست|امنیت|خطا)/i.test(text);
    if (hasCodeCues) alignmentScore += 45;
  } else {
    if (model.id === 'anthropic-claude' && /<[a-z_]+>/i.test(text)) alignmentScore += 45;
    else if (/(##|# |role|context|output|نقش|زمینه|خروجی)/i.test(text)) alignmentScore += 40;
    if (activityType === 'research_analysis' && /(source|citation|evidence|منبع|استناد|شواهد)/i.test(text)) {
      alignmentScore += 15;
    }
  }
  alignmentScore = clamp(alignmentScore);

  // 5. Constraints Coverage
  let constraintsScore = 25;
  if (CONSTRAINT_MARKERS.test(text)) constraintsScore += 50;
  if (/(edge case|boundary|scope|محدوده|لبه|خارج از)/i.test(text)) constraintsScore += 20;
  constraintsScore = clamp(constraintsScore);

  // 6. Output Format Transparency
  let formatScore = 30;
  if (FORMAT_MARKERS.test(text)) formatScore += 50;
  if (/(example|template|schema|نمونه|الگو)/i.test(text)) formatScore += 15;
  formatScore = clamp(formatScore);

  // 7. Evaluability / Acceptance Criteria
  let evalScore = 20;
  if (VERIFICATION_MARKERS.test(text)) evalScore += 55;
  if (/(measurable|checklist|pass|fail|شاخص|قابل ارزیابی)/i.test(text)) evalScore += 20;
  evalScore = clamp(evalScore);

  // 8. Ambiguity & Contradiction Check
  const ambiguityMatches = text.match(AMBIGUITY_WORDS) || [];
  let ambiguityScore = 88 - ambiguityMatches.length * 16;
  if (wordCount < 12) ambiguityScore -= 30;
  const hasContradiction =
    (/(brief|short|concise|کوتاه|خلاصه)/i.test(text) &&
      /(exhaustive|extremely detailed|20 pages|بسیار مفصل|طولانی)/i.test(text)) ||
    (/(no code|بدون کد)/i.test(text) && /(write full code|کد کامل بنویس)/i.test(text));
  if (hasContradiction) ambiguityScore -= 25;
  ambiguityScore = clamp(ambiguityScore);

  const criteria: QualityCriterionScore[] = [
    {
      id: 'objective_clarity',
      labelFa: 'وضوح هدف',
      labelEn: 'Objective Clarity',
      score: objectiveScore,
      weight: 0.16,
      note:
        objectiveScore >= 75
          ? locale === 'fa'
            ? 'هدف اصلی به‌روشنی بیان شده است.'
            : 'Primary objective is clearly stated.'
          : locale === 'fa'
          ? 'هدف نیاز به بیان دقیق‌تر و عملیاتی‌تر دارد.'
          : 'Objective needs sharper, actionable framing.',
    },
    {
      id: 'information_completeness',
      labelFa: 'کامل بودن اطلاعات',
      labelEn: 'Information Completeness',
      score: completenessScore,
      weight: 0.14,
      note:
        completenessScore >= 70
          ? locale === 'fa'
            ? 'زمینه و جزئیات کلیدی پوشش داده شده‌اند.'
            : 'Context and key parameters are covered.'
          : locale === 'fa'
          ? 'زمینه، مخاطب یا جزئیات فنی کم است.'
          : 'Context, audience, or technical details are thin.',
    },
    {
      id: 'instruction_quality',
      labelFa: 'کیفیت دستورالعمل‌ها',
      labelEn: 'Instruction Quality',
      score: instructionScore,
      weight: 0.14,
      note:
        instructionScore >= 70
          ? locale === 'fa'
            ? 'دستورالعمل‌ها ساختاریافته و قابل پیگیری هستند.'
            : 'Instructions are structured and actionable.'
          : locale === 'fa'
          ? 'تبدیل خواسته‌ها به گام‌های مشخص کیفیت را بالا می‌برد.'
          : 'Structuring directives into explicit steps will help.',
    },
    {
      id: 'model_alignment',
      labelFa: 'تناسب با مدل مقصد',
      labelEn: 'Target Model Alignment',
      score: alignmentScore,
      weight: 0.16,
      note:
        alignmentScore >= 75
          ? locale === 'fa'
            ? `ساختار با ${model.name} هماهنگ است.`
            : `Structure aligns well with ${model.name}.`
          : locale === 'fa'
          ? `از قالب اختصاصی ${model.name} بهتر استفاده کنید.`
          : `Adopt ${model.name}'s native formatting conventions.`,
    },
    {
      id: 'constraints_coverage',
      labelFa: 'وجود محدودیت‌های لازم',
      labelEn: 'Necessary Constraints',
      score: constraintsScore,
      weight: 0.12,
      note:
        constraintsScore >= 70
          ? locale === 'fa'
            ? 'مرزها و محدودیت‌های اجرایی مشخص شده‌اند.'
            : 'Boundaries and negative constraints are present.'
          : locale === 'fa'
          ? 'محدودیت‌ها و موارد ممنوعه (Do-Nots) را اضافه کنید.'
          : 'Add explicit scope limits and negative constraints.',
    },
    {
      id: 'output_format_clarity',
      labelFa: 'شفافیت قالب خروجی',
      labelEn: 'Output Format Clarity',
      score: formatScore,
      weight: 0.12,
      note:
        formatScore >= 70
          ? locale === 'fa'
            ? 'ساختار خروجی مورد انتظار شفاف است.'
            : 'Expected output format is clearly defined.'
          : locale === 'fa'
          ? 'قالب دقیق خروجی (بخش‌ها، JSON، جدول یا ابعاد) را تعیین کنید.'
          : 'Define the exact output format or deliverable schema.',
    },
    {
      id: 'evaluability',
      labelFa: 'قابلیت ارزیابی نتیجه',
      labelEn: 'Result Evaluability',
      score: evalScore,
      weight: 0.08,
      note:
        evalScore >= 70
          ? locale === 'fa'
            ? 'معیارهای پذیرش و اعتبارسنجی تعریف شده‌اند.'
            : 'Acceptance and validation criteria are present.'
          : locale === 'fa'
          ? 'معیار بررسی صحت خروجی را اضافه کنید.'
          : 'Include verifiable acceptance or validation checks.',
    },
    {
      id: 'ambiguity_control',
      labelFa: 'نبود تناقض یا ابهام',
      labelEn: 'Ambiguity & Contradiction Control',
      score: ambiguityScore,
      weight: 0.08,
      note:
        ambiguityScore >= 75
          ? locale === 'fa'
            ? 'تناقض یا عبارات مبهم چشمگیری یافت نشد.'
            : 'No major contradictions or vague phrasing detected.'
          : locale === 'fa'
          ? 'عبارات مبهم یا محدودیت‌های متضاد دیده می‌شود.'
          : 'Vague phrases or conflicting instructions detected.',
    },
  ];

  const overallScore = clamp(
    criteria.reduce((sum, c) => sum + c.score * c.weight, 0)
  );

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const suggestions: string[] = [];

  for (const c of criteria) {
    if (c.score >= 75) {
      strengths.push(`${locale === 'fa' ? c.labelFa : c.labelEn}: ${c.note}`);
    } else if (c.score < 60) {
      weaknesses.push(`${locale === 'fa' ? c.labelFa : c.labelEn}: ${c.note}`);
    }
  }

  if (constraintsScore < 65) {
    suggestions.push(
      locale === 'fa'
        ? 'یک بخش صریح برای محدودیت‌ها (Constraints) و مواردی که مدل نباید انجام دهد اضافه کنید.'
        : 'Add an explicit Constraints section specifying boundaries and prohibited behaviors.'
    );
  }
  if (formatScore < 65) {
    suggestions.push(
      locale === 'fa'
        ? 'ساختار خروجی (عناوین بخش‌ها، فرمت داده یا پارامترهای خروجی) را دقیقاً مشخص کنید.'
        : 'Specify the exact expected output schema, headings, or media parameters.'
    );
  }
  if (alignmentScore < 70) {
    suggestions.push(
      locale === 'fa'
        ? `ساختار پرامپت را با قالب پیشنهادی ${model.name} (${model.recommendedFormat}) هم‌تراز کنید.`
        : `Align prompt structure with ${model.name}'s recommended format: ${model.recommendedFormat}.`
    );
  }
  if (evalScore < 60 && model.category !== 'image_generation' && model.category !== 'video_generation') {
    suggestions.push(
      locale === 'fa'
        ? 'معیارهای پذیرش (Validation Criteria) و نحوه مدیریت خطاها یا ابهام‌ها را بیفزایید.'
        : 'Add Validation Criteria and edge-case/error-handling instructions.'
    );
  }
  if (suggestions.length === 0) {
    suggestions.push(
      locale === 'fa'
        ? 'پرامپت ساختار بسیار خوبی دارد؛ می‌توانید متغیرهای قابل تکرار را با {{variable}} جداسازی کنید.'
        : 'Prompt structure is solid; consider parameterizing reusable inputs with {{variable}}.'
    );
  }

  return {
    overallScore,
    disclaimer:
      locale === 'fa'
        ? 'این امتیاز یک ارزیابی ابتکاری و ساختاری برای راهنمایی مهندسی پرامپت است و تضمینی برای کیفیت پاسخ مدل مقصد نیست.'
        : 'This score is an explainable structural heuristic for prompt design, not a guarantee of target model output quality.',
    criteria,
    strengths:
      strengths.length > 0
        ? strengths
        : [
            locale === 'fa'
              ? 'پرامپت دارای هسته اولیه درخواست است و آماده ساختاردهی می‌باشد.'
              : 'Contains a baseline request ready for structured refinement.',
          ],
    weaknesses,
    suggestions,
  };
}

export function computeLineDiff(beforeText: string, afterText: string): DiffLine[] {
  const a = beforeText.split('\n');
  const b = afterText.split('\n');
  const m = a.length;
  const n = b.length;

  // Bounded DP LCS for crisp line-level diff
  if (m * n > 25000) {
    return [
      ...a.map((text): DiffLine => ({ type: 'removed', text })),
      ...b.map((text): DiffLine => ({ type: 'added', text })),
    ];
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'unchanged', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      result.push({ type: 'added', text: b[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: 'removed', text: a[i++] });
  }
  while (j < n) {
    result.push({ type: 'added', text: b[j++] });
  }
  return result;
}

export function extractPromptVariables(promptText: string): string[] {
  const matches = promptText.matchAll(/\{\{\s*([a-zA-Z0-9_\u0600-\u06FF-]+)\s*\}\}/g);
  const seen = new Set<string>();
  for (const m of matches) {
    if (m[1]) seen.add(m[1]);
  }
  return Array.from(seen);
}

export function interpolateVariables(
  promptText: string,
  values: Record<string, string>
): string {
  return promptText.replace(
    /\{\{\s*([a-zA-Z0-9_\u0600-\u06FF-]+)\s*\}\}/g,
    (full, key) => {
      const val = values[key];
      return val && val.trim().length > 0 ? val : full;
    }
  );
}

export function parsePromptSections(promptText: string): PromptSectionItem[] {
  const lines = promptText.split('\n');
  const sections: PromptSectionItem[] = [];
  let currentTitle = 'Prompt';
  let currentBuffer: string[] = [];

  const headingRegex = /^(?:#{1,3}\s+(.+)|<([a-zA-Z_]+)>)$/;

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(headingRegex);
    if (match) {
      if (currentBuffer.join('\n').trim().length > 0) {
        sections.push({
          key: currentTitle.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '_'),
          title: currentTitle,
          content: currentBuffer.join('\n').trim(),
        });
      }
      currentTitle = (match[1] || match[2] || 'Section').trim();
      currentBuffer = [];
    } else if (/^<\/[a-zA-Z_]+>$/.test(trimmed)) {
      // Closing XML tag — ignore delimiter line
    } else {
      currentBuffer.push(line);
    }
  }

  if (currentBuffer.join('\n').trim().length > 0) {
    sections.push({
      key: currentTitle.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '_'),
      title: currentTitle,
      content: currentBuffer.join('\n').trim(),
    });
  }

  return sections.length > 0
    ? sections
    : [{ key: 'prompt', title: 'Prompt', content: promptText.trim() }];
}
