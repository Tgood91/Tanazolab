// activity.ts — a player's ledger entries as a list for them, and as one log line each for the operator.
import type { Ledger, LedgerReason, Recorded } from "./ledger.ts";

const SHOWN: ReadonlySet<LedgerReason> = new Set<LedgerReason>([
  "credit", "purchase", "sale", "chain_purchase", "cashout", "cashout_paid", "cashout_refund",
]);

export type Activity = {
  at: number; // ms since 1970
  kind: LedgerReason | "mint";
  silver: number; // change to the balance
  balance: number; // after this entry
  itemId?: string;
  quantity?: number;
  /** cashout_paid only: the Silver that was paid out. It left the balance earlier, at the cash-out. */
  paidSilver?: number;
};

/** Newest first. Memos, idempotency keys and claim terms stay on the server. */
export function recentActivity(ledger: Ledger, player: string, limit = 20): Activity[] {
  const history = ledger.history(player);
  const shown = history.filter(({ entry }) => SHOWN.has(entry.reason)).slice(-limit).reverse();
  return shown.map(({ entry, balanceAfter }) => {
    const closed = entry.reason === "cashout_paid" ? history.find((other) => other.entry.nonce === entry.closes) : undefined;
    return {
      at: entry.timestamp,
      kind: entry.reason === "credit" && entry.memo === "owner mint" ? "mint" : entry.reason,
      silver: entry.deltaSilver,
      balance: balanceAfter,
      ...(entry.itemId === undefined ? {} : { itemId: entry.itemId, quantity: Math.abs(entry.deltaItems ?? 0) }),
      ...(closed ? { paidSilver: -closed.entry.deltaSilver } : {}),
    };
  });
}

/** One line for the server log, or undefined for entries that move nothing. Wallet addresses are shortened. */
export function logLine({ entry, balanceAfter }: Recorded): string | undefined {
  if (!SHOWN.has(entry.reason)) return undefined;
  const who = entry.player.replace(/^w_(0x.{4}).+(.{4})$/, "$1…$2");
  const item = entry.itemId === undefined ? "" : ` ${Math.abs(entry.deltaItems ?? 0)} x ${entry.itemId}`;
  const change = `${entry.deltaSilver > 0 ? "+" : ""}${entry.deltaSilver}`;
  return `ledger #${entry.nonce}: ${entry.reason}${item} by ${who}, ${change} Silver, balance ${balanceAfter}`;
}
