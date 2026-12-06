import React, { useCallback, useEffect, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { AuditEvent, OrganizationPolicy, UILocale, UserRole } from '../core/types';
import { apiClient } from '../services/apiClient';

interface EnterpriseGovernanceCenterProps {
  locale: UILocale;
  actorRole: UserRole;
}

type GovernanceData = Awaited<ReturnType<typeof apiClient.getGovernance>>;

export const EnterpriseGovernanceCenter: React.FC<EnterpriseGovernanceCenterProps> = ({
  locale,
  actorRole,
}) => {
  const isFa = locale === 'fa';
  const [data, setData] = useState<GovernanceData | null>(null);
  const [policy, setPolicy] = useState<OrganizationPolicy | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.getGovernance();
      setData(res);
      setPolicy(res.policy);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load governance');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    if (!policy) return;
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await apiClient.updateGovernancePolicy(policy);
      setPolicy(res.policy);
      setMsg(
        isFa
          ? 'سیاست‌های حاکمیت سازمانی ذخیره و در سرور اعمال شد.'
          : 'Organization governance policy saved and enforced on server.'
      );
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save policy');
    } finally {
      setBusy(false);
    }
  };

  if (!data || !policy) {
    return <div className="h-48 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <span>{isFa ? 'مرکز حاکمیت سازمانی و امنیت (Enterprise Governance)' : 'Enterprise Governance & Policy Enforcement'}</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isFa
                ? 'محدودسازی مدل‌ها، ابزارهای Agent، جداسازی فضاهای کاری، نگهداری داده و ثبت رخدادهای ممیزی در Backend.'
                : 'Enforce allowed models, tool allowlists, workspace isolation, log redaction, and audit trails on the server.'}
            </p>
          </div>
          {actorRole === 'admin' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isFa ? 'ذخیره سیاست سازمانی' : 'Save Policy'}</span>
            </button>
          )}
        </div>

        {actorRole !== 'admin' && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-700 dark:text-amber-300">
            {isFa
              ? 'شما در نقش غیرمدیر هستید؛ تغییرات سیاست سازمانی فقط برای Admin مجاز است.'
              : 'Read-only view: switch active role to Admin to modify organization policies.'}
          </div>
        )}

        {msg && <div className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="text-xs text-rose-500">{err}</div>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <label className="text-slate-500">{isFa ? 'نام سازمان' : 'Organization Name'}</label>
            <input
              value={policy.organizationName}
              onChange={(e) => setPolicy({ ...policy, organizationName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-500">{isFa ? 'سقف درخواست روزانه سازمان' : 'Max Daily Org Requests'}</label>
            <input
              type="number"
              value={policy.maxDailyOrgRequests}
              onChange={(e) => setPolicy({ ...policy, maxDailyOrgRequests: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-500">{isFa ? 'نگهداری لاگ (روز)' : 'Data Retention (Days)'}</label>
            <input
              type="number"
              value={policy.dataRetentionDays}
              onChange={(e) => setPolicy({ ...policy, dataRetentionDays: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            ['enforceWorkspaceIsolation', isFa ? 'جداسازی اجباری Workspace' : 'Enforce Workspace Isolation'],
            ['allowPublicSharing', isFa ? 'اجازه اشتراک عمومی پرامپت' : 'Allow Public Sharing'],
            ['requireApprovalForSensitiveAgentTools', isFa ? 'تأیید انسانی ابزارهای حساس' : 'Human Gate on Sensitive Tools'],
            ['redactSensitiveLogs', isFa ? 'سانسور خودکار اسرار در لاگ/Replay' : 'Redact Secrets in Logs/Replay'],
          ].map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={Boolean(policy[key as keyof OrganizationPolicy])}
                onChange={(e) => setPolicy({ ...policy, [key]: e.target.checked })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        {/* Allowed Models Restriction */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {isFa
              ? 'مدل‌های مجاز سازمانی (خالی = همه مدل‌ها مجاز هستند)'
              : 'Allowed Models Allowlist (empty = all models permitted)'}
          </div>
          <div className="flex flex-wrap gap-2">
            {data.models.slice(0, 12).map((m) => {
              const active = policy.allowedModelIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setPolicy({
                      ...policy,
                      allowedModelIds: active
                        ? policy.allowedModelIds.filter((x) => x !== m.id)
                        : [...policy.allowedModelIds, m.id],
                    })
                  }
                  className={`px-2.5 py-1 rounded-md border text-xs ${
                    active
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">
            {isFa ? 'رویدادهای ممیزی امنیت و حاکمیت (Audit Trail)' : 'Governance & Security Audit Events'}
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            Blocked: {data.analytics.blockedEventsCount}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-2 pe-3 text-start">Action</th>
                <th className="py-2 px-2 text-start">Actor</th>
                <th className="py-2 px-2 text-start">Outcome</th>
                <th className="py-2 ps-2 text-start">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.auditEvents.slice(0, 20).map((ev: AuditEvent) => (
                <tr key={ev.id}>
                  <td className="py-2 pe-3 font-mono text-[11px]">{ev.action}</td>
                  <td className="py-2 px-2 font-mono text-[11px]">{ev.actorId}</td>
                  <td className="py-2 px-2 font-mono text-[11px]">
                    <span
                      className={
                        ev.outcome === 'blocked'
                          ? 'text-rose-500'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      {ev.outcome}
                    </span>
                  </td>
                  <td className="py-2 ps-2 text-slate-600 dark:text-slate-300">{ev.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
