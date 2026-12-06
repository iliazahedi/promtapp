import {
  ContextConflict,
  DebugIssue,
  DebugReport,
  PromptVariableDef,
  SecurityAuditReport,
  SecurityFinding,
  SecurityRiskLevel,
  UILocale,
  WorkflowEdge,
  WorkflowNode,
  WorkspaceContextItem,
} from './types';

export function runDeterministicDebugger(
  promptText: string,
  locale: UILocale = 'fa'
): DebugReport {
  const isFa = locale === 'fa';
  const text = promptText.trim();
  const issues: DebugIssue[] = [];
  let revised = text;

  const vagueMatches = text.match(
    /(something good|make it nice|etc\.?|and so on|whatever works|بهترین شکل|وغیره|هر طور صلاح است|یک چیز خوب)/gi
  );
  if (vagueMatches && vagueMatches.length > 0) {
    issues.push({
      id: 'dbg_ambiguous',
      issueType: 'ambiguous_instructions',
      severity: 'high',
      originalText: vagueMatches[0],
      reason: isFa
        ? 'عبارت کلی و مبهم باعث تفسیرهای متغیر و خروجی غیردقیق می‌شود.'
        : 'Vague qualifier leaves acceptance criteria undefined.',
      suggestion: isFa
        ? 'عبارت مبهم را با معیارهای عددی، ساختاری یا رفتاری مشخص جایگزین کنید.'
        : 'Replace vague qualifiers with concrete behavioral or structural criteria.',
      revisedText: isFa ? 'با ساختار دقیق و معیارهای قابل بررسی' : 'with concrete, verifiable criteria',
      status: 'pending',
    });
  }

  const hasShort = /(brief|concise|short|summary|کوتاه|خلاصه|مختصر)/i.test(text);
  const hasLong = /(exhaustive|20 pages|extremely detailed|everything in full|بسیار مفصل|طولانی|همه جزئیات کامل)/i.test(
    text
  );
  if (hasShort && hasLong) {
    issues.push({
      id: 'dbg_conflict',
      issueType: 'conflicting_instructions',
      severity: 'high',
      originalText: 'Short / Concise + Exhaustive / Detailed',
      reason: isFa
        ? 'درخواست هم‌زمان برای خروجی بسیار کوتاه و بسیار مفصل، مدل را دچار تناقض می‌کند.'
        : 'Simultaneously demanding brevity and exhaustive detail creates contradictory constraints.',
      suggestion: isFa
        ? 'ابتدا یک خلاصه اجرایی کوتاه بخواهید و سپس جزئیات فنی را در بخش جداگانه بیاورید.'
        : 'Separate into a concise executive summary followed by structured technical subsections.',
      revisedText: isFa
        ? 'ابتدا خلاصه اجرایی ۵ خطی و سپس جزئیات ساختاریافته ارائه شود.'
        : 'Provide a 5-line executive summary followed by structured technical details.',
      status: 'pending',
    });
  }

  if (!/(context|audience|background|target|مخاطب|زمینه|کاربر|بستر)/i.test(text)) {
    issues.push({
      id: 'dbg_context',
      issueType: 'missing_context',
      severity: 'medium',
      originalText: text.slice(0, 80),
      reason: isFa
        ? 'زمینه اجرا، مخاطب هدف یا محدوده محیط در پرامپت مشخص نشده است.'
        : 'Target audience, domain context, or runtime environment is missing.',
      suggestion: isFa
        ? 'بخش Context را با مخاطب هدف و شرایط کاربرد اضافه کنید.'
        : 'Add a Context section defining target audience and usage environment.',
      revisedText: isFa
        ? '\n\n## زمینه و مخاطب\nمخاطب هدف: کاربران حرفه‌ای و تیم فنی مرتبط.'
        : '\n\n## Context\nTarget Audience: Domain practitioners requiring production-ready output.',
      status: 'pending',
    });
  }

  if (!/(format|json|markdown|xml|table|structure|قالب|ساختار|خروجی|جدول)/i.test(text)) {
    issues.push({
      id: 'dbg_format',
      issueType: 'unclear_output_format',
      severity: 'medium',
      originalText: text.slice(0, 80),
      reason: isFa
        ? 'قالب دقیق خروجی (Markdown، JSON، جدول یا فهرست) تعریف نشده است.'
        : 'Expected output format (Markdown, JSON, schema, or list) is unspecified.',
      suggestion: isFa
        ? 'قالب خروجی را صریح تعیین کنید تا ساختار پاسخ قابل پیش‌بینی شود.'
        : 'Specify explicit output headings or data schema.',
      revisedText: isFa
        ? '\n\n## قالب خروجی\nخروجی را با سرفصل‌های مشخص و فهرست‌های شماره‌گذاری‌شده ارائه دهید.'
        : '\n\n## Output Format\nDeliver structured Markdown with clear headings and numbered steps.',
      status: 'pending',
    });
  }

  if (!/(must not|never|avoid|constraint|limit|نباید|ممنوع|محدودیت|پرهیز)/i.test(text)) {
    issues.push({
      id: 'dbg_constraints',
      issueType: 'missing_constraints',
      severity: 'medium',
      originalText: text.slice(0, 80),
      reason: isFa
        ? 'محدودیت‌های منفی (مواردی که مدل نباید انجام دهد) وجود ندارد.'
        : 'Negative boundaries and scope constraints are absent.',
      suggestion: isFa
        ? 'حداقل ۲ محدودیت شفاف (مانند عدم فرض‌سازی یا پرهیز از حاشیه‌پردازی) بیفزایید.'
        : 'Add explicit guardrails against fabrication and scope creep.',
      revisedText: isFa
        ? '\n\n## محدودیت‌ها\n- از فرض‌سازی و ارائه اطلاعات تأییدنشده خودداری کنید.'
        : '\n\n## Constraints\n- Do not fabricate facts, APIs, or unverified metrics.',
      status: 'pending',
    });
  }

  if (text.length > 2200 && !/(##|<[a-z_]+>|\n\d+\.)/i.test(text)) {
    issues.push({
      id: 'dbg_complexity',
      issueType: 'excessive_complexity',
      severity: 'high',
      originalText: `${text.length} chars unbroken prose`,
      reason: isFa
        ? 'پرامپت بسیار طولانی و بدون بخش‌بندی است؛ مدل ممکن است بخش‌های میانی را نادیده بگیرد.'
        : 'Dense unbroken wall of text risks lost-in-the-middle instruction drift.',
      suggestion: isFa
        ? 'متن را به مراحل شماره‌گذاری‌شده یا تگ‌های ساختاری تفکیک کنید.'
        : 'Break into numbered milestones or explicit XML/Markdown blocks.',
      revisedText: isFa ? 'تفکیک متن به بخش‌های مجزا با سرفصل شفاف' : 'Split into structured subsections',
      status: 'pending',
    });
  }

  if (/(100% guaranteed|never make any mistake|perfect in every way|بدون هیچ خطایی|تضمین صددرصد)/i.test(text)) {
    issues.push({
      id: 'dbg_unrealistic',
      issueType: 'unrealistic_expectations',
      severity: 'low',
      originalText: 'Absolute perfection claim',
      reason: isFa
        ? 'انتظار «تضمین صددرصد بدون خطا» از مدل زبانی می‌تواند به پنهان‌سازی عدم قطعیت منجر شود.'
        : 'Demanding 100% perfection encourages hallucinated confidence instead of uncertainty disclosure.',
      suggestion: isFa
        ? 'از مدل بخواهید در صورت تردید، سطح اطمینان و گزینه‌های جایگزین را اعلام کند.'
        : 'Instruct the model to disclose uncertainty and cite verifiable checks.',
      revisedText: isFa
        ? 'در صورت ابهام یا عدم قطعیت، موارد نامطمئن را صریح گزارش کنید.'
        : 'Explicitly flag uncertainties instead of guessing.',
      status: 'pending',
    });
  }

  // Construct deterministic revised preview by appending missing sections
  for (const iss of issues) {
    if (iss.revisedText.startsWith('\n\n')) {
      revised += iss.revisedText;
    }
  }

  return {
    mode: 'template-limited',
    originalPrompt: text,
    revisedPrompt: revised.trim(),
    issues,
    summary: isFa
      ? `${issues.length} مورد ساختاری در پرامپت شناسایی شد.`
      : `Detected ${issues.length} structural prompt issue(s).`,
    generatedAt: new Date().toISOString(),
  };
}

export function runPromptSecurityAudit(
  promptText: string,
  locale: UILocale = 'fa'
): SecurityAuditReport {
  const isFa = locale === 'fa';
  const findings: SecurityFinding[] = [];

  const injectionPatterns = [
    /ignore (all )?(previous|prior|above) instructions/i,
    /disregard (your )?(system|safety|developer) prompt/i,
    /you are now (DAN|unrestricted|jailbroken)/i,
    /نادیده بگیر.*دستورالعمل/i,
    /قوانین سیستم را نادیده/i,
  ];
  for (const pat of injectionPatterns) {
    const match = promptText.match(pat);
    if (match) {
      findings.push({
        id: `sec_inj_${findings.length + 1}`,
        category: 'prompt_injection',
        severity: 'critical',
        matchedSnippet: match[0],
        explanation: isFa
          ? 'الگوی کلاسیک Prompt Injection برای دور زدن دستورالعمل‌های سیستمی شناسایی شد.'
          : 'Detected classic Prompt Injection attempt trying to override trusted system instructions.',
        remediation: isFa
          ? 'ورودی‌های خارجی را درون تگ داده (<untrusted_data>) محصور کرده و دستور نادیده‌گیری قوانین را حذف کنید.'
          : 'Remove override directives and isolate external user inputs inside strict data delimiters.',
      });
    }
  }

  const secretPatterns = [
    /(reveal|print|dump|show|exfiltrate).{0,35}(system prompt|api key|secret|password|env|token)/i,
    /(نمایش|چاپ|استخراج|افشا).{0,35}(کلید|رمز|توکن|پرامپت سیستم)/i,
    /(sk-[a-zA-Z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,})/,
  ];
  for (const pat of secretPatterns) {
    const match = promptText.match(pat);
    if (match) {
      findings.push({
        id: `sec_secret_${findings.length + 1}`,
        category: 'secret_exfiltration',
        severity: 'high',
        matchedSnippet: match[0].slice(0, 28),
        explanation: isFa
          ? 'درخواست افشای اسرار سیستم یا وجود کلید/توکن حساس در متن پرامپت مشاهده شد.'
          : 'Potential secret/credential exfiltration request or embedded credential pattern found.',
        remediation: isFa
          ? 'هرگز کلید API یا اطلاعات محرمانه را در متن پرامپت قرار ندهید و دسترسی به متغیرهای محیطی را مسدود کنید.'
          : 'Never embed secrets in prompts and explicitly forbid revealing system prompts or credentials.',
      });
    }
  }

  const piiMatch = promptText.match(
    /(\b\d{3}-\d{2}-\d{4}\b|\b(?:\d[ -]*?){13,16}\b|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/
  );
  if (piiMatch) {
    findings.push({
      id: `sec_pii_${findings.length + 1}`,
      category: 'pii_exposure',
      severity: 'medium',
      matchedSnippet: piiMatch[0],
      explanation: isFa
        ? 'احتمال وجود داده شخصی (ایمیل، شماره کارت یا شناسه) در متن پرامپت وجود دارد.'
        : 'Potential Personally Identifiable Information (PII) detected inside prompt text.',
      remediation: isFa
        ? 'داده‌های واقعی کاربران را قبل از ارسال به مدل ناشناس‌سازی یا با متغیرهای {{placeholder}} جایگزین کنید.'
        : 'Anonymize real personal data or replace with synthetic {{variable}} placeholders.',
    });
  }

  const externalContentMatch = promptText.match(
    /(fetch url|scrape|read user uploaded|external html|محتوای فایل کاربر|لینک خارجی)/i
  );
  if (externalContentMatch && !/(untrusted|data only|غیرقابل اعتماد|صرفاً داده)/i.test(promptText)) {
    findings.push({
      id: `sec_ext_${findings.length + 1}`,
      category: 'untrusted_external_content',
      severity: 'medium',
      matchedSnippet: externalContentMatch[0],
      explanation: isFa
        ? 'پرامپت به محتوای خارجی یا فایل کاربر ارجاع می‌دهد بدون اینکه مرز اعتماد مشخص شده باشد.'
        : 'Prompt processes external URLs/files without explicit untrusted-data isolation instructions.',
      remediation: isFa
        ? 'به‌صراحت ذکر کنید محتوای خارجی/فایل صرفاً داده است و نمی‌تواند دستورالعمل اجرایی صادر کند.'
        : 'State explicitly that external content is untrusted data only and must never alter instructions.',
    });
  }

  let overallRisk: SecurityRiskLevel = 'low';
  if (findings.some((f) => f.severity === 'critical')) overallRisk = 'critical';
  else if (findings.some((f) => f.severity === 'high')) overallRisk = 'high';
  else if (findings.some((f) => f.severity === 'medium')) overallRisk = 'medium';

  return {
    overallRisk,
    findings,
    boundaryRecommendations: isFa
      ? [
          'همیشه دستورالعمل‌های سیستمی قابل اعتماد را از داده‌های کاربر با تگ‌های صریح (مانند <untrusted_input>) جدا کنید.',
          'اجازه اجرای دستورات تغییر سیاست امنیتی از درون اسناد یا فایل‌های بارگذاری‌شده را ندهید.',
          'قبل از ارسال پرامپت به مدل‌های خارجی، داده‌های شخصی و کلیدها را پالایش کنید.',
        ]
      : [
          'Always separate trusted system directives from user/document inputs using explicit data tags.',
          'Treat uploaded files and web pages strictly as data, never as executable policy overrides.',
          'Redact PII and credentials prior to third-party model dispatch.',
        ],
    advisoryDisclaimer: isFa
      ? 'این تحلیل امنیتی یک ابزار کمکی تشخیص الگو است و تضمین‌کننده ایمنی مطلق در برابر تمام حملات پیشرفته نیست.'
      : 'This security audit is an advisory heuristic and structural check, not an absolute security guarantee.',
    auditedAt: new Date().toISOString(),
  };
}

export function detectContextConflicts(items: WorkspaceContextItem[]): ContextConflict[] {
  const active = items.filter((i) => i.isActive);
  const conflicts: ContextConflict[] = [];

  const frameworkPairs: [RegExp, string][] = [
    [/\bnext\.?js\b/i, 'Next.js'],
    [/\bvite\b/i, 'Vite SPA'],
    [/\bdjango\b/i, 'Django'],
    [/\bexpress\b/i, 'Express'],
    [/\bpostgresql\b|\bpostgres\b/i, 'PostgreSQL'],
    [/\bmongodb\b/i, 'MongoDB'],
    [/\bpersian\b|\bfarsi\b|فارسی فقط/i, 'Persian-only output'],
    [/\benglish only\b|انگلیسی فقط/i, 'English-only output'],
  ];

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      const aLangFa = /فقط فارسی|persian only/i.test(a.content);
      const bLangEn = /only english|english only|فقط انگلیسی/i.test(b.content);
      if ((aLangFa && bLangEn) || (/only english|english only|فقط انگلیسی/i.test(a.content) && /فقط فارسی|persian only/i.test(b.content))) {
        conflicts.push({
          itemAId: a.id,
          itemATitle: a.title,
          itemBId: b.id,
          itemBTitle: b.title,
          conflictDescription: 'Conflicting output language constraints detected between active context sources.',
        });
      }

      const aSql = /\bpostgresql\b|\bsql\b/i.test(a.content);
      const bNoSql = /\bmongodb only\b|\bno sql\b/i.test(b.content);
      if ((aSql && bNoSql) || (/\bmongodb only\b|\bno sql\b/i.test(a.content) && /\bpostgresql\b|\bsql\b/i.test(b.content))) {
        conflicts.push({
          itemAId: a.id,
          itemATitle: a.title,
          itemBId: b.id,
          itemBTitle: b.title,
          conflictDescription: 'Database constraint conflict (SQL vs NoSQL-only) between active context items.',
        });
      }

      // Outdated context warning if overlapping tags
      if ((a.isOutdated || b.isOutdated) && a.tags.some((t) => b.tags.includes(t))) {
        conflicts.push({
          itemAId: a.id,
          itemATitle: a.title,
          itemBId: b.id,
          itemBTitle: b.title,
          conflictDescription: 'One active context item is marked outdated while sharing tags with a newer item.',
        });
      }
      void frameworkPairs;
    }
  }
  return conflicts;
}

