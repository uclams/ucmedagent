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

/** Runs made through Claude Code on a Claude subscription: not billed per token; cost_usd is an API list-price estimate. */
export const isEstimatedCost = (modelParams: unknown) =>
  (modelParams as { backend?: string } | null | undefined)?.backend === "claude-code";
export const EST_COST_NOTE = "Run through Claude Code on a Claude subscription. Not billed per token; cost is estimated at API list prices.";
