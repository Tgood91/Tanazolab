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
import { connectCashOutChain, connectMarketChain } from "./chain.ts";
import { Ledger } from "./ledger.ts";
import { PurchaseDelivery, walletPlayer } from "./purchases.ts";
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

test("CalgaryMarketplace: a real purchase is delivered once, after its confirmations", { skip: !rpcUrl }, async () => {
  const shared = { chain: baseSepolia, transport: http(rpcUrl) };
  const reader = createPublicClient({ ...shared, pollingInterval: 50 });
  const anvil = createTestClient({ ...shared, mode: "anvil" });
  const wallet = createWalletClient(shared);
  const [owner, buyer] = await wallet.getAddresses();
  const load = (name: string, file = name) =>
    JSON.parse(readFileSync(new URL(`../../contracts/out/${file}.sol/${name}.json`, import.meta.url), "utf8"));
  const deploy = async (json: any, args: unknown[] = []): Promise<Address> => {
    const hash = await wallet.deployContract({ account: owner, abi: json.abi, bytecode: json.bytecode.object, args });
    return (await reader.waitForTransactionReceipt({ hash })).contractAddress!;
  };
  const write = async (account: Address, address: Address, abi: any, functionName: string, args: unknown[]) =>
    reader.waitForTransactionReceipt({ hash: await wallet.writeContract({ account, address, abi, functionName, args }) });
  const [Usdc, Escrow, Market] = [load("MockUSDC"), load("SilverEscrow"), load("CalgaryMarketplace")];
  const usdc = await deploy(Usdc);
  const escrow = await deploy(Escrow, [usdc, buyer, await deploy(load("SilverPricer"))]);
  const market = await deploy(Market, [usdc, escrow]);
  await assert.rejects(connectMarketChain({ contract: market, rpcUrl: rpcUrl! }), /does not accept sales/);
  await write(owner, escrow, Escrow.abi, "setRevenueDepositor", [market]);
  const chain = await connectMarketChain({ contract: market, rpcUrl: rpcUrl! });

  const catalog = [{ id: "skyline-bnr34", price: 1000 }, { id: "black-draco", price: 10_017 }];
  await write(owner, market, Market.abi, "setListings", [[chain.itemHash("skyline-bnr34")], [{ priceSilver: 1000n, stock: 5, perPlayer: 2, active: true }]]);
  await write(owner, usdc, Usdc.abi, "mint", [buyer, 10_000_000n]);
  await write(buyer, usdc, Usdc.abi, "approve", [market, 10_000_000n]);
  await write(buyer, market, Market.abi, "buy", [chain.itemHash("skyline-bnr34"), 2n, 10_000_000n]);

  const ledger = new Ledger({ secret: "test-secret-".repeat(4) });
  const delivery = new PurchaseDelivery({ ledger, chain, catalog });
  const player = walletPlayer(buyer);
  assert.deepEqual(await delivery.deliver(player), [], "too new");
  await anvil.mine({ blocks: 5 });
  assert.deepEqual(await delivery.deliver(player), [{ itemId: "skyline-bnr34", quantity: 2 }]);
  assert.deepEqual(await delivery.deliver(player), []);
  assert.equal(await chain.verifyMessage(buyer, "hello", "0x" + "11".repeat(65)), false);
  assert.equal(await chain.verifyMessage(buyer, "hello", await wallet.signMessage({ account: buyer, message: "hello" })), true);
  const seen = await chain.snapshot(catalog.map((item) => item.id));
  assert.deepEqual([seen.revenue, seen.reserve, seen.owner], ["10000000", "0", owner]);
  assert.deepEqual(seen.listings, [{ price: 1000, stock: 3, perPlayer: 2, active: true }, { price: 0, stock: 0, perPlayer: 0, active: false }]);
});
