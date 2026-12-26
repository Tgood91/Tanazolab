// service.ts — server-side marketplace. Clients send intent (item, quantity, key); price, stock,
// balance and ownership are all decided here from the catalog and the ledger.
import { recentActivity, type Activity } from "./activity.ts";
import { Ledger, type LedgerReason, type Recorded } from "./ledger.ts";
import { pageCatalog, quotePurchase, quoteSale, type CatalogFilters, type MarketItem } from "./marketplace.ts";

export const SERVICE_DEFAULTS = {
  dailyEarnCap: 50000, // SILVER-SPEC.md
  maxOrderQuantity: 10,
  tradesPerWindow: 10, // per player, per vendor
  windowMs: 10_000,
} as const;

export type TradeIntent = { itemId: string; quantity: number; idempotencyKey: string };
export type Receipt = {
  ok: true;
  reason: "purchased" | "sold" | "credited";
  itemId?: string;
  quantity?: number;
  total: number;
  balanceAfter: number;
  ownedAfter?: number;
  nonce: number;
};
export type Result = Receipt | { ok: false; reason: string };

type Options = {
  catalog: readonly MarketItem[];
  ledger: Ledger;
  /** Total units ever put on sale per item id. Overrides a listing's own `stock`; with neither, unlimited. */
  stock?: Record<string, number>;
  limits?: Partial<Record<keyof typeof SERVICE_DEFAULTS, number>>;
  now?: () => number;
};

const fail = (reason: string) => ({ ok: false as const, reason });
const KEY = /^[A-Za-z0-9_-]{8,64}$/;
const RECEIPT_REASON = { purchase: "purchased", sale: "sold", credit: "credited" } as const;

export class MarketplaceService {
  #catalog: readonly MarketItem[];
  #items = new Map<string, MarketItem>();
  #ledger: Ledger;
  #stock: Map<string, number>;
  #limits: Record<keyof typeof SERVICE_DEFAULTS, number>;
  #now: () => number;
  #recent = new Map<string, number[]>();

