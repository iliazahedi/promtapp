import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePromptQuality,
  computeLineDiff,
  extractPromptVariables,
  interpolateVariables,
  parsePromptSections,
} from './promptAnalyzer';
import { BUILT_IN_MODELS, findModelProfile } from './modelsRegistry';
import {
  analyzeRequestDeterministic,
  generatePromptTemplateFallback,
  optimizePromptTemplateFallback,
} from './promptEngineFallback';

test('model registry contains all 5 categories A-E', () => {
  const categories = new Set(BUILT_IN_MODELS.map((m) => m.category));
  assert.equal(categories.has('text_reasoning'), true);
  assert.equal(categories.has('image_generation'), true);
  assert.equal(categories.has('video_generation'), true);
  assert.equal(categories.has('audio_music'), true);
  assert.equal(categories.has('coding_dev'), true);
});

test('quality analyzer rewards structured, constraint-rich prompts over vague one-liners', () => {
  const claude = findModelProfile('anthropic-claude');
  const vague = analyzePromptQuality('make a website', claude, 'web_design', 'en');
  const structured = analyzePromptQuality(
    `<role>Senior Web Architect</role>
<objective>Design an accessible e-commerce storefront with React and TypeScript.</objective>
<context>Target audience: boutique retail buyers on desktop and mobile.</context>
<requirements>
1. Modular product catalog and checkout flow.
2. Responsive layout and WCAG AA contrast.
</requirements>
<constraints>
- Do not use external unverified image URLs.
- Never hardcode secrets in client bundles.
</constraints>
<output_format>Provide architecture plan, file tree, and verifiable acceptance tests.</output_format>`,
    claude,
    'web_design',
    'en'
  );

  assert.equal(structured.overallScore > vague.overallScore + 25, true);
  assert.equal(structured.criteria.length, 8);
  assert.ok(structured.disclaimer.length > 10);
});

test('request analyzer detects missing info for vague coding request and skips redundant questions when provided', () => {
  const claude = findModelProfile('anthropic-claude');
  const vagueAnalysis = analyzeRequestDeterministic({
    rawRequest: 'میخواهم یک وبسایت فروشگاهی بسازم',
    targetModel: claude,
    activityType: 'software_dev',
    outputLanguage: 'fa',
  });
  assert.equal(vagueAnalysis.clarificationQuestions.length >= 1, true);

  const detailedAnalysis = analyzeRequestDeterministic({
    rawRequest: 'Build an e-commerce platform using Next.js and PostgreSQL with full checkout and unit tests',
    targetModel: claude,
    activityType: 'software_dev',
    details: { framework: 'Next.js', database: 'PostgreSQL' },
    outputLanguage: 'en',
  });
  assert.equal(detailedAnalysis.clarificationQuestions.length, 0);
});

test('template fallback adapts output structure differently for Claude vs Midjourney', () => {
  const claude = findModelProfile('anthropic-claude');
  const mj = findModelProfile('midjourney');

  const claudeGen = generatePromptTemplateFallback({
    rawRequest: 'Build a cybersecurity audit tool',
    targetModel: claude,
    activityType: 'cybersecurity',
    qualityTier: 'professional',
    outputLanguage: 'en',
  });

  const mjGen = generatePromptTemplateFallback({
    rawRequest: 'Futuristic cyberpunk rainy Tokyo alley',
    targetModel: mj,
    activityType: 'image_generation',
    qualityTier: 'professional',
    outputLanguage: 'en',
  });

  assert.equal(claudeGen.variants[0].fullPrompt.includes('<role_definition>'), true);
  assert.equal(mjGen.variants[0].fullPrompt.includes('--ar '), true);
  assert.equal(claudeGen.mode, 'template-limited');
});

test('multi-version generation produces 3 distinct variants', () => {
  const gpt = findModelProfile('openai-chatgpt');
  const res = generatePromptTemplateFallback({
    rawRequest: 'Analyze Q3 customer churn dataset',
    targetModel: gpt,
    activityType: 'data_analysis',
    qualityTier: 'expert',
    outputLanguage: 'en',
    multiVersion: true,
  });

  assert.equal(res.variants.length, 3);
  assert.notEqual(res.variants[0].fullPrompt, res.variants[2].fullPrompt);
});

test('optimizer fallback improves heuristic quality score on weak prompt', () => {
  const gemini = findModelProfile('google-gemini');
  const opt = optimizePromptTemplateFallback({
    originalPrompt: 'write a marketing plan',
    goal: 'precision',
    targetModel: gemini,
    activityType: 'business_marketing',
    locale: 'en',
  });

  assert.equal(opt.afterQuality.overallScore > opt.beforeQuality.overallScore, true);
  assert.equal(opt.diagnostic.missingParts.length > 0, true);
});

test('line diff, variable extraction, interpolation, and section parsing work cleanly', () => {
  const diff = computeLineDiff('line1\nline2', 'line1\nline2_edited\nline3');
  assert.equal(diff.some((d) => d.type === 'removed' && d.text === 'line2'), true);
  assert.equal(diff.some((d) => d.type === 'added' && d.text === 'line2_edited'), true);

  const vars = extractPromptVariables('Build {{project_name}} with {{tech_stack}} and {{project_name}}.');
  assert.deepEqual(vars, ['project_name', 'tech_stack']);

  const filled = interpolateVariables('Hello {{user}} on {{platform}}', { user: 'Ali' });
  assert.equal(filled, 'Hello Ali on {{platform}}');

  const sections = parsePromptSections('## Role\nArchitect\n\n## Constraints\nNo bloat');
  assert.equal(sections.length, 2);
  assert.equal(sections[0].title, 'Role');
});
