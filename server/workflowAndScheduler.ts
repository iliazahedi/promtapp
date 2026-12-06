import { validateWorkflowGraph } from '../src/core/debuggerAndSecurity';
import { interpolateVariables } from '../src/core/promptAnalyzer';
import {
  AutomationRule,
  WebhookEventType,
  WorkflowDefinition,
  WorkflowNodeRunState,
  WorkflowRunRecord,
} from '../src/core/types';
import { isGeminiConfigured, runPlaygroundWithAI } from './aiEngine';
import { signWebhookPayload, validateWebhookUrl } from './security';
import { storage } from './storage';

const deliveredIdempotencyKeys = new Set<string>();

export async function dispatchWebhookEvent(
  event: WebhookEventType,
  payloadData: Record<string, unknown>,
  idempotencyKey?: string
): Promise<void> {
  const state = storage.getState();
  if (!state.featureFlags.enableWebhooks) return;

  if (idempotencyKey) {
    if (deliveredIdempotencyKeys.has(idempotencyKey)) return;
    deliveredIdempotencyKeys.add(idempotencyKey);
    if (deliveredIdempotencyKeys.size > 1000) {
      deliveredIdempotencyKeys.clear();
    }
  }

  const hooks = state.webhooks.filter((w) => w.isActive && w.events.includes(event));
  for (const hook of hooks) {
    const ssrf = validateWebhookUrl(hook.url);
    if (!ssrf.valid) {
      state.webhookLogs.unshift({
        id: `whlog_${Date.now()}`,
        webhookId: hook.id,
        event,
        status: 'blocked_ssrf',
        error: ssrf.reason,
        timestamp: new Date().toISOString(),
      });
      storage.persistToDisk();
      continue;
    }

    const body = JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      idempotencyKey: idempotencyKey || `${event}_${Date.now()}`,
      data: payloadData,
    });
    const signature = signWebhookPayload(hook.secret, body);

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-PromptForge-Event': event,
          'X-PromptForge-Signature': `sha256=${signature}`,
        },
        body,
        signal: controller.signal,
      });
      clearTimeout(timer);

      state.webhookLogs.unshift({
        id: `whlog_${Date.now()}`,
        webhookId: hook.id,
        event,
        status: res.ok ? 'delivered' : 'failed',
        httpStatus: res.status,
        error: res.ok ? undefined : `HTTP ${res.status}`,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      state.webhookLogs.unshift({
        id: `whlog_${Date.now()}`,
        webhookId: hook.id,
        event,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Delivery error',
        timestamp: new Date().toISOString(),
      });
    }
    state.webhookLogs = state.webhookLogs.slice(0, 100);
    storage.persistToDisk();
  }
}

function evaluateConditionRule(rule: string | undefined, value: string): boolean {
  if (!rule || !rule.trim()) return true;
  const trimmed = rule.trim();
  if (trimmed.startsWith('min_length:')) {
    const n = Number(trimmed.slice('min_length:'.length));
    return Number.isFinite(n) ? value.length >= n : true;
  }
  if (trimmed.startsWith('contains:')) {
    const needle = trimmed.slice('contains:'.length).trim().toLowerCase();
    return value.toLowerCase().includes(needle);
  }
  if (trimmed.startsWith('not_empty')) {
    return value.trim().length > 0;
  }
  return true;
}