  constructor(options: Options) {
    this.#catalog = options.catalog;
    for (const item of options.catalog) {
      const id = item.id || item.model;
      if (!id || this.#items.has(id)) throw new Error(`missing or duplicate listing id: ${id}`);
      this.#items.set(id, item);
    }
    this.#ledger = options.ledger;
    this.#stock = new Map(options.catalog.flatMap((item) =>
      typeof item.stock === "number" ? [[(item.id || item.model)!, item.stock] as const] : []));
    for (const [id, units] of Object.entries(options.stock ?? {})) this.#stock.set(id, units);
    this.#limits = { ...SERVICE_DEFAULTS, ...options.limits };
    this.#now = options.now ?? Date.now;
  }

  catalog(filters?: CatalogFilters) {
    const page = pageCatalog(this.#catalog, filters);
    if (!page.ok) return page;
    return {
      ...page,
      items: page.items.map((item) => {
        const stock = this.stockLeft((item.id || item.model)!);
        return stock === undefined ? item : { ...item, stock };
      }),
    };
  }

  account(player: string) {
    return {
      balance: this.#ledger.balance(player),
      inventory: this.#ledger.inventory(player),
      frozen: this.#ledger.isFrozen(player),
    };
  }

  /** The player's latest entries, newest first. */
  activity(player: string): Activity[] { return recentActivity(this.#ledger, player); }

  /** Units left, or undefined when the item is unlimited. */
  stockLeft(itemId: string): number | undefined {
    const total = this.#stock.get(itemId);
    return total === undefined ? undefined : Math.max(0, total - this.#ledger.netSold(itemId));
  }

  buy(player: string, intent: TradeIntent, jobAuthorized = false): Result {
    return this.#trade("purchase", player, intent, jobAuthorized);
  }

  sell(player: string, intent: TradeIntent, jobAuthorized = false): Result {
    return this.#trade("sale", player, intent, jobAuthorized);
  }

  /** Pay a player (job payout, x402 top-up). Call from game-server code only; never expose it to clients. */
  credit(player: string, silver: number, memo: string, idempotencyKey: string): Result {
    if (!KEY.test(idempotencyKey)) return fail("invalid_idempotency_key");
    if (!Number.isSafeInteger(silver) || silver < 1) return fail("invalid_amount");
    const previous = this.#ledger.find(player, idempotencyKey);
    if (previous) {
      return previous.entry.reason === "credit" && previous.entry.deltaSilver === silver
        ? receipt(previous) : fail("idempotency_conflict");
    }
    if (this.#ledger.isFrozen(player)) return fail("account_frozen");
    if (this.#ledger.earnedToday(player) + silver > this.#limits.dailyEarnCap) return fail("daily_earn_cap");
    if (!Number.isSafeInteger(this.#ledger.balance(player) + silver)) return fail("invalid_total");
    return receipt(this.#ledger.append({ player, deltaSilver: silver, reason: "credit", idempotencyKey, memo }));
  }

  /** Freezes live in the ledger, so they survive a restart. */
  setFrozen(player: string, frozen: boolean, memo: string, idempotencyKey: string): void {
    if (this.#ledger.isFrozen(player) === frozen) return;
    this.#ledger.append({ player, deltaSilver: 0, reason: frozen ? "freeze" : "unfreeze", idempotencyKey, memo });
  }

  #trade(reason: LedgerReason & ("purchase" | "sale"), player: string, intent: TradeIntent, authorized: boolean): Result {
    const { itemId, quantity, idempotencyKey } = intent;
    if (typeof idempotencyKey !== "string" || !KEY.test(idempotencyKey)) return fail("invalid_idempotency_key");
    const sign = reason === "purchase" ? 1 : -1;

    // A repeated tap or network retry gets the original receipt back, not a second charge.
    const previous = this.#ledger.find(player, idempotencyKey);
    if (previous) {
      const { entry } = previous;
      return entry.reason === reason && entry.itemId === itemId && entry.deltaItems === sign * quantity
        ? receipt(previous) : fail("idempotency_conflict");
    }

    if (this.#ledger.isFrozen(player)) return fail("account_frozen");
    const item = typeof itemId === "string" ? this.#items.get(itemId) : undefined;
    if (!item) return fail("unknown_item");
    if (!this.#withinRate(player, item.vendor ?? "")) return fail("rate_limited");
    if (typeof quantity === "number" && quantity > this.#limits.maxOrderQuantity) return fail("order_too_large");

    if (reason === "sale" && quantity <= this.#ledger.owned(player, itemId) && quantity > this.#ledger.sellable(player, itemId)) {
      return fail("bought_with_usdc");
    }
    const balance = this.#ledger.balance(player);
    const quote = reason === "purchase"
      ? quotePurchase(balance, item, quantity, authorized)
      : quoteSale(balance, item, quantity, this.#ledger.owned(player, itemId), authorized);
    if (!quote.ok) return quote;
    if (reason === "purchase" && typeof item.perPlayer === "number"
      && this.#ledger.owned(player, itemId) + quantity > item.perPlayer) return fail("player_limit");
    const left = this.stockLeft(itemId);
    if (reason === "purchase" && left !== undefined && left < quantity) return fail("out_of_stock");

    // A resale pays today's price or what the player paid, whichever is lower. Otherwise raising a
    // price would let earlier buyers sell back at a profit and cash it out.
    const deltaSilver = reason === "purchase"
      ? -quote.total : Math.min(quote.total, this.#ledger.paidFor(player, itemId, quantity));
    return receipt(this.#ledger.append({
      player,
      deltaSilver,
      reason,
      idempotencyKey,
      itemId,
      deltaItems: sign * quantity,
    }));
  }

  #withinRate(player: string, vendor: string): boolean {
    const key = JSON.stringify([player, vendor]);
    const since = this.#now() - this.#limits.windowMs;
    if (this.#recent.size > 10_000) {
      for (const [k, times] of this.#recent) if (times.at(-1)! <= since) this.#recent.delete(k);
    }
    const times = (this.#recent.get(key) ?? []).filter((time) => time > since);
    const allowed = times.length < this.#limits.tradesPerWindow;
    if (allowed) times.push(this.#now());
    this.#recent.set(key, times);
    return allowed;
  }
}

function receipt({ entry, balanceAfter, ownedAfter }: Recorded): Receipt {
  return {
    ok: true,
    reason: RECEIPT_REASON[entry.reason as keyof typeof RECEIPT_REASON],
    ...(entry.itemId === undefined ? {} : {
      itemId: entry.itemId, quantity: Math.abs(entry.deltaItems ?? 0), ownedAfter,
    }),
    total: Math.abs(entry.deltaSilver),
    balanceAfter,
    nonce: entry.nonce,
  };
}
