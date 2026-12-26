// pg-store.ts — keeps the Silver ledger in Postgres (for example a free Neon database), so it
// survives restarts on hosts with no disk. Each row is one signed ledger line; the ledger itself
// still checks every HMAC when it loads, so the database is storage only, never trusted.
// The nonce is the primary key, so two processes writing at once cannot both add the same entry.
import pg from "pg";
import type { LedgerStore } from "./ledger.ts";

export type PgLedger = { lines: string[]; store: LedgerStore; ping(timeoutMs?: number): Promise<boolean>; close(): Promise<void> };

export async function openPgLedger(connectionString: string, table = "silver_ledger"): Promise<PgLedger> {
  if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error("invalid ledger table name");
  const pool = new pg.Pool({ connectionString, max: 2 });
  pool.on("error", (error) => console.error("ledger database connection error", error));
  await pool.query(
    `create table if not exists ${table} (nonce integer primary key, line text not null, saved_at timestamptz not null default now())`,
  );
  const { rows } = await pool.query<{ line: string }>(`select line from ${table} order by nonce`);
  return {
    lines: rows.map((row) => row.line),
    store: {
      async append(nonce, line) {
        await pool.query(`insert into ${table} (nonce, line) values ($1, $2)`, [nonce, line]);
      },
    },
    /** True if the database answers a trivial query within the time limit. Never throws. */
    ping(timeoutMs = 2000) {
      const late = new Promise<boolean>((resolve) => { setTimeout(resolve, timeoutMs, false).unref(); });
      return Promise.race([pool.query("select 1").then(() => true, () => false), late]);
    },
    close: () => pool.end(),
  };
}
