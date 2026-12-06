import {
  ABEvaluationCriteria,
  ABVariantMetrics,
  MultiAgentEdge,
  MultiAgentNode,
} from './types';

/**
 * Deterministic safe condition evaluator for Multi-Agent Condition/Router nodes.
 * Never calls eval() or new Function().
 */
export function evaluateSafeCondition(
  expression: string | undefined,
  text: string
): boolean {
  const expr = (expression || '').trim();
  if (!expr) return true;
  const lower = expr.toLowerCase();

  if (lower.startsWith('contains:')) {
    const needle = expr.slice('contains:'.length).trim().toLowerCase();
    return text.toLowerCase().includes(needle);
  }
  if (lower.startsWith('not_contains:')) {
    const needle = expr.slice('not_contains:'.length).trim().toLowerCase();
    return !text.toLowerCase().includes(needle);
  }
  if (lower.startsWith('min_length:')) {
    const n = Number(expr.slice('min_length:'.length).trim());
    return Number.isFinite(n) ? text.trim().length >= n : false;
  }
  if (lower.startsWith('max_length:')) {
    const n = Number(expr.slice('max_length:'.length).trim());
    return Number.isFinite(n) ? text.trim().length <= n : false;
  }
  if (lower === 'is_json') {
    try {
      JSON.parse(text);
      return true;
    } catch {
      return false;
    }
  }
  if (lower === 'has_error') {
    return /\b(error|failed|exception|invalid)\b/i.test(text);
  }
  return text.toLowerCase().includes(lower);
}

/**
 * Validates Multi-Agent DAG (supports 11 node types, blocks cycles and exceeding maxDepth).
 */
export function validateMultiAgentGraph(
  nodes: MultiAgentNode[],
  edges: MultiAgentEdge[],
  maxDepth = 25
): { valid: boolean; error?: string; layers: MultiAgentNode[][] } {
  if (nodes.length === 0) {
    return { valid: false, error: 'Multi-Agent workflow must have at least one node.', layers: [] };
  }
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const adj = new Map<string, string[]>(nodes.map((n) => [n.id, []]));

  for (const e of edges) {
    if (!nodeMap.has(e.fromNodeId) || !nodeMap.has(e.toNodeId)) {
      return { valid: false, error: `Edge ${e.id} references unknown node.`, layers: [] };
    }
    if (e.fromNodeId === e.toNodeId) {
      return { valid: false, error: 'Self-loop edges are prohibited.', layers: [] };
    }
    adj.get(e.fromNodeId)!.push(e.toNodeId);
    inDegree.set(e.toNodeId, (inDegree.get(e.toNodeId) || 0) + 1);
  }

  let frontier: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) frontier.push(id);
  }

  const layers: MultiAgentNode[][] = [];
  let visitedCount = 0;

  while (frontier.length > 0) {
    if (layers.length >= maxDepth) {
      return {
        valid: false,
        error: `Workflow depth exceeds maxDepth guard (${maxDepth}).`,
        layers: [],
      };
    }
    const currentLayer: MultiAgentNode[] = [];
    const nextFrontier: string[] = [];
    for (const id of frontier) {
      visitedCount++;
      currentLayer.push(nodeMap.get(id)!);
      for (const nxt of adj.get(id) || []) {
        const nd = (inDegree.get(nxt) || 0) - 1;
        inDegree.set(nxt, nd);
        if (nd === 0) nextFrontier.push(nxt);
      }
    }
    layers.push(currentLayer);
    frontier = nextFrontier;
  }

  if (visitedCount !== nodes.length) {
    return {
      valid: false,
      error: 'Cycle detected in Multi-Agent graph. Remove loops to continue.',
      layers: [],
    };
  }

  return { valid: true, layers };
}

/**
 * Deterministic format check for A/B testing & benchmark outputs.
 */
export function checkDeterministicOutputFormat(
  output: string,
  expectedFormat: 'markdown' | 'json' | 'xml' | 'text'
): boolean {
  const txt = output.trim();
  if (!txt) return false;
  if (expectedFormat === 'json') {
    const cleaned = txt.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    try {
      JSON.parse(cleaned);
      return true;
    } catch {
      return false;
    }
  }
  if (expectedFormat === 'xml') {
    return /<[a-zA-Z_][a-zA-Z0-9_-]*>[\s\S]*<\/[a-zA-Z_][a-zA-Z0-9_-]*>/.test(txt);
  }
  if (expectedFormat === 'markdown') {
    return /(^|\n)#{1,4}\s+|(^|\n)-\s+|\*\*/m.test(txt);
  }
  return txt.length >= 20;
}

/**
 * Weighted composite score computation for A/B Variant metrics.
 */
export function computeABWeightedScore(
  scores: {
    accuracy: number;
    instructionFollowing: number;
    completeness: number;
    consistency: number;
    formatCompliance: number;
    relevance: number;
  },
  criteria: ABEvaluationCriteria
): number {
  const totalWeight =
    criteria.accuracyWeight +
    criteria.instructionFollowingWeight +
    criteria.completenessWeight +
    criteria.consistencyWeight +
    criteria.formatComplianceWeight +
    criteria.relevanceWeight;
  if (totalWeight <= 0) return 0;

  const weighted =
    scores.accuracy * criteria.accuracyWeight +
    scores.instructionFollowing * criteria.instructionFollowingWeight +
    scores.completeness * criteria.completenessWeight +
    scores.consistency * criteria.consistencyWeight +
    scores.formatCompliance * criteria.formatComplianceWeight +
    scores.relevance * criteria.relevanceWeight;

  return Math.round(weighted / totalWeight);
}

export function pickWinningABVariant(results: ABVariantMetrics[]): string | undefined {
  if (results.length === 0) return undefined;
  const sorted = [...results].sort((a, b) => {
    if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
    return a.avgLatencyMs - b.avgLatencyMs;
  });
  return sorted[0].variantId;
}
