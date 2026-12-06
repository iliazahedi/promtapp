import { OptimizationGoal, PromptQualityTier, PromptStrategy, TaskActivityType, TransformAction, UILocale } from './types';

export const ACTIVITY_LABELS: Record<TaskActivityType, { fa: string; en: string }> = {
  software_dev: { fa: 'توسعه نرم‌افزار', en: 'Software Development' },
  web_design: { fa: 'طراحی وب و رابط کاربری', en: 'Web & UI Design' },
  cybersecurity: { fa: 'امنیت سایبری', en: 'Cybersecurity' },
  ai_ml: { fa: 'هوش مصنوعی و یادگیری ماشین', en: 'AI & Machine Learning' },
  data_analysis: { fa: 'تحلیل داده', en: 'Data Analysis' },
  image_generation: { fa: 'تولید تصویر', en: 'Image Generation' },
  video_generation: { fa: 'تولید ویدئو', en: 'Video Generation' },
  audio_music: { fa: 'صوت و موسیقی', en: 'Audio & Music' },
  research_analysis: { fa: 'تحقیق و پژوهش', en: 'Research & Analysis' },
  business_marketing: { fa: 'کسب‌وکار و بازاریابی', en: 'Business & Marketing' },
  content_creation: { fa: 'تولید محتوا', en: 'Content Creation' },
  education: { fa: 'آموزش و تدریس', en: 'Education & Training' },
};

export const QUALITY_TIER_LABELS: Record<PromptQualityTier, { fa: string; en: string; descFa: string; descEn: string }> = {
  quick: {
    fa: 'سریع (Quick)',
    en: 'Quick',
    descFa: 'مناسب درخواست‌های ساده، مستقیم و سریع',
    descEn: 'Best for fast, straightforward single-pass tasks',
  },
  professional: {
    fa: 'حرفه‌ای (Professional)',
    en: 'Professional',
    descFa: 'جزئیات متعادل، ساختار شفاف و معیارهای روشن',
    descEn: 'Balanced detail, clear structure, and explicit constraints',
  },
  expert: {
    fa: 'تخصصی (Expert)',
    en: 'Expert / Advanced',
    descFa: 'تحلیل عمیق، گردش کار، اعتبارسنجی و مدیریت خطا',
    descEn: 'Deep decomposition, workflow design, validation & edge cases',
  },
};

export const STRATEGY_LABELS: Record<PromptStrategy, { fa: string; en: string }> = {
  role_based: { fa: 'مبتنی بر نقش (Role-Based)', en: 'Role-Based Prompting' },
  contextual: { fa: 'زمینه محور (Contextual)', en: 'Contextual Prompting' },
  instruction_based: { fa: 'دستورالعمل محور (Instruction-Based)', en: 'Instruction-Based Prompting' },
  few_shot: { fa: 'نمونه‌محور (Few-Shot)', en: 'Few-Shot Prompting' },
  structured_output: { fa: 'خروجی ساختاریافته (Structured Output)', en: 'Structured Output Prompting' },
  explicit_reasoning_workflow: { fa: 'فرآیند استدلال قابل بررسی', en: 'Explicit Reasoning Workflow' },
  step_by_step_decomposition: { fa: 'تجزیه گام‌به‌گام وظیفه', en: 'Step-by-Step Decomposition' },
  constraint_based: { fa: 'مبتنی بر محدودیت (Constraint-Based)', en: 'Constraint-Based Prompting' },
  comparative_analysis: { fa: 'تحلیل مقایسه‌ای', en: 'Comparative Analysis' },
  iterative_refinement: { fa: 'اصلاح تکرارشونده', en: 'Iterative Refinement' },
  self_verification: { fa: 'خوداعتبارسنجی (Self-Verification)', en: 'Self-Verification' },
  critique_and_revision: { fa: 'نقد و بازنگری', en: 'Critique & Revision' },
  multi_stage_workflow: { fa: 'گردش کار چندمرحله‌ای', en: 'Multi-Stage Workflow' },
};

