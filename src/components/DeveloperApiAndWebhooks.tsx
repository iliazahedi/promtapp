import React, { useEffect, useState } from 'react';
import { UILocale, WebhookConfig, WebhookDeliveryLog, WebhookEventType } from '../core/types';
import { apiClient } from '../services/apiClient';
import { Copy, Key, Play, Plus, RotateCw, ShieldAlert, Trash2, Webhook } from 'lucide-react';

interface DeveloperApiAndWebhooksProps {
  locale: UILocale;
  actorRole: string;
}

const ALL_WEBHOOK_EVENTS: WebhookEventType[] = [
  'prompt.generated',
  'prompt.optimized',
  'test.completed',
  'workflow.completed',
  'workflow.failed',
];

export const DeveloperApiAndWebhooks: React.FC<DeveloperApiAndWebhooksProps> = ({
  locale,
  actorRole,
}) => {
  const isFa = locale === 'fa';
  const [apiKeys, setApiKeys] = useState<
    Array<{
      id: string;
      name: string;
      keyPrefix: string;
      scopes: string[];
      isRevoked: boolean;
      requestsCount: number;
      lastUsedAt?: string;
      createdAt: string;
    }>
  >([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<WebhookDeliveryLog[]>([]);

  const [keyName, setKeyName] = useState('');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState<WebhookEventType[]>(['prompt.generated']);

  // Live API v1 tester
  const [testEndpoint, setTestEndpoint] = useState<'/api/v1/evaluate' | '/api/v1/analyze' | '/api/v1/generate'>('/api/v1/evaluate');
  const [testBearerKey, setTestBearerKey] = useState('');
  const [testPayload, setTestPayload] = useState(
    '{"promptText":"<role>Senior Architect</role><objective>Build API</objective>","targetModelId":"anthropic-claude"}'
  );
  const [testResponse, setTestResponse] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOverview = async () => {
    if (actorRole !== 'admin') return;
    try {
      const res = await apiClient.getDeveloperOverview();
      setApiKeys(res.apiKeys);
      setWebhooks(res.webhooks);
      setWebhookLogs(res.webhookLogs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load developer overview');
    }
  };

  useEffect(() => {
    loadOverview();
  }, [actorRole]);

  if (actorRole !== 'admin') {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 flex items-center gap-3 text-sm text-amber-700 dark:text-amber-300">
        <ShieldAlert className="w-5 h-5 shrink-0" />
        <span>
          {isFa
            ? 'مدیریت کلیدهای API توسعه‌دهندگان و وب‌هوک‌ها نیازمند نقش Admin است. نقش فعال را از نوار کناری تغییر دهید.'
            : 'Developer API Keys & Webhooks management requires Admin role. Switch role in the sidebar.'}
        </span>
      </div>
    );
  }

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setRevealedKey(null);
    try {
      const res = await apiClient.createDeveloperKey({
        name: keyName,
        scopes: ['generate', 'optimize', 'analyze', 'evaluate', 'convert'],
      });
      setRevealedKey(res.oneTimeRawKey);
      setTestBearerKey(res.oneTimeRawKey);
      setKeyName('');
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create API key');
    }
  };

  const handleRevokeKey = async (id: string) => {
    await apiClient.revokeDeveloperKey(id);
    await loadOverview();
  };

  const handleRotateKey = async (id: string) => {
    setErrorMsg(null);
    setRevealedKey(null);
    try {
      const res = await apiClient.rotateDeveloperKey(id);
      setRevealedKey(res.oneTimeRawKey);
      setTestBearerKey(res.oneTimeRawKey);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to rotate API key');
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiClient.createWebhook({ name: whName, url: whUrl, events: whEvents });
      setWhName('');
      setWhUrl('');
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Webhook validation failed');
    }
  };

  const handleRunV1Test = async () => {
    setTestResponse('');
    try {
      const res = await fetch(testEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${testBearerKey.trim()}`,
        },
        body: testPayload,
      });
      const json = await res.json();
      setTestResponse(`HTTP ${res.status}\n${JSON.stringify(json, null, 2)}`);
      await loadOverview();
    } catch (err) {
      setTestResponse(err instanceof Error ? err.message : 'Request failed');
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Developer API Keys */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Key className="w-4 h-4 text-blue-500" />
            <span>{isFa ? 'کلیدهای API پلتفرم (/api/v1/*)' : 'Platform Developer API Keys (/api/v1/*)'}</span>
          </h2>
          <p className="text-xs text-slate-500">
            {isFa
              ? 'کلیدهای pf_live_* به صورت هش SHA-256 ذخیره می‌شوند و برای فراخوانی سرویس‌های بیرونی کاربرد دارند.'
              : 'Keys are stored hashed (SHA-256) and authenticate external calls to /api/v1/* endpoints.'}
          </p>

          <form onSubmit={handleCreateKey} className="flex gap-2">
            <input
              type="text"
              required
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder={isFa ? 'نام کلید (مثلاً CI Pipeline)' : 'Key label (e.g. CI Pipeline)'}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'صدور کلید' : 'Create Key'}</span>
            </button>
          </form>

          {revealedKey && (
            <div className="p-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 space-y-1.5">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {isFa
                  ? 'کلید یک‌بار نمایش داده می‌شود — همین الان کپی کنید:'
                  : 'One-Time Secret Reveal — copy now:'}
              </div>
              <div className="flex items-center justify-between gap-2 font-mono text-xs bg-white dark:bg-[#0B0E14] p-2 rounded">
                <span className="truncate">{revealedKey}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(revealedKey)}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {apiKeys.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F131C] text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {k.name} {k.isRevoked && <span className="text-rose-500">(Revoked)</span>}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {k.keyPrefix} · {k.requestsCount} reqs
                  </div>
                </div>
                {!k.isRevoked && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRotateKey(k.id)}
                      className="px-2.5 py-1 rounded border border-blue-500/30 text-blue-500 text-[11px] flex items-center gap-1"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>{isFa ? 'چرخش' : 'Rotate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRevokeKey(k.id)}
                      className="px-2.5 py-1 rounded border border-rose-500/30 text-rose-500 text-[11px]"
                    >
                      {isFa ? 'لغو' : 'Revoke'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Webhooks */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Webhook className="w-4 h-4 text-blue-500" />
            <span>{isFa ? 'وب‌هوک‌ها با امضای HMAC و ضد SSRF' : 'Signed Webhooks (SSRF Protected)'}</span>
          </h2>

          <form onSubmit={handleCreateWebhook} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder={isFa ? 'نام وب‌هوک' : 'Webhook name'}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
              <input
                type="url"
                required
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://hooks.example.com/promptforge"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-1.5 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ALL_WEBHOOK_EVENTS.map((ev) => {
                const active = whEvents.includes(ev);
                return (
                  <button
                    key={ev}
                    type="button"
                    onClick={() =>
                      setWhEvents((prev) =>
                        prev.includes(ev) ? (prev.length > 1 ? prev.filter((x) => x !== ev) : prev) : [...prev, ev]
                      )
                    }
                    className={`px-2 py-1 rounded border text-[11px] font-mono ${
                      active
                        ? 'border-blue-500 bg-blue-500/10 text-blue-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isFa ? 'ثبت وب‌هوک' : 'Register Webhook'}</span>
            </button>
          </form>

          <div className="space-y-2">
            {webhooks.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F131C] text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{w.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    {w.url} · {w.events.join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.deleteWebhook(w.id);
                    await loadOverview();
                  }}
                  className="p-1 text-rose-500 hover:bg-rose-500/10 rounded shrink-0"
                  aria-label="Delete webhook"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {webhookLogs.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 max-h-32 overflow-y-auto text-[11px] font-mono">
              {webhookLogs.slice(0, 8).map((l) => (
                <div key={l.id} className="text-slate-500">
                  {l.event} → {l.status} {l.httpStatus ? `(${l.httpStatus})` : ''} {l.error || ''}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interactive API v1 Tester & Docs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {isFa ? 'مستندات و تست زنده API v1' : 'Interactive /api/v1/* Endpoints Tester'}
        </h2>
        <div className="text-xs text-slate-500 font-mono">
          POST /api/v1/generate · /api/v1/optimize · /api/v1/analyze · /api/v1/evaluate · /api/v1/convert
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select
            value={testEndpoint}
            onChange={(e) => setTestEndpoint(e.target.value as typeof testEndpoint)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono"
          >
            <option value="/api/v1/evaluate">POST /api/v1/evaluate</option>
            <option value="/api/v1/analyze">POST /api/v1/analyze</option>
            <option value="/api/v1/generate">POST /api/v1/generate</option>
          </select>
          <input
            type="text"
            value={testBearerKey}
            onChange={(e) => setTestBearerKey(e.target.value)}
            placeholder="Bearer pf_live_..."
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono"
          />
        </div>

        <textarea
          rows={3}
          value={testPayload}
          onChange={(e) => setTestPayload(e.target.value)}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono"
        />

        <button
          type="button"
          onClick={handleRunV1Test}
          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{isFa ? 'ارسال درخواست تست' : 'Send Test Request'}</span>
        </button>

        {testResponse && (
          <pre className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 text-xs font-mono whitespace-pre-wrap max-h-64 overflow-y-auto">
            {testResponse}
          </pre>
        )}
      </div>
    </div>
  );
};
