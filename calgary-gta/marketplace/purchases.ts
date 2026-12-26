// purchases.ts — delivers items bought with USDC on CalgaryMarketplace.sol.
// The contract keeps a running total per wallet and item, so delivery is: chain total minus what the
// ledger has already delivered. Nothing is scanned or remembered between runs, so a restart, a retry or
// a lost response can neither skip an item nor deliver it twice.
import type { Ledger } from "./ledger.ts";
import type { MarketItem } from "./marketplace.ts";

export type Listing = { price: number; stock: number; perPlayer: number; active: boolean };
export type MarketSnapshot = {
  owner: string; signer: string; marketPaused: boolean; escrowPaused: boolean;
  /** USDC micro-units, as decimal strings. */
  reserve: string; revenue: string;
  listings: Listing[];
};

/** The only part that touches the network. chain.ts is the real one. */
export interface MarketChain {
  chainId: number;
  contract: string;
  escrow: string;
  usdc: string;
  itemHash(itemId: string): string;
  /** Total units this wallet has ever bought, one number per item, a few blocks behind the newest. */
  bought(wallet: string, itemIds: string[]): Promise<number[]>;
  snapshot(itemIds: string[]): Promise<MarketSnapshot>;
  verifyMessage(wallet: string, message: string, signature: string): Promise<boolean>;
}

/** One wallet is one player. Two players sharing a wallet would both be handed its items. */
export const walletPlayer = (wallet: string) => `w_${wallet.toLowerCase()}`;
const WALLET_PLAYER = /^w_(0x[0-9a-f]{40})$/;
/** The wallet behind a wallet player, or undefined for any other player. */
export const walletOf = (player: string): string | undefined => WALLET_PLAYER.exec(player)?.[1];

export class PurchaseDelivery {
  #ledger: Ledger;
  #chain: MarketChain;
  #ids: string[];

  constructor(options: { ledger: Ledger; chain: MarketChain; catalog: readonly MarketItem[] }) {
    this.#ledger = options.ledger;
    this.#chain = options.chain;
    this.#ids = options.catalog.map((item) => (item.id || item.model)!);
  }

  /** Hand over everything this wallet player has paid for and not received. Safe to call at any time. */
  async deliver(player: string): Promise<{ itemId: string; quantity: number }[]> {
    const wallet = WALLET_PLAYER.exec(player)?.[1];
    if (!wallet) return [];
    const bought = await this.#chain.bought(wallet, this.#ids);
    // Nothing may be awaited from here on, or two calls could both deliver.
    const market = `${this.#chain.chainId}:${this.#chain.contract.toLowerCase()}`;
    const delivered: { itemId: string; quantity: number }[] = [];
    this.#ids.forEach((itemId, i) => {
      const quantity = bought[i] - this.#ledger.delivered(player, itemId, market);
      if (quantity <= 0) return;
      this.#ledger.append({
        player, deltaSilver: 0, reason: "chain_purchase", itemId, deltaItems: quantity, memo: market,
        idempotencyKey: `chain:${market}:${itemId}:${bought[i]}`,
      });
      delivered.push({ itemId, quantity });
    });
    return delivered;
  }
}
