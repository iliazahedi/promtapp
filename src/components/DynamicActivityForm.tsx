import React from 'react';
import { ActivityFormDetails, TaskActivityType, UILocale } from '../core/types';

interface DynamicActivityFormProps {
  activityType: TaskActivityType;
  details: ActivityFormDetails;
  onChange: (next: ActivityFormDetails) => void;
  locale: UILocale;
}

interface FieldDef {
  key: keyof ActivityFormDetails;
  labelFa: string;
  labelEn: string;
  placeholderFa: string;
  placeholderEn: string;
}

function getFieldsForActivity(activity: TaskActivityType): FieldDef[] {
  if (
    activity === 'software_dev' ||
    activity === 'web_design' ||
    activity === 'cybersecurity' ||
    activity === 'ai_ml'
  ) {
    return [
      {
        key: 'projectType',
        labelFa: 'نوع پروژه',
        labelEn: 'Project Type',
        placeholderFa: 'مثلاً: پلتفرم فروشگاهی B2C یا داشبورد SaaS',
        placeholderEn: 'e.g., B2C e-commerce platform or SaaS console',
      },
      {
        key: 'programmingLanguage',
        labelFa: 'زبان برنامه‌نویسی',
        labelEn: 'Programming Language',
        placeholderFa: 'مثلاً: TypeScript / Python',
        placeholderEn: 'e.g., TypeScript / Python',
      },
      {
        key: 'framework',
        labelFa: 'فریمورک',
        labelEn: 'Framework',
        placeholderFa: 'مثلاً: React + Express یا Next.js',
        placeholderEn: 'e.g., React + Express or Next.js',
      },
      {
        key: 'database',
        labelFa: 'پایگاه داده',
        labelEn: 'Database',
        placeholderFa: 'مثلاً: PostgreSQL / Redis',
        placeholderEn: 'e.g., PostgreSQL / Redis',
      },
      {
        key: 'coreFeatures',
        labelFa: 'قابلیت‌های اصلی',
        labelEn: 'Core Features',
        placeholderFa: 'مثلاً: سبد خرید، احراز هویت، پنل مدیریت',
        placeholderEn: 'e.g., Cart, Auth, Admin Console',
      },
      {
        key: 'complexityLevel',
        labelFa: 'سطح پیچیدگی',
        labelEn: 'Complexity Level',
        placeholderFa: 'مثلاً: Production-Ready / MVP',
        placeholderEn: 'e.g., Production-Ready / MVP',
      },
      {
        key: 'expectedDeliverable',
        labelFa: 'خروجی مورد انتظار',
        labelEn: 'Expected Output',
        placeholderFa: 'مثلاً: معماری + کد کامل + تست واحد',
        placeholderEn: 'e.g., Architecture + Full Code + Tests',
      },
    ];
  }

  if (activity === 'image_generation') {
    return [
      {
        key: 'subject',
        labelFa: 'سوژه اصلی',
        labelEn: 'Subject',
        placeholderFa: 'مثلاً: شهر آینده‌نگر با معماری مینیمال',
        placeholderEn: 'e.g., Futuristic minimalist skyline',
      },
      {
        key: 'visualStyle',
        labelFa: 'سبک بصری',
        labelEn: 'Visual Style',
        placeholderFa: 'مثلاً: عکاسی معماری، رندر رئال استودیویی',
        placeholderEn: 'e.g., Architectural photography, editorial realism',
      },
      {
        key: 'composition',
        labelFa: 'ترکیب‌بندی',
        labelEn: 'Composition',
        placeholderFa: 'مثلاً: قانون یک‌سوم، عمق میدان کم',
        placeholderEn: 'e.g., Rule of thirds, shallow depth of field',
      },
      {
        key: 'lighting',
        labelFa: 'نورپردازی',
        labelEn: 'Lighting',
        placeholderFa: 'مثلاً: نور طلایی غروب با انعکاس باران',
        placeholderEn: 'e.g., Golden hour rim light, wet reflections',
      },
      {
        key: 'cameraAngle',
        labelFa: 'زاویه دوربین و لنز',
        labelEn: 'Camera Angle & Lens',
        placeholderFa: 'مثلاً: زاویه پایین 24mm عریض',
        placeholderEn: 'e.g., Low angle 24mm wide lens',
      },
      {
        key: 'aspectRatio',
        labelFa: 'نسبت تصویر',
        labelEn: 'Aspect Ratio',
        placeholderFa: 'مثلاً: 16:9 یا 1:1 یا 3:4',
        placeholderEn: 'e.g., 16:9, 1:1, or 3:4',
      },
      {
        key: 'visualDetails',
        labelFa: 'جزئیات تکمیلی',
        labelEn: 'Fine Details',
        placeholderFa: 'بافت متریال، رنگ غالب، موارد ممنوعه',
        placeholderEn: 'Surface textures, palette, exclusions',
      },
    ];
  }

  if (activity === 'video_generation') {
    return [
      {
        key: 'videoTopic',
        labelFa: 'موضوع ویدئو',
        labelEn: 'Video Subject / Action',
        placeholderFa: 'مثلاً: حرکت آهسته روی ساعت مکانیکی',
        placeholderEn: 'e.g., Slow reveal of a mechanical watch',
      },
      {
        key: 'duration',
        labelFa: 'مدت زمان',
        labelEn: 'Duration',
        placeholderFa: 'مثلاً: ۸ ثانیه',
        placeholderEn: 'e.g., 8 seconds',
      },
      {
        key: 'sceneCount',
        labelFa: 'تعداد سکانس‌ها',
        labelEn: 'Scene Count',
        placeholderFa: 'مثلاً: ۱ پلان پیوسته یا ۳ سکانس',
        placeholderEn: 'e.g., 1 continuous shot or 3 beats',
      },
      {
        key: 'cameraMovement',
        labelFa: 'حرکت دوربین',
        labelEn: 'Camera Movement',
        placeholderFa: 'مثلاً: دالی آرام به جلو، پن افقی',
        placeholderEn: 'e.g., Smooth dolly-in, slow lateral pan',
      },
      {
        key: 'visualStyle',
        labelFa: 'سبک بصری و رنگ',
        labelEn: 'Visual Style & Color',
        placeholderFa: 'مثلاً: سینمایی آنامورفیک با نور طبیعی',
        placeholderEn: 'e.g., Anamorphic film look, natural grading',
      },
      {
        key: 'charactersAndSetting',
        labelFa: 'شخصیت‌ها و محیط',
        labelEn: 'Characters & Setting',
        placeholderFa: 'توصیف سوژه و محیط ثابت صحنه',
        placeholderEn: 'Subject identity and consistent setting',
      },
      {
        key: 'finalGoal',
        labelFa: 'هدف نهایی',
        labelEn: 'Final Purpose',
        placeholderFa: 'مثلاً: تیزر تبلیغاتی / استوری‌برد',
        placeholderEn: 'e.g., Product ad / Concept storyboard',
      },
    ];
  }

  if (activity === 'audio_music') {
    return [
      {
        key: 'audioType',
        labelFa: 'نوع خروجی صوتی',
        labelEn: 'Audio Output Type',
        placeholderFa: 'مثلاً: گویندگی پادکست، موسیقی متن، افکت صوتی',
        placeholderEn: 'e.g., Narration TTS, Soundtrack, SFX',
      },
      {
        key: 'voiceOrGenre',
        labelFa: 'سبک موسیقی یا لحن گوینده',
        labelEn: 'Genre or Voice Persona',
        placeholderFa: 'مثلاً: صدای بم مستند / امبینت الکترونیک',
        placeholderEn: 'e.g., Warm documentary narrator / Ambient electronic',
      },
      {
        key: 'moodAndTempo',
        labelFa: 'ریتم و حال‌وهوا (BPM)',
        labelEn: 'Mood & Tempo (BPM)',
        placeholderFa: 'مثلاً: آرام و متمرکز، 90 BPM',
        placeholderEn: 'e.g., Calm focused, 90 BPM',
      },
      {
        key: 'audioDuration',
        labelFa: 'مدت یا ساختار بخش‌ها',
        labelEn: 'Duration / Structure',
        placeholderFa: 'مثلاً: ۳۰ ثانیه با اینترو و اوج',
        placeholderEn: 'e.g., 30s loop or Intro/Verse/Chorus',
      },
    ];
  }

  // Research, Data Analysis, Business, Content, Education
  return [
    {
      key: 'researchTopic',
      labelFa: 'موضوع اصلی تحقیق یا تحلیل',
      labelEn: 'Topic / Focus Area',
      placeholderFa: 'مثلاً: تحلیل ریزش مشتریان SaaS در سه فصل اخیر',
      placeholderEn: 'e.g., SaaS customer churn over last 3 quarters',
    },
    {
      key: 'timeRange',
      labelFa: 'محدوده زمانی',
      labelEn: 'Time Range',
      placeholderFa: 'مثلاً: ۲۰۲۴ تا ۲۰۲۶',
      placeholderEn: 'e.g., 2024–2026',
    },
    {
      key: 'researchDepth',
      labelFa: 'عمق تحلیل',
      labelEn: 'Depth Level',
      placeholderFa: 'مثلاً: خلاصه مدیریتی / تحلیل فنی عمیق',
      placeholderEn: 'e.g., Executive summary / Deep technical audit',
    },
    {
      key: 'sourceTypes',
      labelFa: 'نوع منابع و شواهد',
      labelEn: 'Source & Evidence Types',
      placeholderFa: 'مثلاً: مقالات علمی، داده‌های کمی، گزارش‌های رسمی',
      placeholderEn: 'e.g., Peer-reviewed papers, quantitative datasets',
    },
    {
      key: 'reportStructure',
      labelFa: 'ساختار گزارش',
      labelEn: 'Report Structure',
      placeholderFa: 'مثلاً: جدول مقایسه‌ای + ریسک‌ها + پیشنهاد اجرایی',
      placeholderEn: 'e.g., Comparative matrix + Risks + Action plan',
    },
    {
      key: 'targetAudience',
      labelFa: 'مخاطب هدف',
      labelEn: 'Target Audience',
      placeholderFa: 'مثلاً: مدیران ارشد فنی / تیم محصول',
      placeholderEn: 'e.g., CTO / Product Leadership',
    },
  ];
}

export const DynamicActivityForm: React.FC<DynamicActivityFormProps> = ({
  activityType,
  details,
  onChange,
  locale,
}) => {
  const isFa = locale === 'fa';
  const fields = getFieldsForActivity(activityType);

  const handleField = (key: keyof ActivityFormDetails, value: string) => {
    onChange({ ...details, [key]: value });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-3">
      {fields.map((f) => {
        const inputId = `field_${activityType}_${f.key}`;
        return (
          <div key={f.key} className="space-y-1.5">
            <label
              htmlFor={inputId}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {isFa ? f.labelFa : f.labelEn}
            </label>
            <input
              id={inputId}
              type="text"
              value={details[f.key] || ''}
              onChange={(e) => handleField(f.key, e.target.value)}
              placeholder={isFa ? f.placeholderFa : f.placeholderEn}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
            />
          </div>
        );
      })}
    </div>
  );
};
