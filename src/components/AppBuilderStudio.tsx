import React, { useCallback, useEffect, useState } from 'react';
import { Blocks, Eye, ShieldCheck, Sparkles } from 'lucide-react';
import { AppBlueprint, AppPrototypeArtifact, UILocale } from '../core/types';
import { apiClient } from '../services/apiClient';

interface AppBuilderStudioProps {
  locale: UILocale;
}

export const AppBuilderStudio: React.FC<AppBuilderStudioProps> = ({ locale }) => {
  const isFa = locale === 'fa';
  const [idea, setIdea] = useState('');
  const [blueprints, setBlueprints] = useState<AppBlueprint[]>([]);
  const [selectedBp, setSelectedBp] = useState<AppBlueprint | null>(null);
  const [prototype, setPrototype] = useState<AppPrototypeArtifact | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.getAppBlueprints();
      setBlueprints(res.blueprints);
      if (res.blueprints.length > 0 && !selectedBp) {
        setSelectedBp(res.blueprints[0]);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load blueprints');
    }
  }, [selectedBp]);

  useEffect(() => {
    load();
  }, [load]);

  const handleGenerateBlueprint = async () => {
    if (idea.trim().length < 6) return;
    setBusy(true);
    setErr(null);
    setPrototype(null);
    try {
      const res = await apiClient.generateAppBlueprint({ idea, locale });
      setSelectedBp(res.blueprint);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Blueprint generation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleBuildPrototype = async (bpId: string) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await apiClient.buildAppPrototype(bpId);
      setPrototype(res.prototype);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Prototype generation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Blocks className="w-5 h-5 text-blue-500" />
            <span>{isFa ? 'سازنده اپلیکیشن هوشمند (App Blueprint & Prototype)' : 'AI App Builder (Blueprint & Inspectable Prototype)'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isFa
              ? 'تبدیل ایده به نقشه فنی ۱۰بخشی (نقش‌ها، مدل داده، معماری، امنیت، استقرار) و تولید پیش‌نمایش ایزوله برای بررسی.'
              : 'Convert an app idea into a structured 10-part Blueprint and a sandboxed, inspectable prototype preview.'}
          </p>
        </div>

        <textarea
          rows={3}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder={
            isFa
              ? 'ایده نرم‌افزار خود را توصیف کنید (مثلاً سامانه تیکتینگ هوشمند با دسته‌بندی خودکار و SLA)...'
              : 'Describe your app idea (e.g., B2B compliance checklist & contract review portal)...'
          }
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-3 text-xs"
        />

        {err && <div className="text-xs text-rose-500">{err}</div>}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || idea.trim().length < 6}
            onClick={handleGenerateBlueprint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{busy ? (isFa ? 'در حال طراحی...' : 'Architecting...') : isFa ? 'تولید نقشه فنی (Blueprint)' : 'Generate App Blueprint'}</span>
          </button>

          {blueprints.length > 0 && (
            <select
              value={selectedBp?.id || ''}
              onChange={(e) => {
                const f = blueprints.find((b) => b.id === e.target.value);
                if (f) {
                  setSelectedBp(f);
                  setPrototype(null);
                }
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            >
              {blueprints.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.appName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {selectedBp && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                {selectedBp.appName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{selectedBp.purpose}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleBuildPrototype(selectedBp.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isFa ? 'ساخت نمونه اولیه (Prototype)' : 'Build Inspectable Prototype'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-blue-600 dark:text-blue-400">User Roles</div>
              {selectedBp.userRoles.map((r, i) => (
                <div key={i}>· {r}</div>
              ))}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">Core Features</div>
              {selectedBp.coreFeatures.map((f, i) => (
                <div key={i}>· {f}</div>
              ))}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-amber-600 dark:text-amber-400">Security Rules</div>
              {selectedBp.securityRules.map((s, i) => (
                <div key={i}>· {s}</div>
              ))}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold">Architecture & AI Provider</div>
              <p className="text-slate-600 dark:text-slate-300">{selectedBp.architectureSummary}</p>
              <div className="font-mono text-[11px] text-slate-400 pt-1">
                {selectedBp.recommendedAIProvider}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold">Data Models</div>
              {selectedBp.dataModels.map((dm, i) => (
                <div key={i} className="font-mono text-[11px]">
                  <strong>{dm.entity}:</strong> {dm.fields.join(', ')}
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold">Deployment & Integrations</div>
              <p className="text-slate-600 dark:text-slate-300">{selectedBp.deploymentPlan}</p>
              <div className="text-[11px] text-slate-400 pt-1">
                {selectedBp.integrations.join(' · ')}
              </div>
            </div>
          </div>
        </div>
      )}

      {prototype && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>{isFa ? 'نمونه اولیه ایزوله (Sandboxed Prototype Preview)' : 'Sandboxed Prototype Preview'}</span>
            </h3>
            <span className="text-[11px] text-amber-600 dark:text-amber-400">
              {prototype.securityReviewNote}
            </span>
          </div>

          <iframe
            title="Prototype Preview"
            sandbox=""
            srcDoc={prototype.previewHtmlDoc}
            className="w-full h-72 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#0f172a]"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {prototype.generatedPrompts.map((gp, i) => (
              <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                <div className="font-semibold">{gp.role}</div>
                <pre className="font-mono text-[11px] whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                  {gp.promptText}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
