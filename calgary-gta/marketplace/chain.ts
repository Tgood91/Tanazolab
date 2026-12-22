// chain.ts — the signer key and RPC calls behind cashout.ts.
import { createPublicClient, getAddress, http, isAddressEqual, parseAbi, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import type { CashOutChain } from "./cashout.ts";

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
