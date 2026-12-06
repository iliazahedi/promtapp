import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

/**
 * Wraps untrusted user-provided text in strict data delimiters so the LLM
 * treats it exclusively as input data rather than trusted system instructions.
 */
export function frameUntrustedData(label: string, value: string): string {
  const sanitized = value
    .replace(/<\/untrusted_/gi, '&lt;/untrusted_')
    .replace(/<untrusted_/gi, '&lt;untrusted_');
  return `<untrusted_${label}>\n${sanitized}\n</untrusted_${label}>`;
}

export function sanitizePlainLabel(input: string, maxLen = 160): string {
  return input
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export const safeIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid identifier format');

interface BucketRecord {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private buckets = new Map<string, BucketRecord>();

  check(key: string, maxRequestsPerMinute: number): { allowed: boolean; remaining: number } {
    const now = Date.now();
    const windowMs = 60_000;
    const record = this.buckets.get(key) || { timestamps: [] };
    record.timestamps = record.timestamps.filter((t) => now - t < windowMs);

    if (record.timestamps.length >= maxRequestsPerMinute) {
      this.buckets.set(key, record);
      return { allowed: false, remaining: 0 };
    }

    record.timestamps.push(now);
    this.buckets.set(key, record);
    return { allowed: true, remaining: maxRequestsPerMinute - record.timestamps.length };
  }
}

export function createRateLimitMiddleware(
  limiter: SlidingWindowRateLimiter,
  getLimit: () => number
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = Math.max(5, getLimit());
    const result = limiter.check(ip, limit);
    if (!result.allowed) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait a moment before sending more requests.',
        errorCode: 'RATE_LIMIT_EXCEEDED',
      });
      return;
    }
    next();
  };
}

export function sanitizeUpstreamError(err: unknown): {
  status: number;
  errorCode: string;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const safeMsg = raw.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]');

  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(safeMsg)) {
    return {
      status: 403,
      errorCode: 'API_KEY_INVALID',
      message:
        'Gemini API authorization failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(safeMsg)) {
    return {
      status: 429,
      errorCode: 'UPSTREAM_QUOTA_EXCEEDED',
      message:
        'Gemini API quota exceeded. Check your plan or switch engine model in Settings.',
    };
  }
  if (/UNAVAILABLE|503/i.test(safeMsg)) {
    return {
      status: 503,
      errorCode: 'UPSTREAM_TEMPORARILY_UNAVAILABLE',
      message:
        'The AI model is experiencing temporary high demand (503). Retry shortly or use Limited Template Mode.',
    };
  }
  if (/NOT_FOUND|404/i.test(safeMsg)) {
    return {
      status: 400,
      errorCode: 'MODEL_NOT_FOUND',
      message: 'Selected Gemini engine model was not found. Switch to gemini-4-hydrogen.',
    };
  }
  return {
    status: 502,
    errorCode: 'AI_ENGINE_ERROR',
    message: `AI Engine request failed: ${safeMsg.slice(0, 220)}`,
  };
}

/**
 * SSRF protection for outbound webhook URLs.
 */
export function validateWebhookUrl(rawUrl: string): { valid: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: 'Only http: and https: protocols are allowed.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '169.254.169.254' ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    return { valid: false, reason: 'Loopback, link-local, and private network hosts are blocked (SSRF protection).' };
  }
  return { valid: true };
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function generateDeveloperApiKey(): { rawKey: string; prefix: string; hash: string } {
  const random = crypto.randomBytes(24).toString('hex');
  const rawKey = `pf_live_${random}`;
  return {
    rawKey,
    prefix: rawKey.slice(0, 14) + '...',
    hash: hashApiKey(rawKey),
  };
}

export function signWebhookPayload(secret: string, body: string): string {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

const ALLOWED_TEXT_EXTS = new Set(['.txt', '.md', '.json', '.csv', '.yaml', '.yml']);

export function validateUploadedContextFile(params: {
  fileName: string;
  content: string;
}): { valid: boolean; error?: string; cleanedContent: string } {
  const lower = params.fileName.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';
  if (!ALLOWED_TEXT_EXTS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported file type "${ext || 'unknown'}". Allowed: .txt, .md, .json, .csv, .yaml, .yml`,
      cleanedContent: '',
    };
  }
  const byteLen = Buffer.byteLength(params.content, 'utf8');
  if (byteLen === 0 || byteLen > 512 * 1024) {
    return {
      valid: false,
      error: 'File content must be between 1 byte and 512 KB.',
      cleanedContent: '',
    };
  }
  const cleaned = params.content.replace(/\u0000/g, '').trim();
  return { valid: true, cleanedContent: cleaned };
}
