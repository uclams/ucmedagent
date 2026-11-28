import "server-only";
import { Client, Pool, type PoolClient, type QueryResultRow } from "pg";

/**
 * Local dev / Node: a pooled connection to DATABASE_URL.
 * Cloudflare Workers: Hyperdrive does the pooling; Workers cannot share sockets across requests,
 * so we open a short-lived client per query (cheap through Hyperdrive).
 */
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

export async function connectionString(): Promise<string> {
  if (onWorkers) {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const hd = (env as unknown as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE;
    if (hd?.connectionString) return hd.connectionString;
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL (or HYPERDRIVE binding) is not configured");
  return process.env.DATABASE_URL;
}

let pool: Pool | null = null;
async function nodePool(): Promise<Pool> {
  if (!pool) {
    const cs = await connectionString();
    const ca = process.env.DATABASE_CA_CERT;
    const ssl = ca ? { ca, rejectUnauthorized: true } : cs.includes("sslmode=require") ? { rejectUnauthorized: false } : undefined;
    pool = new Pool({ connectionString: cs, max: 5, ssl });
  }
  return pool;
}

export async function q<T extends QueryResultRow = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!onWorkers) return (await (await nodePool()).query<T>(text, params)).rows;
  const c = new Client({ connectionString: await connectionString() });
  await c.connect();
  try {
    return (await c.query<T>(text, params)).rows;
  } finally {
    c.end().catch(() => {});
  }
}

type Tx = Pick<PoolClient, "query">;
/** One connection for a multi-statement unit (transactions). */
export async function withClient<R>(fn: (c: Tx) => Promise<R>): Promise<R> {
  if (!onWorkers) {
    const c = await (await nodePool()).connect();
    try { return await fn(c); } finally { c.release(); }
  }
  const c = new Client({ connectionString: await connectionString() });
  await c.connect();
  try { return await fn(c); } finally { c.end().catch(() => {}); }
}
