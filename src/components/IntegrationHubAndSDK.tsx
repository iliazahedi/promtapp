import React, { useCallback, useEffect, useState } from 'react';
import { Check, Code2, Copy, Plug } from 'lucide-react';
import { IntegrationCategory, IntegrationItem, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';

interface IntegrationHubAndSDKProps {
  locale: UILocale;
}

const CATEGORY_LABELS: Record<IntegrationCategory, { fa: string; en: string }> = {
  ai_providers: { fa: 'ارائه‌دهندگان AI', en: 'AI Providers' },
  developer_tools: { fa: 'ابزارهای توسعه', en: 'Developer Tools' },
  automation_platforms: { fa: 'اتوماسیون و پرداخت', en: 'Automation & Billing' },
  productivity_tools: { fa: 'بهره‌وری و یادداشت', en: 'Productivity Tools' },
  cloud_storage: { fa: 'ذخیره‌سازی ابری', en: 'Cloud Storage' },
  document_services: { fa: 'سرویس‌های اسناد', en: 'Document Services' },
  communication_platforms: { fa: 'پیام‌رسانی و هشدار', en: 'Communication Platforms' },
};

export const IntegrationHubAndSDK: React.FC<IntegrationHubAndSDKProps> = ({ locale }) => {
  const isFa = locale === 'fa';
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [sdkLang, setSdkLang] = useState<'ts' | 'python'>('ts');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const res = await apiClient.getIntegrations();
    setIntegrations(res.integrations);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const tsSnippet = `// PROMPTFORGE 3.0 TypeScript / JavaScript SDK Client
export class PromptForgeClient {
  constructor(private baseUrl: string, private apiKey: string) {}

  async generate(rawRequest: string, targetModelId = 'anthropic-claude') {
    const res = await fetch(\`\${this.baseUrl}/api/v1/generate\`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: \`Bearer \${this.apiKey}\`,
      },
      body: JSON.stringify({ rawRequest, targetModelId }),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }
}`;

  const pySnippet = `# PROMPTFORGE 3.0 Python SDK Client
import requests

class PromptForgeClient:
    def __init__(self, base_url: str, api_key: str):
        self.base_url = base_url.rstrip("/")
        self.headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}

    def evaluate(self, prompt_text: str, target_model_id: str = "anthropic-claude"):
        resp = requests.post(
            f"{self.base_url}/api/v1/evaluate",
            headers=self.headers,
            json={"promptText": prompt_text, "targetModelId": target_model_id},
            timeout=15,
        )
        resp.raise_for_status()
        return resp.json()`;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Plug className="w-5 h-5 text-blue-500" />
            <span>{isFa ? 'مرکز یکپارچه‌سازی (۷ دسته) و SDKهای رسمی' : 'Integration Hub (7 Categories) & SDKs'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'وضعیت واقعی پیکربندی سرویس‌ها بر اساس متغیرهای سرور نمایش داده می‌شود (هیچ اتصال پیکربندی‌نشده‌ای متصل نشان داده نمی‌شود).'
              : 'Live server-verified integration readiness across all 7 categories, plus JS/TS and Python SDK clients.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {item.name}
                </span>
                <span
                  className={`font-mono text-[11px] ${
                    item.configured
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  {item.statusLabel}
                </span>
              </div>
              <div className="text-[11px] text-blue-600 dark:text-blue-400">
                {isFa ? CATEGORY_LABELS[item.category].fa : CATEGORY_LABELS[item.category].en}
              </div>
              <p className="text-xs text-slate-500">{item.description}</p>
              <div className="text-[11px] font-mono text-slate-400 pt-1">
                Env: {item.envVarName}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SDK Documentation */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Code2 className="w-4 h-4 text-indigo-500" />
            <span>{isFa ? 'مستندات و نمونه کد SDK' : 'Official JS/TS & Python SDK Examples'}</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSdkLang('ts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                sdkLang === 'ts'
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700'
              }`}
            >
              TypeScript / JS
            </button>
            <button
              type="button"
              onClick={() => setSdkLang('python')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                sdkLang === 'python'
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700'
              }`}
            >
              Python
            </button>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(sdkLang === 'ts' ? tsSnippet : pySnippet);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی' : 'Copy'}</span>
            </button>
          </div>
        </div>
        <pre
          dir="ltr"
          className="text-xs font-mono whitespace-pre-wrap bg-slate-50 dark:bg-[#0B0E14] p-4 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
        >
          {sdkLang === 'ts' ? tsSnippet : pySnippet}
        </pre>
      </div>
    </div>
  );
};
