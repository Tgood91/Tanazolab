// Runs the real signer, RPC code and both cash-out contracts against a throwaway local chain.
// Skipped unless ANVIL_RPC_URL is set. To run it:
//   (cd ../../contracts && npm ci && forge build)
//   anvil --chain-id 84532 --slots-in-an-epoch 1 &
//   ANVIL_RPC_URL=http://127.0.0.1:8545 node --test chain.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createPublicClient, createTestClient, createWalletClient, http, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { CashOutService, type SilverClaim } from "./cashout.ts";
import { connectCashOutChain } from "./chain.ts";
import { Ledger } from "./ledger.ts";
import { MarketplaceService } from "./service.ts";

const rpcUrl = process.env.ANVIL_RPC_URL;

for (const kind of ["SilverCashOut", "SilverEscrow"]) test(`${kind}: one claim pays, one expires and is refunded`, { skip: !rpcUrl }, async () => {
  const shared = { chain: baseSepolia, transport: http(rpcUrl) };
  const reader = createPublicClient({ ...shared, pollingInterval: 50 });
  const anvil = createTestClient({ ...shared, mode: "anvil" });
  const wallet = createWalletClient(shared);
  const [owner, relayer] = await wallet.getAddresses();
  const load = (path: string) =>
    JSON.parse(readFileSync(new URL(`../../contracts/out/${path}.json`, import.meta.url), "utf8"));
  const usdcJson = load("MockUSDC.sol/MockUSDC");
  const cashJson = load(`${kind}.sol/${kind}`);
  const deploy = async (json: any, args: unknown[]): Promise<Address> => {
    const hash = await wallet.deployContract({ account: owner, abi: json.abi, bytecode: json.bytecode.object, args });
    return (await reader.waitForTransactionReceipt({ hash })).contractAddress!;
  };
  const privateKey = generatePrivateKey();
  const usdc = await deploy(usdcJson, []);
  const signer = privateKeyToAccount(privateKey).address;
  const contract = await deploy(cashJson, kind === "SilverEscrow"
    ? [usdc, signer, await deploy(load("SilverPricer.sol/SilverPricer"), [])]
    : [usdc, owner, signer, 100_000n]);
  await reader.waitForTransactionReceipt({
    hash: await wallet.writeContract({ account: owner, address: usdc, abi: usdcJson.abi, functionName: "mint", args: [contract, 100_000_000n] }),
  });

  await assert.rejects(connectCashOutChain({ contract, rpcUrl: rpcUrl!, privateKey: generatePrivateKey() }), /does not trust/);
  const chain = await connectCashOutChain({ contract, rpcUrl: rpcUrl!, privateKey });

  let time = Number((await reader.getBlock()).timestamp) * 1000;
  const now = () => time;
  const ledger = new Ledger({ secret: "test-secret-".repeat(4), now });
  new MarketplaceService({ catalog: [], ledger, now }).credit("ana", 10_000, "job", "credit-0001");
  const cash = new CashOutService({ ledger, chain, now });
  const player = privateKeyToAccount(generatePrivateKey()).address;
  cash.linkWallet("ana", player, "wallet-001");

  const args = (claim: SilverClaim, signature?: string) => [{
    player: claim.player, silverAmount: BigInt(claim.silverAmount), usdcMicro: BigInt(claim.usdcMicro),
    nonce: BigInt(claim.nonce), expiry: BigInt(claim.expiry),
  }, signature as Hex];
  const redeem = (claim: SilverClaim, signature?: string) =>
    reader.simulateContract({ account: relayer, address: contract, abi: cashJson.abi, functionName: "claim", args: args(claim, signature) });

  const paid = await cash.request("ana", { silver: 2400, idempotencyKey: "cash-0001" });
  const unpaid = await cash.request("ana", { silver: 1000, idempotencyKey: "cash-0002" });
  assert.ok(paid.ok && unpaid.ok);
  const { request } = await redeem(paid.claim, paid.signature);
  await reader.waitForTransactionReceipt({ hash: await wallet.writeContract(request) });
  assert.equal(await reader.readContract({ address: usdc, abi: usdcJson.abi, functionName: "balanceOf", args: [player] }), 12_000_000n);

  await anvil.mine({ blocks: 5 });
  assert.deepEqual(await cash.settle(), { paid: 1, refunded: 0, failed: 0 });

  time += 3_700_000;
  await anvil.increaseTime({ seconds: 3700 });
  await anvil.mine({ blocks: 1 });
  assert.deepEqual(await cash.settle(), { paid: 0, refunded: 0, failed: 0 }, "expired but not finalized yet");
  await anvil.mine({ blocks: 5 });
  assert.deepEqual(await cash.settle(), { paid: 0, refunded: 1, failed: 0 });
  assert.equal(ledger.balance("ana"), 10_000 - 2400);
  await assert.rejects(redeem(unpaid.claim, unpaid.signature), /ClaimExpired/);
});