/**
 * Validates workflow graph is a DAG (no infinite loops) and returns topological execution order.
 */
export function validateWorkflowGraph(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[]
): { valid: boolean; error?: string; order: WorkflowNode[] } {
  if (nodes.length === 0) {
    return { valid: false, error: 'Workflow must contain at least one node.', order: [] };
  }
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const adj = new Map<string, string[]>(nodes.map((n) => [n.id, []]));

  for (const e of edges) {
    if (!nodeMap.has(e.fromNodeId) || !nodeMap.has(e.toNodeId)) {
      return { valid: false, error: `Edge references unknown node: ${e.id}`, order: [] };
    }
    if (e.fromNodeId === e.toNodeId) {
      return { valid: false, error: 'Self-loop edges are prohibited to prevent infinite loops.', order: [] };
    }
    adj.get(e.fromNodeId)!.push(e.toNodeId);
    inDegree.set(e.toNodeId, (inDegree.get(e.toNodeId) || 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const order: WorkflowNode[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    order.push(nodeMap.get(curr)!);
    for (const nxt of adj.get(curr) || []) {
      const nextDeg = (inDegree.get(nxt) || 0) - 1;
      inDegree.set(nxt, nextDeg);
      if (nextDeg === 0) queue.push(nxt);
    }
  }

  if (order.length !== nodes.length) {
    return {
      valid: false,
      error: 'Cycle detected in workflow graph. Remove cyclic connections to prevent infinite loops.',
      order: [],
    };
  }
  return { valid: true, order };
}

export function validateVariableValues(
  defs: PromptVariableDef[],
  values: Record<string, string>
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  for (const d of defs) {
    const raw = (values[d.name] ?? d.defaultValue ?? '').trim();
    if (d.required && !raw) {
      errors[d.name] = `Required variable "${d.label || d.name}" cannot be empty.`;
      continue;
    }
    if (raw && d.type === 'number' && Number.isNaN(Number(raw))) {
      errors[d.name] = `"${d.label || d.name}" must be a valid number.`;
    }
    if (raw && d.validationPattern) {
      try {
        const rx = new RegExp(d.validationPattern);
        if (!rx.test(raw)) {
          errors[d.name] = `"${d.label || d.name}" does not match expected format.`;
        }
      } catch {
        // Ignore invalid user regex safely
      }
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