export const OPTIMIZATION_GOAL_LABELS: Record<OptimizationGoal, { fa: string; en: string }> = {
  precision: { fa: 'افزایش دقت و رفع ابهام', en: 'Increase Precision' },
  detail: { fa: 'افزایش جزئیات تخصصی', en: 'Increase Detail' },
  compression: { fa: 'کوتاه‌سازی و حذف زوائد', en: 'Compress & Tighten' },
  professionalize: { fa: 'حرفه‌ای‌سازی ساختار', en: 'Professionalize Structure' },
  target_model_adaptation: { fa: 'سازگارسازی با مدل مقصد', en: 'Adapt to Target Model' },
  resolve_contradictions: { fa: 'رفع تناقض‌ها', en: 'Resolve Contradictions' },
  output_format: { fa: 'بهبود قالب خروجی', en: 'Improve Output Format' },
  multi_stage_workflow: { fa: 'تبدیل به پرامپت چندمرحله‌ای', en: 'Convert to Multi-Stage Workflow' },
};

export const TRANSFORM_ACTION_LABELS: Record<TransformAction, { fa: string; en: string }> = {
  translate_fa: { fa: 'ترجمه به فارسی', en: 'Translate to Persian' },
  translate_en: { fa: 'ترجمه به انگلیسی', en: 'Translate to English' },
  tone_formal: { fa: 'لحن رسمی‌تر', en: 'Formal Tone' },
  tone_concise: { fa: 'لحن مختصر و مستقیم', en: 'Concise Tone' },
  increase_detail: { fa: 'افزایش جزئیات', en: 'Expand Details' },
  shorten: { fa: 'استخراج نسخه کوتاه', en: 'Extract Short Version' },
  rewrite_for_model: { fa: 'بازنویسی برای مدل دیگر', en: 'Adapt to Another Model' },
  add_constraints: { fa: 'افزودن محدودیت‌های جدید', en: 'Add Constraints' },
  convert_to_template: { fa: 'تبدیل به قالب متغیر ({{var}})', en: 'Convert to Reusable Template' },
  explain_prompt: { fa: 'توضیح منطق پرامپت', en: 'Explain Prompt Logic' },
};

export const SAMPLE_REQUESTS: {
  titleFa: string;
  titleEn: string;
  requestFa: string;
  requestEn: string;
  modelId: string;
  activity: TaskActivityType;
}[] = [
  {
    titleFa: 'فروشگاه اینترنتی با Claude',
    titleEn: 'E-Commerce Storefront for Claude',
    requestFa: 'می‌خواهم یک وب‌سایت فروشگاهی با طراحی بسیار حرفه‌ای، سبد خرید و معماری تمیز بسازم و برای این کار به یک پرامپت قدرتمند برای Claude نیاز دارم.',
    requestEn: 'I want to build a high-craft e-commerce website with clean modular architecture and need a powerful prompt tailored for Claude.',
    modelId: 'anthropic-claude',
    activity: 'web_design',
  },
  {
    titleFa: 'شهر آینده‌نگر با Midjourney',
    titleEn: 'Cinematic Sci-Fi City for Midjourney',
    requestFa: 'می‌خواهم یک تصویر سینمایی از یک شهر آینده‌نگر بارانی با معماری مینیمال و نورپردازی دراماتیک با Midjourney تولید کنم.',
    requestEn: 'I want to generate a cinematic image of a futuristic rainy city with minimalist architecture and dramatic lighting in Midjourney.',
    modelId: 'midjourney',
    activity: 'image_generation',
  },
  {
    titleFa: 'پروژه امنیت سایبری با ChatGPT',
    titleEn: 'Cybersecurity Audit Plan for ChatGPT',
    requestFa: 'می‌خواهم یک پروژه ممیزی امنیت سایبری برای یک سامانه وب سازمانی را از صفر تا صد با کمک ChatGPT طراحی و اجرا کنم.',
    requestEn: 'I want to design and execute an end-to-end cybersecurity audit project for an enterprise web application with ChatGPT.',
    modelId: 'openai-chatgpt',
    activity: 'cybersecurity',
  },
  {
    titleFa: 'ویدئو معرفی محصول با Veo',
    titleEn: 'Product Commercial Shot for Google Veo',
    requestFa: 'یک ویدئوی کوتاه ۸ ثانیه‌ای سینمایی برای معرفی یک ساعت مچی مکانیکی روی سنگ بازالت با حرکت آهسته دوربین.',
    requestEn: 'An 8-second cinematic commercial shot showcasing a mechanical wristwatch on basalt stone with slow macro dolly camera motion.',
    modelId: 'google-veo',
    activity: 'video_generation',
  },
];

