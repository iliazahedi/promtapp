import { ModelCategory, ModelProfile } from './types';

export const BUILT_IN_MODELS: ModelProfile[] = [
  // A. Text & Reasoning Models
  {
    id: 'openai-chatgpt',
    name: 'OpenAI ChatGPT (GPT-4o / o3)',
    vendor: 'OpenAI',
    category: 'text_reasoning',
    primaryUseCases: [
      'General reasoning & problem solving',
      'Structured JSON/Markdown generation',
      'Software architecture & planning',
      'Multi-step analytical workflows',
    ],
    recommendedFormat: 'Markdown sections (# Role, ## Context, ## Instructions, ## Output Format) + explicit JSON/table schema when needed',
    knownLimitations: [
      'Can become verbose without explicit length or format constraints',
      'Reasoning models (o-series) perform best with concise goal-oriented instructions rather than forced step-by-step chain-of-thought narration',
    ],
    dedicatedParameters: ['response_format (JSON Schema)', 'reasoning_effort', 'developer vs user message separation'],
    verifiedCapabilities: ['Structured Outputs', 'Function/Tool Calling', 'Vision & Multimodal Input', 'Code Synthesis'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Separate developer-level constraints from task input clearly.',
      'Use crisp Markdown headings and numbered requirements.',
      'Specify exact output schema and edge-case handling.',
    ],
  },
  {
    id: 'anthropic-claude',
    name: 'Anthropic Claude (Sonnet / Opus)',
    vendor: 'Anthropic',
    category: 'text_reasoning',
    primaryUseCases: [
      'Complex software engineering & UI architecture',
      'Long-context document analysis',
      'Nuanced writing & technical specifications',
      'Multi-file planning and critique',
    ],
    recommendedFormat: 'Semantic XML tags (<role>, <context>, <instructions>, <constraints>, <output_format>) with clear examples',
    knownLimitations: [
      'Requires explicit scoping to avoid over-engineering beyond asked requirements',
      'Sensitive to contradictory constraints; conflicts should be resolved explicitly',
    ],
    dedicatedParameters: ['system prompt', 'extended_thinking budget', 'XML tag delimiters'],
    verifiedCapabilities: ['Long Context Processing', 'XML Tag Parsing', 'Tool Use', 'High-Precision Coding'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Wrap distinct prompt sections in semantic XML tags (<context>, <requirements>, <constraints>, <output_format>).',
      'State positive success criteria alongside negative constraints.',
      'Provide 1-2 grounded examples when strict formatting is required.',
    ],
  },
  {
    id: 'google-gemini',
    name: 'Google Gemini (Gemini 4 / Pro / Flash)',
    vendor: 'Google',
    category: 'text_reasoning',
    primaryUseCases: [
      'Multimodal understanding (text, code, audio, video, docs)',
      'Large-scale repository & document synthesis',
      'Structured extraction & grounded research',
      'Fast iterative generation',
    ],
    recommendedFormat: 'Clean structured headers with explicit task decomposition, output schema, and verification checklist',
    knownLimitations: [
      'Benefits from placing long reference context before the final specific instruction',
      'Do not request hidden internal chain-of-thought; request verifiable steps and assumptions instead',
    ],
    dedicatedParameters: ['systemInstruction', 'thinkingLevel', 'responseSchema', 'Google Search grounding'],
    verifiedCapabilities: ['Native Multimodal', 'Long Context Window', 'Structured JSON Schema', 'Search Grounding'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Place context and source material ahead of direct execution commands.',
      'Define explicit verifiable reasoning milestones and validation criteria.',
      'Specify exact output structure and language rules.',
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek (V3 / R1)',
    vendor: 'DeepSeek',
    category: 'text_reasoning',
    primaryUseCases: [
      'Algorithmic coding & mathematical reasoning',
      'Technical problem decomposition',
      'Cost-efficient analytical tasks',
    ],
    recommendedFormat: 'Direct, uncluttered problem statement with clear input/output specs and zero-fluff constraints',
    knownLimitations: [
      'Reasoning variants (R1) perform worse when overloaded with rigid few-shot reasoning templates',
    ],
    dedicatedParameters: ['Direct zero-shot goal specification', 'Strict output delimiters'],
    verifiedCapabilities: ['Mathematical Reasoning', 'Code Generation', 'Logical Deduction'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Keep instructions direct and unambiguous; avoid redundant filler.',
      'Focus on problem definition, constraints, and acceptance tests.',
    ],
  },
  {
    id: 'xai-grok',
    name: 'xAI Grok',
    vendor: 'xAI',
    category: 'text_reasoning',
    primaryUseCases: [
      'Real-time topic synthesis & analysis',
      'Conversational reasoning & coding assistance',
      'Direct pragmatic problem solving',
    ],
    recommendedFormat: 'Concise Role + Objective + Direct Constraints + Structured Output',
    knownLimitations: [
      'Requires explicit source-verification rules for factual claims',
    ],
    dedicatedParameters: ['Tone directive', 'Fact-checking constraint'],
    verifiedCapabilities: ['Fast Reasoning', 'Code Assistance', 'Synthesizing Current Context'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Specify tone and factual rigor constraints explicitly.',
      'Require clear separation between verified facts and estimates.',
    ],
  },
  {
    id: 'meta-llama',
    name: 'Meta Llama',
    vendor: 'Meta',
    category: 'text_reasoning',
    primaryUseCases: [
      'Open-weight enterprise deployment',
      'Domain-tuned classification & extraction',
      'Privacy-preserving local/on-prem workflows',
    ],
    recommendedFormat: 'Explicit System Persona + Step-by-Step Rules + Few-Shot Output Examples',
    knownLimitations: [
      'Smaller parameter variants require stronger formatting examples and tighter constraints',
    ],
    dedicatedParameters: ['System/User role boundaries', 'Few-shot demonstrations'],
    verifiedCapabilities: ['Instruction Following', 'Multilingual Text', 'Open-Weight Portability'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Use clear imperative instructions and explicit formatting examples.',
      'Avoid overly abstract or ambiguous directives.',
    ],
  },
  {
    id: 'alibaba-qwen',
    name: 'Qwen (Qwen Max / Coder)',
    vendor: 'Alibaba Cloud',
    category: 'text_reasoning',
    primaryUseCases: [
      'Multilingual engineering & coding',
      'Structured technical documentation',
      'Math and logic workflows',
    ],
    recommendedFormat: 'Structured Markdown with clear task decomposition and typed output expectations',
    knownLimitations: [
      'Specify output language explicitly to prevent mixed-language drift',
    ],
    dedicatedParameters: ['Output language lock', 'Code block specification'],
    verifiedCapabilities: ['Code Synthesis', 'Multilingual Reasoning', 'Structured Extraction'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Lock target output language and script clearly.',
      'Break multi-part engineering tasks into numbered stages.',
    ],
  },

  // B. Image Generation Models
  {
    id: 'midjourney',
    name: 'Midjourney',
    vendor: 'Midjourney',
    category: 'image_generation',
    primaryUseCases: [
      'Cinematic concept art & editorial illustration',
      'Architectural & product visualization',
      'Stylized photography & brand imagery',
    ],
    recommendedFormat: 'Descriptive visual phrase structure: [Subject & Action], [Environment & Atmosphere], [Lighting & Color Palette], [Camera/Lens & Composition], [Style/Medium] + [--ar, --stylize, --no flags]',
    knownLimitations: [
      'Does not respond well to conversational prose ("Please generate an image of...")',
      'Long lists of contradictory style keywords dilute visual coherence',
    ],
    dedicatedParameters: ['--ar (aspect ratio)', '--stylize (0-1000)', '--chaos', '--no (negative elements)', '--raw'],
    verifiedCapabilities: ['High Aesthetic Fidelity', 'Aspect Ratio Control', 'Negative Prompt Flags'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Strip conversational filler; use dense, concrete visual descriptors.',
      'Order terms by visual priority: Subject -> Environment -> Lighting -> Camera -> Style.',
      'Include explicit Midjourney flags (--ar, --stylize, --no) at the end.',
    ],
  },
  {
    id: 'openai-image',
    name: 'OpenAI Image Generation',
    vendor: 'OpenAI',
    category: 'image_generation',
    primaryUseCases: [
      'Accurate text-in-image rendering & UI mockups',
      'Complex multi-object spatial instruction following',
      'Photorealistic commercial photography',
    ],
    recommendedFormat: 'Clear natural-language scene brief specifying layout zones, exact quoted text if any, lighting, and material textures',
    knownLimitations: [
      'Overly fragmented keyword soup reduces spatial precision compared to structured prose',
    ],
    dedicatedParameters: ['size / aspect ratio', 'quality', 'background transparency'],
    verifiedCapabilities: ['Typography Rendering', 'Spatial Instruction Adherence', 'Multi-Element Scenes'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Use clear, natural descriptive sentences rather than tag soup.',
      'Put any text to be rendered inside exact quotation marks with font/placement guidance.',
    ],
  },
  {
    id: 'google-imagen',
    name: 'Google Imagen / Gemini Image',
    vendor: 'Google',
    category: 'image_generation',
    primaryUseCases: [
      'Photorealistic commercial & editorial imagery',
      'Studio product shots & architectural scenes',
      'Consistent stylistic rendering',
    ],
    recommendedFormat: 'Structured visual specification: Subject + Materials/Textures + Lighting Setup + Camera Framing + Color Mood',
    knownLimitations: [
      'Avoid vague quality buzzwords ("8k masterpiece") in favor of concrete optical & lighting traits',
    ],
    dedicatedParameters: ['aspectRatio', 'negative guidance (via phrasing)', 'lighting & lens spec'],
    verifiedCapabilities: ['Photorealism', 'Natural Lighting Physics', 'Detail Consistency'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Describe photographic optics (focal length, depth of field, aperture feel) and real lighting sources.',
      'Avoid buzzword clutter; focus on materials, textures, and composition.',
    ],
  },
  {
    id: 'flux',
    name: 'FLUX (Black Forest Labs)',
    vendor: 'Black Forest Labs',
    category: 'image_generation',
    primaryUseCases: [
      'Photorealistic portraits & editorial compositions',
      'Typography & graphic poster design',
      'Fine-grained lighting and material control',
    ],
    recommendedFormat: 'Rich natural-language visual narrative detailing subject pose, micro-textures, lighting direction, and optical framing',
    knownLimitations: [
      'Negative prompt syntax (like --no) is not universally supported in base FLUX APIs; phrase exclusions positively',
    ],
    dedicatedParameters: ['guidance scale', 'aspect ratio', 'steps / seed'],
    verifiedCapabilities: ['Natural Language Prompt Adherence', 'Skin & Material Realism', 'Text Rendering'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Write cohesive visual descriptions instead of weighted comma tags.',
      'Describe what SHOULD appear rather than relying on negative keyword lists.',
    ],
  },
  {
    id: 'stable-diffusion',
    name: 'Stable Diffusion (SDXL / SD 3.5)',
    vendor: 'Stability AI',
    category: 'image_generation',
    primaryUseCases: [
      'Customizable local/pipeline image synthesis',
      'Controlled composition with Positive + Negative prompts',
      'Consistent style & LoRA workflows',
    ],
    recommendedFormat: 'Dual block format: [Positive Prompt with weighted descriptors (term:1.2)] + [Explicit Negative Prompt block]',
    knownLimitations: [
      'Requires explicit negative prompt block to avoid anatomical or artifact issues in some checkpoints',
    ],
    dedicatedParameters: ['Positive Prompt', 'Negative Prompt', 'CFG Scale', 'Sampler/Steps', 'Weighting (tag:1.2)'],
    verifiedCapabilities: ['Dual Positive/Negative Prompting', 'Token Weighting', 'Pipeline Control'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Always provide two clearly separated blocks: Positive Prompt and Negative Prompt.',
      'Use clean visual descriptors and moderate emphasis weights only where essential.',
    ],
  },

  // C. Video Generation Models
  {
    id: 'openai-sora',
    name: 'OpenAI Sora',
    vendor: 'OpenAI',
    category: 'video_generation',
    primaryUseCases: [
      'Cinematic multi-beat short films & concept scenes',
      'Physics-grounded environmental storytelling',
      'Complex camera choreography',
    ],
    recommendedFormat: 'Temporal shot script: [Opening Frame & Subject] -> [Action Progression & Physics] -> [Camera Movement & Lens] -> [Lighting, Color & Pacing]',
    knownLimitations: [
      'Abrupt multi-scene cuts inside a single short prompt can reduce temporal continuity',
    ],
    dedicatedParameters: ['Duration / Aspect Ratio', 'Shot continuity notes', 'Camera path'],
    verifiedCapabilities: ['Temporal Motion Continuity', 'Complex Camera Trajectories', 'Photorealistic Simulation'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Describe motion chronologically over the clip duration (start -> middle -> end).',
      'Specify exact camera motion (dolly in, slow pan, aerial tracking) and physical interactions.',
    ],
  },
  {
    id: 'google-veo',
    name: 'Google Veo',
    vendor: 'Google',
    category: 'video_generation',
    primaryUseCases: [
      'High-definition cinematic video & commercial shots',
      'Consistent subject identity & synchronized atmosphere',
      'Shot-by-shot storyboard realization',
    ],
    recommendedFormat: 'Cinematography spec: [Shot Type & Camera Motion] + [Subject & Action Beats] + [Setting & Lighting] + [Audio/Ambience Cues] + [Visual Style]',
    knownLimitations: [
      'Overcrowding too many simultaneous character actions in 5-8s clips reduces clarity',
    ],
    dedicatedParameters: ['Aspect Ratio (16:9 / 9:16)', 'Shot pacing', 'Audio mood cues'],
    verifiedCapabilities: ['Cinematic Realism', 'Camera Term Understanding', 'Atmosphere & Audio Alignment'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Keep each shot focused on 1-2 clear visual actions with smooth pacing.',
      'Include cinematography cues (lens, framing, camera speed) and ambient atmosphere.',
    ],
  },
  {
    id: 'runway',
    name: 'Runway (Gen-3 / Gen-4)',
    vendor: 'Runway',
    category: 'video_generation',
    primaryUseCases: [
      'Directed film production & VFX pre-viz',
      'Controlled camera motion & subject choreography',
      'Commercial motion design',
    ],
    recommendedFormat: '[Camera Movement]: [Establishing Subject & Action]. [Secondary Environmental Motion]. [Lighting & Film Look].',
    knownLimitations: [
      'Conflicting camera verbs (e.g., static + rapid orbit) confuse motion vectors',
    ],
    dedicatedParameters: ['Camera Control vectors', 'Motion speed', 'Duration'],
    verifiedCapabilities: ['Directed Camera Motion', 'Text-to-Video & Image-to-Video', 'Film Color Grading'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Lead with primary camera movement and keep motion vectors physically consistent.',
      'Avoid contradictory camera instructions.',
    ],
  },
  {
    id: 'kling',
    name: 'Kling AI',
    vendor: 'Kuaishou',
    category: 'video_generation',
    primaryUseCases: [
      'Dynamic character motion & expressive action',
      'Realistic human & fluid physics scenes',
      'Social & commercial short video',
    ],
    recommendedFormat: '[Subject Appearance & Pose] + [Continuous Action Sequence] + [Environment & Lighting] + [Camera Framing & Speed]',
    knownLimitations: [
      'Vague action verbs produce unpredictable motion paths',
    ],
    dedicatedParameters: ['Creativity vs Relevance balance', 'Motion brush / Camera presets'],
    verifiedCapabilities: ['Fluid Human Motion', 'Extended Clip Duration', 'Dynamic Lighting'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Describe limb/body actions and physical direction explicitly.',
      'Maintain consistent lighting and background anchors across the sequence.',
    ],
  },
  {
    id: 'pika',
    name: 'Pika',
    vendor: 'Pika Labs',
    category: 'video_generation',
    primaryUseCases: [
      'Stylized short clips & creative visual effects',
      'Animation & product motion loops',
    ],
    recommendedFormat: '[Concise Subject + Action] + [Environment] + [Style] + [Camera Motion]',
    knownLimitations: [
      'Best suited to concise, focused single-action prompts rather than multi-scene scripts',
    ],
    dedicatedParameters: ['-camera', '-motion', '-fps', '-ar'],
    verifiedCapabilities: ['Stylized Motion', 'Focused Short Clips', 'Creative FX'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Keep prompts tight and centered on one primary visual transformation or motion.',
    ],
  },

  // D. Audio & Music Models
  {
    id: 'tts-voice',
    name: 'Text-to-Speech & Voice Design (Gemini TTS / ElevenLabs)',
    vendor: 'Multi-Provider Audio',
    category: 'audio_music',
    primaryUseCases: [
      'Narration, audiobooks & podcast voiceovers',
      'Multilingual IVR & accessibility speech',
      'Expressive dialogue scripts',
    ],
    recommendedFormat: '[Voice Persona & Acoustic Profile] + [Pacing, Pitch & Emotional Delivery] + [Annotated Script with Pause/Emphasis Cues]',
    knownLimitations: [
      'Unmarked abbreviations, numbers, or mixed scripts can cause mispronunciation',
    ],
    dedicatedParameters: ['Voice persona', 'Speaking rate', 'Pause markers / SSML or stage cues'],
    verifiedCapabilities: ['Expressive Prosody', 'Multi-Speaker Dialogue', 'Multilingual Pronunciation'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Define speaker persona, age/timbre, pacing, and emotional arc before the spoken script.',
      'Spell out ambiguous numbers/acronyms and include explicit pause cues.',
    ],
  },
  {
    id: 'stt-transcription',
    name: 'Speech-to-Text & Audio Analysis (Whisper / Gemini Transcribe)',
    vendor: 'Multi-Provider Audio',
    category: 'audio_music',
    primaryUseCases: [
      'High-accuracy multilingual transcription',
      'Speaker diarization & meeting summaries',
      'Domain terminology preservation',
    ],
    recommendedFormat: '[Domain Glossary & Proper Nouns] + [Formatting & Diarization Rules] + [Timestamp & Clean-up Policy]',
    knownLimitations: [
      'Technical jargon and brand names fail without an explicit vocabulary hint list',
    ],
    dedicatedParameters: ['Language hint', 'Speaker labels', 'Verbatim vs Clean-read mode'],
    verifiedCapabilities: ['Multilingual Transcription', 'Diarization', 'Structured Output'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Provide domain terms, speaker naming conventions, and punctuation/timestamp rules.',
    ],
  },
  {
    id: 'music-generation',
    name: 'AI Music Generation (Lyria / Suno / Udio)',
    vendor: 'Multi-Provider Music',
    category: 'audio_music',
    primaryUseCases: [
      'Original soundtracks & commercial background scores',
      'Genre-specific songs with lyrics & arrangement cues',
      'Adaptive game/video music beds',
    ],
    recommendedFormat: '[Genre & Subgenre] + [BPM, Key & Time Signature] + [Instrumentation & Mix] + [Vocal Style or Instrumental] + [Section Progression / Lyrics]',
    knownLimitations: [
      'Overloading 6+ conflicting genres produces muddy arrangements',
    ],
    dedicatedParameters: ['BPM / Tempo', 'Instrumentation tags', 'Structural tags ([Intro], [Verse], [Chorus])'],
    verifiedCapabilities: ['Full Arrangement Synthesis', 'Vocal & Instrumental Generation', 'Mood & Tempo Control'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Specify genre, tempo (BPM), lead instruments, mix texture, and structural progression cleanly.',
      'Use bracketed section markers if lyrics or song structure are included.',
    ],
  },
  {
    id: 'audio-editing',
    name: 'Audio Processing & Sound Design',
    vendor: 'Multi-Provider Audio',
    category: 'audio_music',
    primaryUseCases: [
      'Foley & sound effects synthesis',
      'Podcast mastering & noise-cleanup pipelines',
      'Spatial audio & acoustic ambience design',
    ],
    recommendedFormat: '[Acoustic Source & Material] + [Environment Reverb/Space] + [Dynamics & Frequency Balance] + [Target Loudness / Format]',
    knownLimitations: [
      'Abstract emotional words alone without physical acoustic descriptors yield generic results',
    ],
    dedicatedParameters: ['Target LUFS', 'Sample rate / Channels', 'Acoustic space cues'],
    verifiedCapabilities: ['SFX Specification', 'Acoustic Profiling', 'Mastering Directives'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Specify physical sound sources, room acoustics, transient sharpness, and delivery specs.',
    ],
  },

  // E. Coding & Software Dev Tools
  {
    id: 'cursor',
    name: 'Cursor AI (Agent / Composer)',
    vendor: 'Anysphere',
    category: 'coding_dev',
    primaryUseCases: [
      'Multi-file repository refactoring & feature building',
      'Context-aware TypeScript/Python/Full-stack implementation',
      'Automated test writing & bug fixing',
    ],
    recommendedFormat: 'Engineering Spec: [Context & Existing Files] -> [Architecture & File Plan] -> [Typed Contracts] -> [Edge Cases & Security] -> [Verification Commands]',
    knownLimitations: [
      'Without explicit file-scope boundaries, agents may refactor unrelated working modules',
    ],
    dedicatedParameters: ['@codebase / @files references', '.cursorrules alignment', 'Test verification command'],
    verifiedCapabilities: ['Multi-File Edits', 'Terminal Verification', 'Repository Indexing'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Define exact target files, boundaries ("do not break X"), tech stack versions, and verification commands.',
      'Require type safety, modular structure, and unit tests.',
    ],
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    vendor: 'Anthropic',
    category: 'coding_dev',
    primaryUseCases: [
      'Autonomous CLI software engineering & debugging',
      'End-to-end feature implementation with test suites',
      'Security audits & codebase migrations',
    ],
    recommendedFormat: 'XML/Markdown Engineering Brief: <goal>, <codebase_constraints>, <implementation_plan>, <security_requirements>, <acceptance_criteria>',
    knownLimitations: [
      'Needs explicit acceptance tests and non-goals to prevent scope creep',
    ],
    dedicatedParameters: ['CLAUDE.md conventions', 'Verification gate commands', 'Scoped file boundaries'],
    verifiedCapabilities: ['Terminal Tool Execution', 'Codebase Exploration', 'Test-Driven Verification'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Structure with clear architectural invariants, explicit non-goals, and concrete acceptance tests.',
      'Mandate running build/lint/test commands after edits.',
    ],
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    vendor: 'GitHub / Microsoft',
    category: 'coding_dev',
    primaryUseCases: [
      'Inline code completion & function synthesis',
      'PR reviews, unit test generation & refactoring',
      'IDE chat debugging',
    ],
    recommendedFormat: 'Focused Task Spec: [Language/Framework Version] + [Function/Module Contract] + [Input/Output Types] + [Test Cases]',
    knownLimitations: [
      'Less effective with massive ambiguous multi-repo prompts compared to scoped module-level specs',
    ],
    dedicatedParameters: ['copilots-instructions.md', 'Workspace context', 'Type signatures'],
    verifiedCapabilities: ['IDE Context Awareness', 'Test Generation', 'Incremental Refactoring'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Keep requests tightly scoped to clear interfaces, types, and expected behavior.',
    ],
  },
  {
    id: 'openai-codex',
    name: 'OpenAI Codex CLI',
    vendor: 'OpenAI',
    category: 'coding_dev',
    primaryUseCases: [
      'Sandboxed autonomous coding tasks',
      'Automated test-fix loops & migrations',
      'CLI tooling and backend services',
    ],
    recommendedFormat: 'Deterministic Task Spec: [Objective] + [Environment & Stack] + [Exact Requirements] + [Constraints] + [Pass/Fail Test Suite]',
    knownLimitations: [
      'Requires deterministic pass/fail verification criteria to self-correct reliably',
    ],
    dedicatedParameters: ['AGENTS.md rules', 'Deterministic test commands', 'Sandbox constraints'],
    verifiedCapabilities: ['Autonomous Execution', 'Test-Fix Iteration', 'Patch Generation'],
    version: '2026-Q4 Verified Profile',
    lastUpdated: '2026-11-15',
    promptingDirectives: [
      'Provide unambiguous acceptance checks, lint/build commands, and file path conventions.',
    ],
  },
];

export const MODEL_CATEGORY_META: Record<
  ModelCategory,
  { labelFa: string; labelEn: string; code: string }
> = {
  text_reasoning: {
    code: 'A',
    labelFa: 'مدل‌های متنی و استدلالی',
    labelEn: 'Text & Reasoning Models',
  },
  image_generation: {
    code: 'B',
    labelFa: 'مدل‌های تولید تصویر',
    labelEn: 'Image Generation Models',
  },
  video_generation: {
    code: 'C',
    labelFa: 'مدل‌های تولید ویدئو',
    labelEn: 'Video Generation Models',
  },
  audio_music: {
    code: 'D',
    labelFa: 'مدل‌های صوتی و موسیقی',
    labelEn: 'Audio & Music Models',
  },
  coding_dev: {
    code: 'E',
    labelFa: 'ابزارهای برنامه‌نویسی و توسعه',
    labelEn: 'Coding & Dev Tools',
  },
};

export const BUILT_IN_CATEGORIES = [
  'Software Development',
  'Web Design',
  'Cybersecurity',
  'AI & Machine Learning',
  'Data Analysis',
  'Business',
  'Marketing',
  'Content Creation',
  'Image Generation',
  'Video Generation',
  'Academic Research',
  'Education',
  'Productivity',
  'Other',
];

export function findModelProfile(
  modelId: string,
  customModels: ModelProfile[] = []
): ModelProfile {
  return (
    customModels.find((m) => m.id === modelId) ||
    BUILT_IN_MODELS.find((m) => m.id === modelId) ||
    BUILT_IN_MODELS[0]
  );
}
