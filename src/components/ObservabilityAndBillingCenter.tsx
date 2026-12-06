import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, Check, CreditCard, PlayCircle, Plus } from 'lucide-react';
import { PlanTier, SystemIncident, UILocale, UserRole } from '../core/types';
import { apiClient } from '../services/apiClient';

interface ObservabilityAndBillingCenterProps {
  locale: UILocale;
  actorRole: UserRole;
  initialSection?: 'observability' | 'billing';
}

type ObsData = Awaited<ReturnType<typeof apiClient.getObservability>>;
type BillingData = Awaited<ReturnType<typeof apiClient.getBilling>>;

export const ObservabilityAndBillingCenter: React.FC<ObservabilityAndBillingCenterProps> = ({
  locale,
  actorRole,
  initialSection = 'observability',
}) => {
  const isFa = locale === 'fa';
  const [section, setSection] = useState<'observability' | 'billing'>(initialSection);
  const [obs, setObs] = useState<ObsData | null>(null);
  const [billing, setBilling] = useState<BillingData | null>(null);

  const [incTitle, setIncTitle] = useState('');
  const [incModule, setIncModule] = useState('agent_engine');
  const [incSeverity, setIncSeverity] = useState<SystemIncident['severity']>('medium');
  const [incNotes, setIncNotes] = useState('');
  const [selectedReplayId, setSelectedReplayId] = useState<string>('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const load = useCallback(async () => {
    try {
      const [o, b] = await Promise.all([apiClient.getObservability(), apiClient.getBilling()]);
      setObs(o);
      setBilling(b);
      if (o.replays.length > 0 && !selectedReplayId) {
        setSelectedReplayId(o.replays[0].id);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load observability & billing');
    }
  }, [selectedReplayId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateIncident = async () => {
    if (!incTitle.trim()) return;
    setErr(null);
    await apiClient.createIncident({
      title: incTitle,
      affectedModule: incModule,
      severity: incSeverity,
      notes: incNotes,
    });
    setIncTitle('');
    setIncNotes('');
    await load();
  };

  const handleResolveIncident = async (id: string) => {
    await apiClient.updateIncident(id, { status: 'resolved' });
    await load();
  };

  const handleSwitchPlan = async (planId: PlanTier) => {
    setErr(null);
    setMsg(null);
    try {
      await apiClient.subscribeToPlan(planId);
      setMsg(isFa ? 'اشتراک به پلن منتخب تغییر یافت.' : 'Subscription plan updated.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Subscription change failed');
    }
  };

  const selectedReplay = obs?.replays.find((r) => r.id === selectedReplayId);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            {section === 'observability' ? (
              <Activity className="w-5 h-5 text-emerald-500" />
            ) : (
              <CreditCard className="w-5 h-5 text-blue-500" />
            )}
            <span>
              {section === 'observability'
                ? isFa
                  ? 'مرکز پایش پیشرفته، رخدادها و بازپخش اجرا (Replay)'
                  : 'Advanced Observability, Incidents & Execution Replay'
                : isFa
                ? 'مدیریت اشتراک، پلن‌ها و صورت‌حساب'
                : 'Subscriptions, Plan Quotas & Billing'}
            </span>
          </h1>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSection('observability')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
              section === 'observability'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-700'
            }`}
          >
            {isFa ? 'پایش و Replay' : 'Observability & Replay'}
          </button>
          <button
            type="button"
            onClick={() => setSection('billing')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
              section === 'billing'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-700'
            }`}
          >
            {isFa ? 'اشتراک و پلن‌ها' : 'Plans & Billing'}
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
          {err}
        </div>
      )}

      {section === 'observability' && obs && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              [isFa ? 'درخواست‌های امروز' : 'Requests Today', obs.metrics.requestsToday],
              [isFa ? 'دسترس‌پذیری API' : 'API Availability', `${obs.metrics.apiAvailabilityPercent}%`],
              [isFa ? 'اجرای Agentها' : 'Agent Runs', `${obs.metrics.agentExecutionsCount} (${obs.metrics.agentFailuresCount} err)`],
              [isFa ? 'کل توکن مصرفی' : 'Total Tokens', obs.metrics.totalTokens],
              [
                isFa ? 'هزینه ثبت‌شده' : 'Tracked Cost',
                obs.metrics.totalCostUsd !== null ? `$${obs.metrics.totalCostUsd}` : 'Unconfigured',
              ],
            ].map(([label, val], idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4"
              >
                <div className="text-xs text-slate-500">{label}</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-1">{val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Incidents */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
              <div className="text-xs font-semibold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4" />
                <span>{isFa ? 'مدیریت رخدادها (Incidents)' : 'Incident Management'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={incTitle}
                  onChange={(e) => setIncTitle(e.target.value)}
                  placeholder={isFa ? 'عنوان رخداد...' : 'Incident title...'}
                  className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                />
                <select
                  value={incSeverity}
                  onChange={(e) => setIncSeverity(e.target.value as SystemIncident['severity'])}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1.5 text-xs"
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                  <option value="critical">critical</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={incModule}
                  onChange={(e) => setIncModule(e.target.value)}
                  placeholder="Module"
                  className="w-1/3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs font-mono"
                />
                <input
                  value={incNotes}
                  onChange={(e) => setIncNotes(e.target.value)}
                  placeholder={isFa ? 'توضیح یا اقدام اصلاحی...' : 'Resolution / notes...'}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleCreateIncident}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isFa ? 'ثبت' : 'Log'}</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                {obs.incidents.map((inc) => (
                  <div key={inc.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{inc.title}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {inc.affectedModule} · {inc.severity} · {inc.status}
                      </div>
                    </div>
                    {inc.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => handleResolveIncident(inc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold shrink-0"
                      >
                        <Check className="w-3 h-3" />
                        <span>{isFa ? 'حل شد' : 'Resolve'}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Redacted Execution Replay */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <PlayCircle className="w-4 h-4 text-blue-500" />
                  <span>{isFa ? 'بازپخش امن اجرا (Redacted Execution Replay)' : 'Redacted Execution Replay'}</span>
                </div>
                <select
                  value={selectedReplayId}
                  onChange={(e) => setSelectedReplayId(e.target.value)}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs max-w-[200px]"
                >
                  {obs.replays.map((r) => (
                    <option key={r.id} value={r.id}>
                      [{r.kind}] {r.name}
                    </option>
                  ))}
                </select>
              </div>
              {selectedReplay ? (
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {selectedReplay.steps.map((s, i) => (
                    <div
                      key={i}
                      className="rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] p-2.5"
                    >
                      <div className="flex justify-between font-mono text-[11px]">
                        <span>{s.label}</span>
                        <span className="text-slate-400">{s.status} ({s.durationMs}ms)</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        {s.detail}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  {isFa ? 'هنوز اجرایی برای بازپخش ثبت نشده است.' : 'Run an Agent or Multi-Agent workflow to inspect redacted replays.'}
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {section === 'billing' && billing && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {billing.plans.map((plan) => {
              const current = billing.subscription.planId === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 bg-white dark:bg-[#131822] ${
                    current
                      ? 'border-blue-500 ring-1 ring-blue-500/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{plan.name}</span>
                      <span className="font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
                        ${plan.monthlyPriceUsd}/mo
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {plan.monthlyRequestsLimit.toLocaleString()} req · {plan.maxAgents} agents
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 pt-1">
                      {plan.features.map((f, i) => (
                        <li key={i}>· {f}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={current}
                      onClick={() => handleSwitchPlan(plan.id)}
                      className={`w-full py-2 rounded-lg text-xs font-semibold ${
                        current
                          ? 'bg-emerald-600 text-white opacity-90'
                          : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                      }`}
                    >
                      {current
                        ? isFa
                          ? 'پلن فعال فعلی'
                          : 'Current Active Plan'
                        : plan.monthlyPriceUsd === 0
                        ? isFa
                          ? 'بازگشت به پلن رایگان'
                          : 'Switch to Free'
                        : isFa
                        ? 'ارتقا (نیازمند درگاه پرداخت)'
                        : 'Upgrade (Requires Payment Provider)'}
                    </button>

                    {actorRole === 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          apiClient
                            .updatePlanConfig(plan.id, {
                              monthlyRequestsLimit: plan.monthlyRequestsLimit + 100,
                            })
                            .then(load)
                        }
                        className="w-full py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {isFa ? '+۱۰۰ سقف درخواست (Admin)' : '+100 Request Cap (Admin)'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">
                {isFa ? 'تاریخچه صورت‌حساب و فاکتورها' : 'Billing History & Invoices'}
              </span>
              <span className="font-mono text-slate-400">
                Payment Provider:{' '}
                {billing.subscription.paymentProviderConfigured ? 'Stripe Configured' : 'Unconfigured'}
              </span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {billing.billingRecords.map((b) => (
                <div key={b.id} className="py-2 flex items-center justify-between font-mono">
                  <span>
                    {b.invoiceNumber} — {b.description}
                  </span>
                  <span>
                    ${b.amountUsd} · {b.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
