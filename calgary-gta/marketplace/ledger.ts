// ledger.ts — append-only Silver ledger (see ../SILVER-SPEC.md).
// Balances and inventory are never stored, only rebuilt from entries. Each HMAC also covers the
// previous one, so editing, dropping or reordering a line makes the ledger refuse to load.
// One process per file: writes are synchronous and are not coordinated between processes.
// With a `store` (a database, see pg-store.ts) each line is also written there, in nonce order, and
// `durable()` resolves once every line so far is saved. A failed store write closes the ledger.
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  closeSync, existsSync, fsyncSync, openSync, readFileSync, truncateSync, writeSync,
} from "node:fs";

export type LedgerReason =
  | "credit" | "purchase" | "sale" | "freeze" | "unfreeze"
  | "wallet" // memo holds the linked address
  | "chain_purchase" // paid for in USDC; memo holds "chainId:marketplace"
  | "cashout" | "cashout_paid" | "cashout_refund";

/** Everything needed to rebuild a signed SilverClaim. The amount is the entry's deltaSilver. */
export type CashOutTerms = {
  wallet: string;
  claimNonce: string; // uint256, decimal
  expiry: number; // unix seconds
  chainId: number;
  contract: string;
};

export type LedgerInput = {
  player: string;
  deltaSilver: number;
  reason: LedgerReason;
  idempotencyKey: string;
  itemId?: string;
  deltaItems?: number;
  memo?: string;
  cashOut?: CashOutTerms;
  /** For cashout_paid and cashout_refund: the nonce of the cashout entry being closed. */
  closes?: number;
};

/** Somewhere outside the process to keep ledger lines. Lines arrive one at a time, in nonce order. */
export type LedgerStore = { append(nonce: number, line: string): Promise<void> };

export type LedgerEntry = LedgerInput & { nonce: number; timestamp: number; hmac: string };
export type Recorded = { entry: LedgerEntry; balanceAfter: number; ownedAfter: number };

type Account = {
  balance: number;
  items: Map<string, number>;
  paid: Map<string, number>; // Silver spent on the copies still owned
  onChain: Map<string, number>; // copies paid for in USDC, per item
  delivered: Map<string, number>; // the same, per marketplace contract and item
  frozen: boolean;
  wallet: string | undefined;
  records: Map<string, Recorded>;
  earned: Map<string, number>;
  cashedOut: Map<string, number>;
};

const GENESIS = "genesis";
const utcDay = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);

export class Ledger {
  #secret: string;
  #now: () => number;
  #fd: number | undefined;
  #store: LedgerStore | undefined;
  #onSaved: ((recorded: Recorded) => void) | undefined;
  #pending: Promise<void> = Promise.resolve();
  #broken = false;
  #lastHmac = GENESIS;
  #nonce = 0;
  #accounts = new Map<string, Account>();
  #netSold = new Map<string, number>();
  #openCashOuts = new Map<number, LedgerEntry>();
  #cashedOut = new Map<string, number>();

  /**
   * Omit `file` and `store` for an in-memory ledger (tests, demo). With a `store`, pass the lines it
   * already holds as `lines`, oldest first. `onSaved` runs once per new entry, after it is saved.
   */
  constructor(options: { secret: string; file?: string; store?: LedgerStore; lines?: readonly string[]; now?: () => number; onSaved?: (recorded: Recorded) => void }) {
    if (options.secret.length < 32) throw new Error("ledger secret must be at least 32 characters");
    if (options.file && options.store) throw new Error("use a ledger file or a store, not both");
    this.#secret = options.secret;
    this.#now = options.now ?? Date.now;
    this.#onSaved = options.onSaved;
    if (options.store) {
      this.#loadLines(options.lines ?? []);
      this.#store = options.store;
    }
    if (options.file) {
      if (existsSync(options.file)) this.#load(options.file);
      this.#fd = openSync(options.file, "a", 0o600);
    }
  }

