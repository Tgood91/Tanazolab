// chain.ts — the signer key and RPC calls behind cashout.ts and purchases.ts.
import {
  createPublicClient, getAddress, http, isAddressEqual, keccak256, parseAbi, toBytes, verifyMessage,
  type Address, type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import type { CashOutChain } from "./cashout.ts";
import type { MarketChain } from "./purchases.ts";

const abi = parseAbi([
  "function signer() view returns (address)",
  "function nonceUsed(address player, uint256 nonce) view returns (bool)",
  "function eip712Domain() view returns (bytes1 fields, string name, string version, uint256 chainId, address verifyingContract, bytes32 salt, uint256[] extensions)",
]);

const types = {
  SilverClaim: [
    { name: "player", type: "address" },
    { name: "silverAmount", type: "uint256" },
    { name: "usdcMicro", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "expiry", type: "uint256" },
  ],
} as const;

/** Refuses to start unless the RPC is Base Sepolia and the contract trusts this signer key. */
export async function connectCashOutChain(options: {
  contract: string;
  rpcUrl: string;
  privateKey: string;
}): Promise<CashOutChain> {
  const contract = getAddress(options.contract);
  if (!/^0x[0-9a-fA-F]{64}$/.test(options.privateKey)) throw new Error("signer key file must hold one 0x private key");
  const account = privateKeyToAccount(options.privateKey as Hex);
  const client = createPublicClient({ chain: baseSepolia, transport: http(options.rpcUrl) });

  const chainId = await client.getChainId();
  if (chainId !== baseSepolia.id) throw new Error(`cash-outs run on Base Sepolia only, but the RPC is chain ${chainId}`);
  const signer = await client.readContract({ address: contract, abi, functionName: "signer" });
  if (!isAddressEqual(signer, account.address)) throw new Error("the contract does not trust this signer key");

  // SilverEscrow and SilverCashOut take the same claim but sign under different names.
  const name = (await client.readContract({ address: contract, abi, functionName: "eip712Domain" }))[1];
  if (name !== "SilverEscrow" && name !== "SilverCashOut") throw new Error(`"${name}" is not a cash-out contract`);

  return {
    chainId,
    contract,
    sign: (claim, terms) => account.signTypedData({
      domain: { name, version: "1", chainId: terms.chainId, verifyingContract: terms.contract as Address },
      types,
      primaryType: "SilverClaim",
      message: {
        player: claim.player as Address,
        silverAmount: BigInt(claim.silverAmount),
        usdcMicro: BigInt(claim.usdcMicro),
        nonce: BigInt(claim.nonce),
        expiry: BigInt(claim.expiry),
      },
    }),
    finalizedBlock: async () => {
      const block = await client.getBlock({ blockTag: "finalized" });
      return { number: block.number, timestamp: Number(block.timestamp) };
    },
    nonceUsed: (terms, blockNumber) => client.readContract({
      address: terms.contract as Address, abi, functionName: "nonceUsed",
      args: [terms.wallet as Address, BigInt(terms.claimNonce)], blockNumber,
    }),
  };
}

const marketAbi = parseAbi([
  "function usdc() view returns (address)",
  "function escrow() view returns (address)",
  "function owner() view returns (address)",
  "function paused() view returns (bool)",
  "function listings(bytes32) view returns (uint64 priceSilver, uint32 stock, uint32 perPlayer, bool active)",
  "function bought(address, bytes32) view returns (uint256)",
]);
const escrowAbi = parseAbi([
  "function signer() view returns (address)",
  "function revenueDepositor() view returns (address)",
  "function paused() view returns (bool)",
  "function reserveMicro() view returns (uint256)",
  "function revenueMicro() view returns (uint256)",
]);

/** Refuses to start unless the RPC is Base Sepolia and the marketplace pays into its escrow. Needs no key. */
export async function connectMarketChain(options: {
  contract: string;
  rpcUrl: string;
  /** Blocks to wait before delivering (Base makes one every 2 seconds). */
  confirmations?: number;
}): Promise<MarketChain> {
  const contract = getAddress(options.contract);
  const behind = BigInt(options.confirmations ?? 5);
  const client = createPublicClient({ chain: baseSepolia, transport: http(options.rpcUrl) });
  const chainId = await client.getChainId();
  if (chainId !== baseSepolia.id) throw new Error(`the market runs on Base Sepolia only, but the RPC is chain ${chainId}`);
  const market = { address: contract, abi: marketAbi } as const;
  const [usdc, escrow] = await client.multicall({
    contracts: [{ ...market, functionName: "usdc" }, { ...market, functionName: "escrow" }], allowFailure: false, deployless: true,
  });
  const vault = { address: escrow, abi: escrowAbi } as const;
  const depositor = await client.readContract({ ...vault, functionName: "revenueDepositor" });
  if (!isAddressEqual(depositor, contract)) throw new Error("the escrow does not accept sales from this marketplace");
  const itemHash = (itemId: string) => keccak256(toBytes(itemId));

  return {
    chainId, contract, escrow, usdc, itemHash,
    bought: async (wallet, itemIds) => {
      const latest = await client.getBlockNumber({ cacheTime: 0 });
      const totals = await client.multicall({
        contracts: itemIds.map((id) => ({ ...market, functionName: "bought" as const, args: [wallet as Address, itemHash(id)] as const })),
        allowFailure: false, deployless: true, blockNumber: latest > behind ? latest - behind : 0n,
      });
      return totals.map(Number);
    },
    snapshot: async (itemIds) => {
      const [owner, marketPaused, signer, escrowPaused, reserve, revenue] = await client.multicall({
        contracts: [
          { ...market, functionName: "owner" }, { ...market, functionName: "paused" },
          { ...vault, functionName: "signer" }, { ...vault, functionName: "paused" },
          { ...vault, functionName: "reserveMicro" }, { ...vault, functionName: "revenueMicro" },
        ],
        allowFailure: false, deployless: true,
      });
      const listings = await client.multicall({
        contracts: itemIds.map((id) => ({ ...market, functionName: "listings" as const, args: [itemHash(id)] as const })),
        allowFailure: false, deployless: true,
      });
      return {
        owner, signer, marketPaused, escrowPaused, reserve: String(reserve), revenue: String(revenue),
        listings: listings.map(([price, stock, perPlayer, active]) => ({ price: Number(price), stock, perPlayer, active })),
      };
    },
    verifyMessage: async (wallet, message, signature) => {
      const signed = { address: wallet as Address, message, signature: signature as Hex };
      // An ordinary wallet needs no network. A smart-contract wallet has to be asked on-chain.
      return await verifyMessage(signed).catch(() => false) || client.verifyMessage(signed);
    },
  };
}
