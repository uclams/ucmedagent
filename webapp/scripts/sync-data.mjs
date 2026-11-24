// Copies shared reference data from the repo into the webapp bundle (Workers have no filesystem access).
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pairs = [["../../ucla/reference_ranges.json", "../src/data/reference_ranges.json"]];
for (const [from, to] of pairs) {
  const src = resolve(here, from), dst = resolve(here, to);
  if (!existsSync(src)) { console.warn(`sync-data: ${src} not found, keeping existing copy`); continue; }
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(src, dst);
  console.log(`sync-data: ${from} → ${to}`);
}
