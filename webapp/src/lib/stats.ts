/** Wilson score interval for a binomial proportion (95% by default). */
export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 0];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

export const pct = (x: number | null | undefined, digits = 1) =>
  x === null || x === undefined || Number.isNaN(x) ? "—" : `${(x * 100).toFixed(digits)}%`;

export const usd = (x: number | null | undefined) =>
  x === null || x === undefined ? "—" : x < 0.01 ? `$${x.toFixed(4)}` : `$${x.toFixed(3)}`;

/**
 * Runs that are not billed per token, so cost_usd is an estimate at API prices: Claude Code on a Claude subscription
 * ("claude-code") and open models on a local GPU server ("local").
 */
export const costBackend = (modelParams: unknown) => (modelParams as { backend?: string } | null | undefined)?.backend ?? null;
export const isEstimatedCost = (modelParams: unknown) => ["claude-code", "local"].includes(costBackend(modelParams) ?? "");
export const estCostLabel = (backend: string | null) => (backend === "local" ? "Local GPU · est. cost" : "Claude plan · est. cost");
export const estCostNote = (backend: string | null) =>
  backend === "local"
    ? "Run on a local GPU server. Not billed per token; cost is estimated at the average OpenRouter rate."
    : "Run through Claude Code on a Claude subscription. Not billed per token; cost is estimated at API list prices.";
export const EST_COST_NOTE = "Not billed per token; cost is estimated at API prices.";
