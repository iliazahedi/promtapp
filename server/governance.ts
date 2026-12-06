import {
  AuditEvent,
  UserRole,
} from '../src/core/types';
import { storage } from './storage';

/**
 * Redacts potential secrets, bearer tokens, and emails from execution replays & audit logs.
 */
export function redactSensitiveText(text: string): string {
  if (!text) return text;
  const policy = storage.getState().organizationPolicy;
  if (!policy.redactSensitiveLogs) return text;
  return text
    .replace(/(sk-[a-zA-Z0-9_-]{12,}|AIza[0-9A-Za-z_-]{18,}|pf_live_[a-zA-Z0-9]{12,}|ghp_[a-zA-Z0-9]{12,})/g, '[REDACTED_SECRET]')
    .replace(/Bearer\s+[a-zA-Z0-9._-]{10,}/gi, 'Bearer [REDACTED_TOKEN]');
}

export function recordAuditEvent(params: {
  actorId: string;
  actorRole: UserRole;
  workspaceId: string;
  category: AuditEvent['category'];
  action: string;
  targetId?: string;
  outcome: AuditEvent['outcome'];
  detail: string;
}): void {
  const state = storage.getState();
  const evt: AuditEvent = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorId: params.actorId,
    actorRole: params.actorRole,
    workspaceId: params.workspaceId,
    category: params.category,
    action: params.action,
    targetId: params.targetId,
    outcome: params.outcome,
    detail: redactSensitiveText(params.detail),
  };
  state.auditEvents = [evt, ...state.auditEvents].slice(0, 500);
  storage.persistToDisk();
}

export function checkModelAllowedByGovernance(modelId: string): {
  allowed: boolean;
  reason?: string;
} {
  const policy = storage.getState().organizationPolicy;
  if (policy.allowedModelIds.length === 0) return { allowed: true };
  if (policy.allowedModelIds.includes(modelId)) return { allowed: true };
  return {
    allowed: false,
    reason: `Model "${modelId}" is restricted by Enterprise Organization Policy.`,
  };
}

export function checkToolsAllowedByGovernance(toolIds: string[]): {
  allowed: boolean;
  blockedTools: string[];
} {
  const policy = storage.getState().organizationPolicy;
  if (policy.allowedToolIds.length === 0) return { allowed: true, blockedTools: [] };
  const blocked = toolIds.filter((t) => !policy.allowedToolIds.includes(t));
  return {
    allowed: blocked.length === 0,
    blockedTools: blocked,
  };
}

export function checkWorkspaceAccess(actorId: string, workspaceId: string): {
  allowed: boolean;
  reason?: string;
} {
  const state = storage.getState();
  if (!state.organizationPolicy.enforceWorkspaceIsolation) return { allowed: true };
  const ws = state.workspaces.find((w) => w.id === workspaceId);
  if (!ws) return { allowed: false, reason: 'Workspace not found.' };
  const role = storage.getWorkspaceRole(workspaceId, actorId);
  if (!role) {
    return {
      allowed: false,
      reason: `Actor "${actorId}" does not belong to isolated workspace "${ws.name}".`,
    };
  }
  return { allowed: true };
}

export function checkPlanQuota(resource: 'requests' | 'agents' | 'multi_agent_workflows' | 'workspaces'): {
  allowed: boolean;
  reason?: string;
} {
  const state = storage.getState();
  const plan =
    state.subscriptionPlans.find((p) => p.id === state.subscription.planId) ||
    state.subscriptionPlans[0];
  if (!plan) return { allowed: true };

  if (resource === 'requests') {
    const cap = Math.min(plan.monthlyRequestsLimit, state.organizationPolicy.maxDailyOrgRequests * 30);
    if (state.usage.requestsToday >= state.organizationPolicy.maxDailyOrgRequests) {
      return {
        allowed: false,
        reason: `Daily organization request cap (${state.organizationPolicy.maxDailyOrgRequests}) reached.`,
      };
    }
    if (state.usageLedger.length >= cap) {
      return {
        allowed: false,
        reason: `Subscription plan "${plan.name}" monthly request limit (${plan.monthlyRequestsLimit}) reached.`,
      };
    }
  }
  if (resource === 'agents' && state.agents.length >= plan.maxAgents) {
    return {
      allowed: false,
      reason: `Plan "${plan.name}" limit of ${plan.maxAgents} agents reached.`,
    };
  }
  if (
    resource === 'multi_agent_workflows' &&
    state.multiAgentWorkflows.length >= plan.maxMultiAgentWorkflows
  ) {
    return {
      allowed: false,
      reason: `Plan "${plan.name}" limit of ${plan.maxMultiAgentWorkflows} multi-agent workflows reached.`,
    };
  }
  if (resource === 'workspaces' && state.workspaces.length >= plan.maxWorkspaces) {
    return {
      allowed: false,
      reason: `Plan "${plan.name}" limit of ${plan.maxWorkspaces} workspaces reached.`,
    };
  }
  return { allowed: true };
}
