// cashout.ts — turns Silver into signed SilverClaims for contracts/src/SilverCashOut.sol.
// Order matters: the Silver leaves the ledger, on disk, before anything is signed. It comes back
// only once a finalized block proves the claim expired unpaid. If the chain can't be read, wait.
import { randomBytes } from "node:crypto";
import type { CashOutTerms, Ledger, LedgerEntry } from "./ledger.ts";

export const CASHOUT_DEFAULTS = {
  minSilver: 200, // $1
  playerDailyCap: 20_000, // SILVER-SPEC.md; also fixed in the contract
  globalDailyCap: 100_000, // keep at or below the contract's globalDailyCapSilver
  claimSeconds: 3600,
} as const;

const USDC_MICRO_PER_SILVER = 5000;
const KEY = /^[A-Za-z0-9_-]{8,64}$/;
const ADDRESS = /^0x[0-9a-f]{40}$/;

/** uint256 values are decimal strings so they survive JSON. */
export type SilverClaim = { player: string; silverAmount: string; usdcMicro: string; nonce: string; expiry: string };
export type FinalizedBlock = { number: bigint; timestamp: number };

/** The only part that touches keys or the network. chain.ts is the real one. */
export interface CashOutChain {
  chainId: number;
  contract: string;
  sign(claim: SilverClaim, terms: CashOutTerms): Promise<string>;
  finalizedBlock(): Promise<FinalizedBlock>;
  nonceUsed(terms: CashOutTerms, blockNumber: bigint): Promise<boolean>;
}

export type CashOutIntent = { silver: number; idempotencyKey: string };
export type CashOut = {
  id: number;
  /** "expired" means the refund is waiting on chain finality. */
  status: "ready" | "expired" | "paid" | "refunded";
  silver: number;
  chainId: number;
  contract: string;
  claim: SilverClaim;
  signature?: string; // only while "ready" and the account is not frozen
};
export type CashOutResult = ({ ok: true; balance: number } & CashOut) | { ok: false; reason: string };

const fail = (reason: string) => ({ ok: false as const, reason });

export class CashOutService {
  #ledger: Ledger;
  #chain: CashOutChain;
  #limits: Record<keyof typeof CASHOUT_DEFAULTS, number>;
  #now: () => number;
  #settling: Promise<{ paid: number; refunded: number; failed: number }> | undefined;

  constructor(options: {
    ledger: Ledger;
    chain: CashOutChain;
    limits?: Partial<Record<keyof typeof CASHOUT_DEFAULTS, number>>;
    now?: () => number;
  }) {
    this.#ledger = options.ledger;
    this.#chain = options.chain;
    this.#limits = { ...CASHOUT_DEFAULTS, ...options.limits };
    this.#now = options.now ?? Date.now;
  }

