/** Cohen's kappa for two label sequences (any categorical labels). */
export function cohenKappa(a: string[], b: string[]): { n: number; agree: number; po: number; pe: number; kappa: number | null } {
  const n = Math.min(a.length, b.length);
  if (!n) return { n: 0, agree: 0, po: 0, pe: 0, kappa: null };
  const cats = [...new Set([...a.slice(0, n), ...b.slice(0, n)])];
  let agree = 0;
  const ca: Record<string, number> = {}, cb: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) agree++;
    ca[a[i]] = (ca[a[i]] ?? 0) + 1;
    cb[b[i]] = (cb[b[i]] ?? 0) + 1;
  }
  const po = agree / n;
  const pe = cats.reduce((s, c) => s + ((ca[c] ?? 0) / n) * ((cb[c] ?? 0) / n), 0);
  const kappa = pe === 1 ? (po === 1 ? 1 : null) : (po - pe) / (1 - pe);
  return { n, agree, po, pe, kappa };
}