export function getUI(locale: UILocale) {
  const isFa = locale === 'fa';
  return {
    brand: 'PROMPTFORGE',
    nav: {
      studio: isFa ? 'استودیو مهندسی پرامپت' : 'Prompt Studio',
      optimizer: isFa ? 'بهینه‌ساز پرامپت' : 'Prompt Optimizer',
      library: isFa ? 'کتابخانه پرامپت‌ها' : 'Prompt Library',
      models: isFa ? 'مدل‌های هوش مصنوعی' : 'Model Registry',
      playground: isFa ? 'آزمایشگاه و دسته‌ای' : 'Playground & Batch',
      admin: isFa ? 'تنظیمات و پنل مدیریت' : 'Admin & Settings',
    },
    hero: {
      headline: isFa
        ? 'توضیح بده چه چیزی می‌خواهی بسازی؛ ما آن را به یک پرامپت مهندسی‌شده تبدیل می‌کنیم.'
        : 'Describe what you want to build; we engineer it into a model-adapted prompt.',
      subhead: isFa
        ? 'تحلیل معنایی درخواست، تشخیص اطلاعات ناقص، انتخاب استراتژی و تطبیق ساختاری با مدل مقصد'
        : 'Semantic request decomposition, gap detection, strategy selection, and target-model adaptation',
      inputLabel: isFa ? 'درخواست یا هدف خود را به زبان طبیعی بنویسید' : 'Describe your task or goal in natural language',
      inputPlaceholder: isFa
        ? 'مثلاً: می‌خواهم یک وب‌سایت فروشگاهی حرفه‌ای با معماری امن بسازم و به پرامپتی دقیق برای Claude نیاز دارم...'
        : 'e.g., I want to build a production-grade e-commerce storefront and need a structured prompt for Claude...',
      targetModel: isFa ? 'مدل هوش مصنوعی مقصد' : 'Target AI Model',
      activityType: isFa ? 'نوع فعالیت' : 'Task Activity',
      outputLanguage: isFa ? 'زبان خروجی پرامپت' : 'Prompt Output Language',
      qualityTier: isFa ? 'سطح مهندسی پرامپت' : 'Prompt Engineering Level',
      multiVersion: isFa ? 'تولید ۳ نسخه مقایسه (استاندارد / دقیق / تخصصی)' : 'Generate 3 comparable variants (Standard / Precise / Expert)',
      analyzeFirst: isFa ? 'تحلیل درخواست و بررسی ابهام' : 'Analyze Request & Detect Gaps',
      generateBtn: isFa ? 'تولید پرامپت مهندسی‌شده' : 'Generate Engineered Prompt',
      samplesTitle: isFa ? 'نمونه‌های آماده' : 'Sample Requests',
      recentTitle: isFa ? 'پرامپت‌های اخیر' : 'Recent Prompts',
      dynamicFormToggle: isFa ? 'جزئیات تخصصی اختیاری' : 'Optional Activity Details',
      dynamicFormHint: isFa ? 'تکمیل این فیلدها اختیاری است و دقت پرامپت را افزایش می‌دهد.' : 'All fields are optional; fill any relevant context.',
    },
    common: {
      copy: isFa ? 'کپی کامل' : 'Copy Full',
      copied: isFa ? 'کپی شد' : 'Copied',
      save: isFa ? 'ذخیره در کتابخانه' : 'Save to Library',
      saved: isFa ? 'ذخیره شد' : 'Saved',
      edit: isFa ? 'ویرایش مستقیم' : 'Edit Prompt',
      doneEditing: isFa ? 'پایان ویرایش' : 'Done Editing',
      downloadTxt: isFa ? 'دانلود TXT' : 'Download TXT',
      downloadMd: isFa ? 'دانلود Markdown' : 'Download MD',
      downloadJson: isFa ? 'خروجی JSON' : 'Export JSON',
      cancel: isFa ? 'انصراف' : 'Cancel',
      delete: isFa ? 'حذف' : 'Delete',
      restore: isFa ? 'بازیابی' : 'Restore',
      duplicate: isFa ? 'تکثیر' : 'Duplicate',
      search: isFa ? 'جستجو...' : 'Search...',
      loading: isFa ? 'در حال پردازش...' : 'Processing...',
      all: isFa ? 'همه' : 'All',
      darkMode: isFa ? 'حالت تیره' : 'Dark Mode',
      lightMode: isFa ? 'حالت روشن' : 'Light Mode',
      switchLang: isFa ? 'English (LTR)' : 'فارسی (RTL)',
    },
  };
}