export async function executeWorkflowRun(params: {
  workflow: WorkflowDefinition;
  initialInput: string;
  startFromNodeId?: string;
  existingRun?: WorkflowRunRecord;
  approveReviewNodeId?: string;
}): Promise<WorkflowRunRecord> {
  const { workflow, initialInput, startFromNodeId, existingRun, approveReviewNodeId } = params;
  const settings = storage.getState().settings;

  const graphCheck = validateWorkflowGraph(workflow.nodes, workflow.edges);
  if (!graphCheck.valid) {
    throw new Error(graphCheck.error || 'Invalid workflow DAG.');
  }

  const ordered = graphCheck.order;
  const maxSteps = Math.min(25, Math.max(1, workflow.maxSteps || 12));
  const timeoutMs = Math.min(120_000, Math.max(5_000, workflow.timeoutMs || 60_000));
  const runStarted = Date.now();

  const stateMap = new Map<string, WorkflowNodeRunState>();
  if (existingRun) {
    for (const ns of existingRun.nodeStates) {
      stateMap.set(ns.nodeId, { ...ns });
    }
  } else {
    for (const node of ordered) {
      stateMap.set(node.id, {
        nodeId: node.id,
        nodeLabel: node.label,
        nodeType: node.type,
        status: 'pending',
        inputSnapshot: '',
        outputSnapshot: '',
        durationMs: 0,
      });
    }
  }

  let startIndex = 0;
  if (startFromNodeId) {
    const idx = ordered.findIndex((n) => n.id === startFromNodeId);
    if (idx >= 0) startIndex = idx;
  } else if (approveReviewNodeId) {
    const idx = ordered.findIndex((n) => n.id === approveReviewNodeId);
    if (idx >= 0) {
      const prevState = stateMap.get(approveReviewNodeId);
      if (prevState) {
        prevState.status = 'completed';
        prevState.outputSnapshot = prevState.inputSnapshot;
      }
      startIndex = idx + 1;
    }
  }

  let currentPayload = initialInput;
  if (startIndex > 0) {
    const prevNode = ordered[startIndex - 1];
    currentPayload = stateMap.get(prevNode.id)?.outputSnapshot || initialInput;
  }

  let stepsExecuted = 0;
  let runStatus: WorkflowRunRecord['status'] = 'completed';

  for (let i = startIndex; i < ordered.length; i++) {
    if (stepsExecuted >= maxSteps) {
      runStatus = 'failed';
      const ns = stateMap.get(ordered[i].id)!;
      ns.status = 'failed';
      ns.error = `Execution halted: exceeded maxSteps (${maxSteps}) guard.`;
      break;
    }
    if (Date.now() - runStarted > timeoutMs) {
      runStatus = 'failed';
      const ns = stateMap.get(ordered[i].id)!;
      ns.status = 'failed';
      ns.error = `Execution halted: exceeded workflow timeout (${timeoutMs}ms).`;
      break;
    }

    const node = ordered[i];
    const ns = stateMap.get(node.id)!;
    const t0 = Date.now();
    ns.status = 'running';
    ns.inputSnapshot = currentPayload;
    ns.error = undefined;

    try {
      if (node.type === 'input' || node.type === 'output') {
        ns.outputSnapshot = currentPayload;
        ns.status = 'completed';
      } else if (node.type === 'human_review') {
        ns.status = 'waiting_review';
        ns.outputSnapshot = currentPayload;
        ns.durationMs = Date.now() - t0;
        runStatus = 'paused_for_review';
        break;
      } else if (node.type === 'condition' || node.type === 'validation') {
        const rule = node.type === 'condition' ? node.conditionExpression : node.validationRule;
        const ok = evaluateConditionRule(rule, currentPayload);
        if (!ok) {
          throw new Error(`Rule check failed (${rule || 'validation'}).`);
        }
        ns.outputSnapshot = currentPayload;
        ns.status = 'completed';
      } else {
        // prompt / ai_model / analysis node
        const template = node.promptTemplate || '{{prev}}';
        const promptBody = template
          .replace(/\{\{\s*input\s*\}\}/g, initialInput)
          .replace(/\{\{\s*prev\s*\}\}/g, currentPayload);

        if (isGeminiConfigured()) {
          const runRes = await runPlaygroundWithAI({
            promptText: promptBody,
            settings: {
              ...settings,
              defaultEngineModel:
                node.modelId &&
                ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon', 'gemini-3.1-flash-lite'].includes(
                  node.modelId
                )
                  ? (node.modelId as typeof settings.defaultEngineModel)
                  : settings.defaultEngineModel,
            },
          });
          ns.outputSnapshot = runRes.outputText;
          storage.recordLedgerEntry({
            workspaceId: workflow.workspaceId,
            actionType: 'workflow',
            engineModelId: runRes.engineModelUsed,
            targetModelId: node.modelId,
            inputTokens: runRes.tokenUsage.inputTokens,
            outputTokens: runRes.tokenUsage.outputTokens,
          });
        } else {
          // Honest deterministic passthrough when AI engine is absent
          ns.outputSnapshot = `[Template-Mode Step: ${node.label}]\n${promptBody}`;
        }
        ns.status = 'completed';
      }

      currentPayload = ns.outputSnapshot;
      ns.durationMs = Date.now() - t0;
      stepsExecuted += 1;
    } catch (err) {
      ns.status = 'failed';
      ns.error = err instanceof Error ? err.message : 'Node execution failed';
      ns.durationMs = Date.now() - t0;
      runStatus = 'failed';
      break;
    }
  }

  const runRecord: WorkflowRunRecord = {
    runId: existingRun?.runId || `wfrun_${Date.now()}`,
    workflowId: workflow.id,
    status: runStatus,
    nodeStates: ordered.map((n) => stateMap.get(n.id)!),
    finalOutput: currentPayload,
    startedAt: existingRun?.startedAt || new Date(runStarted).toISOString(),
    completedAt: runStatus === 'paused_for_review' ? undefined : new Date().toISOString(),
    totalStepsExecuted: stepsExecuted,
  };

  if (runStatus === 'completed') {
    void dispatchWebhookEvent(
      'workflow.completed',
      { workflowId: workflow.id, workflowName: workflow.name, runId: runRecord.runId },
      `${runRecord.runId}_completed`
    );
  } else if (runStatus === 'failed') {
    void dispatchWebhookEvent(
      'workflow.failed',
      { workflowId: workflow.id, workflowName: workflow.name, runId: runRecord.runId },
      `${runRecord.runId}_failed`
    );
  }

  return runRecord;
}