  balance(player: string): number { return this.#accounts.get(player)?.balance ?? 0; }
  owned(player: string, itemId: string): number { return this.#accounts.get(player)?.items.get(itemId) ?? 0; }
  /** Copies that may be sold for Silver. Copies paid for in USDC may not, or buying one would be a way to buy Silver. */
  sellable(player: string, itemId: string): number {
    return this.owned(player, itemId) - (this.#accounts.get(player)?.onChain.get(itemId) ?? 0);
  }
  /** Copies already handed over for purchases on one marketplace contract. */
  delivered(player: string, itemId: string, market: string): number {
    return this.#accounts.get(player)?.delivered.get(`${market}:${itemId}`) ?? 0;
  }
  /** What the player paid, on average, for this many of the copies they bought with Silver. */
  paidFor(player: string, itemId: string, quantity: number): number {
    const account = this.#accounts.get(player);
    const owned = this.sellable(player, itemId);
    if (!account || quantity < 1 || quantity > owned) return 0;
    return Number(BigInt(account.paid.get(itemId) ?? 0) * BigInt(quantity) / BigInt(owned));
  }
  isFrozen(player: string): boolean { return this.#accounts.get(player)?.frozen ?? false; }
  netSold(itemId: string): number { return this.#netSold.get(itemId) ?? 0; }
  /** How many entries the ledger holds (entries are numbered from 1). */
  get entries(): number { return this.#nonce; }
  find(player: string, key: string): Recorded | undefined { return this.#accounts.get(player)?.records.get(key); }
  /** Every entry for one player, oldest first. */
  history(player: string): Recorded[] { return [...(this.#accounts.get(player)?.records.values() ?? [])]; }
  earnedToday(player: string): number { return this.#accounts.get(player)?.earned.get(utcDay(this.#now())) ?? 0; }
  wallet(player: string): string | undefined { return this.#accounts.get(player)?.wallet; }
  /** Cash-outs that are neither confirmed paid nor refunded. */
  openCashOuts(): LedgerEntry[] { return [...this.#openCashOuts.values()]; }
  /** Silver sent to cash-out today (UTC), less refunds, for one player or for everyone. */
  cashedOutToday(player?: string): number {
    const days = player === undefined ? this.#cashedOut : this.#accounts.get(player)?.cashedOut;
    return days?.get(utcDay(this.#now())) ?? 0;
  }

  inventory(player: string): Record<string, number> {
    const items = this.#accounts.get(player)?.items ?? new Map<string, number>();
    return Object.fromEntries([...items].filter(([, count]) => count > 0));
  }

  append(input: LedgerInput): Recorded {
    if (this.#broken) throw new Error("ledger is closed after a failed write; restart to reload it");
    this.#check(input);
    const unsigned = { ...input, nonce: this.#nonce + 1, timestamp: this.#now() };
    const entry: LedgerEntry = { ...unsigned, hmac: this.#sign(unsigned) };
    if (this.#fd !== undefined) {
      // Money and item move in this one line, so a crash cannot leave a half-finished trade.
      const line = Buffer.from(JSON.stringify(entry) + "\n");
      try {
        if (writeSync(this.#fd, line) !== line.length) throw new Error("short ledger write");
        fsyncSync(this.#fd);
      } catch (error) {
        this.#broken = true;
        throw error;
      }
    }
    if (this.#store) {
      // Chained, so lines reach the store in nonce order; after one failure every later write fails too.
      const store = this.#store;
      const line = JSON.stringify(entry);
      this.#pending = this.#pending.then(() => store.append(entry.nonce, line));
      this.#pending.catch(() => { this.#broken = true; });
    }
    const recorded = this.#apply(entry);
    const onSaved = this.#onSaved;
    // A failed write is reported through durable(), and a failing listener must not undo a saved trade.
    if (onSaved) this.#pending.then(() => onSaved(recorded)).catch(() => {});
    return recorded;
  }

  /** Resolves once every entry appended so far is saved in the store. Rejects if a store write failed. */
  durable(): Promise<void> { return this.#pending; }

  close(): void {
    if (this.#fd !== undefined) closeSync(this.#fd);
    this.#fd = undefined;
    this.#broken = true;
  }

  #sign(unsigned: Omit<LedgerEntry, "hmac">): string {
    const e = unsigned;
    const payload = JSON.stringify([
      this.#lastHmac, e.nonce, e.timestamp, e.player, e.deltaSilver, e.reason, e.idempotencyKey,
      e.itemId ?? null, e.deltaItems ?? null, e.memo ?? null,
      ...(e.cashOut ? [e.cashOut.wallet, e.cashOut.claimNonce, e.cashOut.expiry, e.cashOut.chainId, e.cashOut.contract] : []),
      ...(e.closes === undefined ? [] : [e.closes]),
    ]);
    return createHmac("sha256", this.#secret).update(`ledger:${payload}`).digest("hex");
  }

  #check(input: LedgerInput): void {
    if (this.find(input.player, input.idempotencyKey)) throw new Error("duplicate idempotency key");
    const balance = this.balance(input.player) + input.deltaSilver;
    if (!Number.isSafeInteger(input.deltaSilver) || !Number.isSafeInteger(balance) || balance < 0) {
      throw new Error("ledger entry would leave an invalid balance");
    }
    if ((input.reason === "cashout") !== (input.cashOut !== undefined && input.deltaSilver < 0)) {
      throw new Error("cash-out entry without terms or amount");
    }
    if (input.reason === "cashout_paid" || input.reason === "cashout_refund") {
      const open = this.#openCashOuts.get(input.closes ?? -1);
      const expected = input.reason === "cashout_refund" && open ? -open.deltaSilver : 0;
      if (!open || open.player !== input.player || input.deltaSilver !== expected) {
        throw new Error("entry does not match an open cash-out");
      }
    }
    const deltaItems = input.deltaItems ?? 0;
    if (input.reason === "chain_purchase" && (input.deltaSilver !== 0 || deltaItems < 1 || !input.itemId || !input.memo)) {
      throw new Error("bad on-chain purchase entry");
    }
    if (deltaItems < 0 && this.sellable(input.player, input.itemId ?? "") + deltaItems < 0) {
      throw new Error("items paid for in USDC cannot be sold");
    }
    const owned = this.owned(input.player, input.itemId ?? "") + deltaItems;
    if (!Number.isSafeInteger(deltaItems) || !Number.isSafeInteger(owned) || owned < 0) {
      throw new Error("ledger entry would leave an invalid inventory");
    }
  }

  #apply(entry: LedgerEntry): Recorded {
    let account = this.#accounts.get(entry.player);
    if (!account) {
      account = { balance: 0, items: new Map(), paid: new Map(), onChain: new Map(), delivered: new Map(), frozen: false, wallet: undefined, records: new Map(), earned: new Map(), cashedOut: new Map() };
      this.#accounts.set(entry.player, account);
    }
    account.balance += entry.deltaSilver;
    let ownedAfter = 0;
    if (entry.itemId !== undefined) {
      const delta = entry.deltaItems ?? 0;
      const paidChange = delta < 0 ? -this.paidFor(entry.player, entry.itemId, -delta) : -entry.deltaSilver;
      account.paid.set(entry.itemId, (account.paid.get(entry.itemId) ?? 0) + paidChange);
      ownedAfter = (account.items.get(entry.itemId) ?? 0) + delta;
      account.items.set(entry.itemId, ownedAfter);
      this.#netSold.set(entry.itemId, this.netSold(entry.itemId) + delta);
    }
    if (entry.reason === "chain_purchase") {
      const key = `${entry.memo}:${entry.itemId}`;
      account.onChain.set(entry.itemId!, (account.onChain.get(entry.itemId!) ?? 0) + entry.deltaItems!);
      account.delivered.set(key, (account.delivered.get(key) ?? 0) + entry.deltaItems!);
    }
    if (entry.reason === "credit") {
      const day = utcDay(entry.timestamp);
      account.earned.set(day, (account.earned.get(day) ?? 0) + entry.deltaSilver);
    }
    if (entry.reason === "freeze") account.frozen = true;
    if (entry.reason === "unfreeze") account.frozen = false;
    if (entry.reason === "wallet") account.wallet = entry.memo;
    if (entry.reason === "cashout") {
      this.#openCashOuts.set(entry.nonce, entry);
      this.#countCashOut(account, entry, -entry.deltaSilver);
    }
    if (entry.closes !== undefined) {
      const closed = this.#openCashOuts.get(entry.closes)!;
      this.#openCashOuts.delete(entry.closes);
      if (entry.reason === "cashout_refund") this.#countCashOut(account, closed, closed.deltaSilver);
    }
    const recorded = { entry, balanceAfter: account.balance, ownedAfter };
    account.records.set(entry.idempotencyKey, recorded);
    this.#nonce = entry.nonce;
    this.#lastHmac = entry.hmac;
    return recorded;
  }

  #countCashOut(account: Account, cashOut: LedgerEntry, silver: number): void {
    const day = utcDay(cashOut.timestamp);
    for (const days of [account.cashedOut, this.#cashedOut]) days.set(day, (days.get(day) ?? 0) + silver);
  }

  #load(file: string): void {
    const bytes = readFileSync(file);
    // A last line with no newline is a write that crashed before anyone got a receipt: drop it.
    const end = bytes.lastIndexOf(0x0a) + 1;
    this.#loadLines(bytes.subarray(0, end).toString("utf8").split("\n").slice(0, -1));
    if (end < bytes.length) truncateSync(file, end);
  }

  #loadLines(lines: readonly string[]): void {
    lines.forEach((line, index) => {
      try {
        const { hmac, ...unsigned } = JSON.parse(line) as LedgerEntry;
        const expected = Buffer.from(this.#sign(unsigned));
        const actual = Buffer.from(String(hmac));
        if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) throw new Error("bad HMAC");
        if (unsigned.nonce !== this.#nonce + 1) throw new Error("bad nonce");
        this.#check(unsigned);
        this.#apply({ ...unsigned, hmac });
      } catch (error) {
        const hint = index === 0 && (error as Error).message === "bad HMAC" ? " (was MARKETPLACE_SECRET changed?)" : "";
        throw new Error(`ledger line ${index + 1} rejected: ${(error as Error).message}${hint}`);
      }
    });
  }
}