  /**
   * Set where a player's USDC goes. Call from game-server code only, after the player has proved they
   * own the wallet. Not on the HTTP API: a stolen shop session must not be able to redirect money.
   */
  linkWallet(player: string, wallet: string, idempotencyKey: string): void {
    const address = wallet.toLowerCase();
    if (!ADDRESS.test(address) || /^0x0+$/.test(address)) throw new Error("invalid wallet address");
    if (this.#ledger.wallet(player) === address) return;
    this.#ledger.append({ player, deltaSilver: 0, reason: "wallet", idempotencyKey, memo: address });
  }

  async request(player: string, intent: CashOutIntent): Promise<CashOutResult> {
    const { silver, idempotencyKey } = intent;
    if (typeof idempotencyKey !== "string" || !KEY.test(idempotencyKey)) return fail("invalid_idempotency_key");
    if (this.#ledger.isFrozen(player)) return fail("account_frozen");
    let entry = this.#ledger.find(player, idempotencyKey)?.entry;
    if (entry) {
      if (entry.reason !== "cashout" || entry.deltaSilver !== -silver) return fail("idempotency_conflict");
    } else {
      // Nothing may be awaited between these checks and append, or two requests could both pass.
      const wallet = this.#ledger.wallet(player);
      if (!wallet) return fail("no_wallet");
      if (!Number.isSafeInteger(silver) || silver < 1) return fail("invalid_amount");
      if (silver < this.#limits.minSilver) return fail("below_minimum");
      if (silver > this.#ledger.balance(player)) return fail("insufficient_funds");
      if (this.#ledger.cashedOutToday(player) + silver > this.#limits.playerDailyCap) return fail("daily_cash_out_cap");
      if (this.#ledger.cashedOutToday() + silver > this.#limits.globalDailyCap) return fail("global_cash_out_cap");
      entry = this.#ledger.append({
        player,
        deltaSilver: -silver,
        reason: "cashout",
        idempotencyKey,
        cashOut: {
          wallet,
          // Random, not a counter: a counter would repeat used nonces if a new ledger file were started.
          claimNonce: BigInt(`0x${randomBytes(16).toString("hex")}`).toString(),
          expiry: Math.floor(this.#now() / 1000) + this.#limits.claimSeconds,
          chainId: this.#chain.chainId,
          contract: this.#chain.contract,
        },
      }).entry;
    }
    const cashOut = await this.#describe(entry);
    return { ok: true, ...cashOut, balance: this.#ledger.balance(player) };
  }

  /** A player's unfinished cash-outs, signed again if still valid, so a lost response loses nothing. */
  open(player: string): Promise<CashOut[]> {
    return Promise.all(this.#ledger.openCashOuts().filter((e) => e.player === player).map((e) => this.#describe(e)));
  }

  /** Close every cash-out the chain can decide. Safe to call at any time; overlapping calls share one run. */
  settle() {
    this.#settling ??= this.#settle().finally(() => { this.#settling = undefined; });
    return this.#settling;
  }

  async #settle() {
    const totals = { paid: 0, refunded: 0, failed: 0 };
    const open = this.#ledger.openCashOuts();
    if (open.length === 0) return totals;
    const block = await this.#chain.finalizedBlock();
    for (const entry of open) {
      const terms = entry.cashOut!;
      let used: boolean;
      try {
        if (terms.chainId !== this.#chain.chainId) throw new Error(`cash-out ${entry.nonce} is on chain ${terms.chainId}`);
        used = await this.#chain.nonceUsed(terms, block.number);
      } catch (error) {
        console.error(error);
        totals.failed++;
        continue;
      }
      // The contract accepts a claim while block.timestamp <= expiry, so once a finalized block is past
      // that, no later block can pay it. The local clock check guards against a bad RPC timestamp.
      const expired = block.timestamp > terms.expiry && this.#now() / 1000 > terms.expiry;
      if (used) this.#close(entry, "cashout_paid");
      else if (expired) this.#close(entry, "cashout_refund");
      else continue;
      totals[used ? "paid" : "refunded"]++;
    }
    return totals;
  }

  #close(entry: LedgerEntry, reason: "cashout_paid" | "cashout_refund"): void {
    this.#ledger.append({
      player: entry.player,
      deltaSilver: reason === "cashout_refund" ? -entry.deltaSilver : 0,
      reason,
      idempotencyKey: closingKey(entry),
      closes: entry.nonce,
    });
  }

  async #describe(entry: LedgerEntry): Promise<CashOut> {
    const terms = entry.cashOut!;
    const silver = -entry.deltaSilver;
    const closed = this.#ledger.find(entry.player, closingKey(entry))?.entry.reason;
    const status = closed === "cashout_paid" ? "paid"
      : closed === "cashout_refund" ? "refunded"
      : this.#now() / 1000 > terms.expiry ? "expired" : "ready";
    const claim = {
      player: terms.wallet,
      silverAmount: String(silver),
      usdcMicro: String(silver * USDC_MICRO_PER_SILVER),
      nonce: terms.claimNonce,
      expiry: String(terms.expiry),
    };
    return {
      id: entry.nonce, status, silver, chainId: terms.chainId, contract: terms.contract, claim,
      ...(status === "ready" && !this.#ledger.isFrozen(entry.player) ? { signature: await this.#chain.sign(claim, terms) } : {}),
    };
  }
}

/** The colon keeps this out of reach of player-chosen keys, which could otherwise block a refund. */
const closingKey = (entry: LedgerEntry) => `close:${entry.nonce}`;
