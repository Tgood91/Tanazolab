// wallet-login.ts — proves a player owns a wallet by having them sign a one-time message (EIP-4361).
import { randomBytes } from "node:crypto";
import { getAddress, isAddress } from "viem";
import { createSiweMessage } from "viem/siwe";
import type { MarketChain } from "./purchases.ts";

const TTL_MS = 5 * 60_000;
const MAX_OPEN = 10_000;

export class WalletLogin {
  #chain: Pick<MarketChain, "chainId" | "verifyMessage">;
  #now: () => number;
  #open = new Map<string, { wallet: string; message: string; host: string; expires: number }>();

  constructor(chain: Pick<MarketChain, "chainId" | "verifyMessage">, now: () => number = Date.now) {
    this.#chain = chain;
    this.#now = now;
  }

  /** `origin` is the site the wallet will show, e.g. https://example.com. */
  challenge(wallet: unknown, origin: string): { nonce: string; message: string } | undefined {
    if (typeof wallet !== "string" || !isAddress(wallet, { strict: false })) return undefined;
    const now = this.#now();
    for (const [nonce, entry] of this.#open) {
      if (entry.expires > now && this.#open.size < MAX_OPEN) break; // oldest first
      this.#open.delete(nonce);
    }
    const nonce = randomBytes(16).toString("hex");
    const { host } = new URL(origin);
    const message = createSiweMessage({
      address: getAddress(wallet), chainId: this.#chain.chainId, domain: host, uri: origin, version: "1", nonce,
      statement: "Sign in to the Calgary testnet market. This costs nothing and sends no transaction.",
      issuedAt: new Date(now), expirationTime: new Date(now + TTL_MS),
    });
    this.#open.set(nonce, { wallet: wallet.toLowerCase(), message, host, expires: now + TTL_MS });
    return { nonce, message };
  }

  /** The wallet address if the signature is good. Each challenge works once. */
  async complete(nonce: unknown, signature: unknown, origin: string): Promise<string | undefined> {
    const entry = this.#open.get(String(nonce));
    this.#open.delete(String(nonce));
    if (!entry || entry.expires <= this.#now() || entry.host !== new URL(origin).host) return undefined;
    if (typeof signature !== "string" || !/^0x([0-9a-fA-F]{2})+$/.test(signature)) return undefined;
    return await this.#chain.verifyMessage(entry.wallet, entry.message, signature) ? entry.wallet : undefined;
  }
}