export async function executeAutomationRule(
  rule: AutomationRule,
  customInputs?: Record<string, string>
): Promise<AutomationRule> {
  const merged = { ...rule.defaultInputs, ...(customInputs || {}) };
  const prompt = interpolateVariables(rule.templatePrompt, merged);
  const now = new Date().toISOString();

  try {
    let outputPreview = '';
    if (isGeminiConfigured()) {
      const res = await runPlaygroundWithAI({
        promptText: prompt,
        settings: storage.getState().settings,
      });
      outputPreview = res.outputText;
      storage.recordLedgerEntry({
        workspaceId: rule.workspaceId,
        actionType: 'generation',
        engineModelId: res.engineModelUsed,
        targetModelId: rule.targetModelId,
        inputTokens: res.tokenUsage.inputTokens,
        outputTokens: res.tokenUsage.outputTokens,
      });
    } else {
      outputPreview = `[Template-Mode Automation Output]\n${prompt}`;
    }

    rule.history.unshift({
      id: `arun_${Date.now()}`,
      timestamp: now,
      status: 'success',
      inputSummary: JSON.stringify(merged),
      outputPreview: outputPreview.slice(0, 1200),
    });
  } catch (err) {
    rule.history.unshift({
      id: `arun_${Date.now()}`,
      timestamp: now,
      status: 'error',
      inputSummary: JSON.stringify(merged),
      outputPreview: '',
      error: err instanceof Error ? err.message : 'Automation execution error',
    });
  }

  rule.lastRunAt = now;
  if (rule.scheduleIntervalMinutes > 0) {
    rule.nextRunAt = new Date(
      Date.now() + rule.scheduleIntervalMinutes * 60_000
    ).toISOString();
  }
  rule.history = rule.history.slice(0, 20);
  storage.persistToDisk();
  return rule;
}

let schedulerStarted = false;
export function startAutomationScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;
  setInterval(() => {
    const state = storage.getState();
    if (!state.featureFlags.enableScheduledAutomation) return;
    const nowMs = Date.now();
    for (const rule of state.automations) {
      if (
        rule.isActive &&
        rule.scheduleIntervalMinutes > 0 &&
        rule.nextRunAt &&
        new Date(rule.nextRunAt).getTime() <= nowMs
      ) {
        void executeAutomationRule(rule);
      }
    }
  }, 30_000);
}
