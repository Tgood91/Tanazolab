import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CashOutService, type CashOutChain, type CashOutResult } from "./cashout.ts";
import { Ledger } from "./ledger.ts";
import { createMarketplaceServer, mintSession } from "./server.ts";
import { MarketplaceService } from "./service.ts";

const secret = "test-secret-".repeat(4);
const WALLET = `0x${"a1".repeat(20)}`;
const START = Date.UTC(2026, 0, 1, 12);

/** A pretend chain whose finalized block can lag behind the clock. */
function setup(options: { file?: string; silver?: number; limits?: object } = {}) {
  const world = {
    time: START, finalizedLag: 0, used: new Set<string>(), down: false, signDown: false, signed: 0,
  };
  const now = () => world.time;
  const chain: CashOutChain = {
    chainId: 84532,
    contract: `0x${"c0".repeat(20)}`,
    sign: async (claim) => {
      if (world.signDown) throw new Error("signer down");
      world.signed++;
      return `sig:${claim.nonce}`;
    },
    finalizedBlock: async () => ({ number: 1n, timestamp: Math.floor(world.time / 1000) - world.finalizedLag }),
    nonceUsed: async (terms) => {
      if (world.down) throw new Error("rpc down");
      return world.used.has(terms.claimNonce);
    },
  };
  const ledger = new Ledger({ secret, now, file: options.file });
  const shop = new MarketplaceService({ catalog: [{ id: "gun", price: 100 }], ledger, now });
  const cash = new CashOutService({ ledger, chain, now, limits: options.limits });
  const silver = options.silver ?? 30_000;
  if (silver) {
    shop.credit("ana", silver, "job", "credit-0001");
    cash.linkWallet("ana", WALLET, "wallet-001");
  }
  return { world, ledger, shop, cash, chain };
}

const ask = (silver: number, idempotencyKey: string) => ({ silver, idempotencyKey });
function ok(result: CashOutResult) {
  assert.ok(result.ok, JSON.stringify(result));
  return result;
}
const reason = (result: CashOutResult) => (result.ok ? "ok" : result.reason);
const quiet = async <T>(run: () => Promise<T>) => {
  const { error } = console;
  console.error = () => {};
  try { return await run(); } finally { console.error = error; }
};

test("a cash-out debits Silver and returns a signed claim at the peg", async () => {
  const { cash, ledger } = setup();
  const result = ok(await cash.request("ana", ask(2400, "cash-0001")));
  assert.equal(result.balance, 27_600);
  assert.equal(result.status, "ready");
  assert.equal(result.claim.usdcMicro, "12000000");
  assert.equal(result.claim.player, WALLET);
  assert.equal(result.claim.expiry, String(START / 1000 + 3600));
  assert.equal(result.signature, `sig:${result.claim.nonce}`);
  assert.equal(ledger.openCashOuts().length, 1);
});

test("a repeated key returns the same claim; parallel requests cannot overspend", async () => {
  const { cash, ledger } = setup({ silver: 5000 });
  const [a, b, c] = await Promise.all([
    cash.request("ana", ask(3000, "cash-0001")),
    cash.request("ana", ask(3000, "cash-0001")),
    cash.request("ana", ask(3000, "cash-0002")),
  ]);
  assert.deepEqual(a, b);
  assert.equal(reason(c), "insufficient_funds");
  assert.equal(ledger.balance("ana"), 2000);
  assert.equal(reason(await cash.request("ana", ask(500, "cash-0001"))), "idempotency_conflict");
  assert.equal(reason(await cash.request("ana", ask(3000, "credit-0001"))), "idempotency_conflict");
});

test("bad requests are refused without touching the ledger", async () => {
  const { cash, ledger, shop } = setup();
  for (const [silver, expected] of [
    [0, "invalid_amount"], [-500, "invalid_amount"], [500.5, "invalid_amount"], ["500", "invalid_amount"],
    [NaN, "invalid_amount"], [199, "below_minimum"], [30_001, "insufficient_funds"], [20_001, "daily_cash_out_cap"],
  ] as [number, string][]) {
    assert.equal(reason(await cash.request("ana", ask(silver, "bad-00001"))), expected, String(silver));
  }
  assert.equal(reason(await cash.request("ana", ask(500, "close:3"))), "invalid_idempotency_key");
  shop.credit("ben", 1000, "job", "credit-0001");
  assert.equal(reason(await cash.request("ben", ask(500, "cash-0001"))), "no_wallet");
  assert.throws(() => cash.linkWallet("ben", "0x123", "wallet-001"), /invalid wallet/);
  assert.throws(() => cash.linkWallet("ben", `0x${"0".repeat(40)}`, "wallet-001"), /invalid wallet/);
  assert.equal(ledger.balance("ana"), 30_000);
});

test("player and global caps apply per UTC day, and a refund gives the allowance back", async () => {
  const { cash, shop, world } = setup({ limits: { globalDailyCap: 25_000 } });
  shop.credit("ben", 30_000, "job", "credit-0001");
  cash.linkWallet("ben", WALLET, "wallet-001");
  ok(await cash.request("ana", ask(20_000, "cash-0001")));
  assert.equal(reason(await cash.request("ana", ask(200, "cash-0002"))), "daily_cash_out_cap");
  assert.equal(reason(await cash.request("ben", ask(5001, "cash-0001"))), "global_cash_out_cap");
  world.time += 3_601_000;
  assert.deepEqual(await cash.settle(), { paid: 0, refunded: 1, failed: 0 });
  ok(await cash.request("ana", ask(20_000, "cash-0003")));
  world.time += 86_400_000;
  ok(await cash.request("ben", ask(20_000, "cash-0002")));
});

test("refund waits for a finalized block past expiry, then happens once", async () => {
  const { cash, ledger, world } = setup();
  ok(await cash.request("ana", ask(1000, "cash-0001")));
  world.time += 3_600_000; // exactly at expiry: still payable
  assert.deepEqual(await cash.settle(), { paid: 0, refunded: 0, failed: 0 });
  world.time += 60_000;
  world.finalizedLag = 900; // expired by the clock, but not in a finalized block
  assert.deepEqual(await cash.settle(), { paid: 0, refunded: 0, failed: 0 });
  const waiting = ok(await cash.request("ana", ask(1000, "cash-0001")));
  assert.equal(waiting.status, "expired");
  assert.equal(waiting.signature, undefined);
  assert.equal(ledger.balance("ana"), 29_000);
  world.finalizedLag = 0;
  await Promise.all([cash.settle(), cash.settle()]);
  await cash.settle();
  assert.equal(ledger.balance("ana"), 30_000);
  assert.equal(ok(await cash.request("ana", ask(1000, "cash-0001"))).status, "refunded");
});

test("a paid claim is never refunded, even when noticed after expiry", async () => {
  const { cash, ledger, world } = setup();
  const { claim } = ok(await cash.request("ana", ask(1000, "cash-0001")));
  world.used.add(claim.nonce);
  world.time += 7_200_000;
  assert.deepEqual(await cash.settle(), { paid: 1, refunded: 0, failed: 0 });
  await cash.settle();
  assert.equal(ledger.balance("ana"), 29_000);
  assert.equal(ok(await cash.request("ana", ask(1000, "cash-0001"))).status, "paid");
});

test("nothing is refunded while the chain cannot be read", async () => {
  const { cash, ledger, world } = setup();
  ok(await cash.request("ana", ask(1000, "cash-0001")));
  world.time += 7_200_000;
  world.down = true;
  assert.deepEqual(await quiet(() => cash.settle()), { paid: 0, refunded: 0, failed: 1 });
  assert.equal(ledger.balance("ana"), 29_000);
  world.down = false;
  assert.deepEqual(await cash.settle(), { paid: 0, refunded: 1, failed: 0 });
});

test("a signer failure after the debit is recovered by retrying", async () => {
  const { cash, ledger, world } = setup();
  world.signDown = true;
  await assert.rejects(cash.request("ana", ask(1000, "cash-0001")), /signer down/);
  assert.equal(ledger.balance("ana"), 29_000);
  world.signDown = false;
  assert.equal(ok(await cash.request("ana", ask(1000, "cash-0001"))).status, "ready");
  assert.equal(ledger.balance("ana"), 29_000);
});

test("frozen players get no signatures, and relinking does not move an open claim", async () => {
  const { cash, shop } = setup();
  const first = ok(await cash.request("ana", ask(1000, "cash-0001")));
  cash.linkWallet("ana", `0x${"b2".repeat(20)}`, "wallet-002");
  assert.deepEqual(await cash.request("ana", ask(1000, "cash-0001")), first);
  shop.setFrozen("ana", true, "anomaly", "freeze-001");
  assert.equal(reason(await cash.request("ana", ask(1000, "cash-0001"))), "account_frozen");
  assert.equal((await cash.open("ana"))[0].signature, undefined);
});

test("open cash-outs survive a restart, and their terms cannot be edited", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cashout-"));
  try {
    const file = join(dir, "ledger.jsonl");
    const before = setup({ file });
    const first = ok(await before.cash.request("ana", ask(1000, "cash-0001")));
    before.ledger.close();
    const saved = readFileSync(file, "utf8");

    const after = setup({ file, silver: 0 });
    assert.deepEqual(ok(await after.cash.request("ana", ask(1000, "cash-0001"))), first);
    after.world.time += 7_200_000;
    await after.cash.settle();
    assert.equal(after.ledger.balance("ana"), 30_000);
    after.ledger.close();
    const reloaded = new Ledger({ secret, file });
    assert.equal(reloaded.balance("ana"), 30_000);
    assert.equal(reloaded.openCashOuts().length, 0);
    reloaded.close();

    writeFileSync(file, saved.replace(`"wallet":"${WALLET}"`, `"wallet":"0x${"ee".repeat(20)}"`));
    assert.throws(() => new Ledger({ secret, file }), /rejected: bad HMAC/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("HTTP: cash-out needs a session, ignores a client-sent wallet, and is off by default", async () => {
  const { shop, cash } = setup();
  const headers = { authorization: `Bearer ${mintSession(secret, "ana")}` };
  const body = JSON.stringify({ ...ask(1000, "cash-0001"), wallet: `0x${"ee".repeat(20)}`, player: "ben" });
  const run = async (server: ReturnType<typeof createMarketplaceServer>, use: (url: string) => Promise<void>) => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try { await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/cashout`); } finally { server.close(); }
  };
  await run(createMarketplaceServer(shop, secret, cash), async (url) => {
    assert.equal((await fetch(url, { method: "POST", body })).status, 401);
    const result = await (await fetch(url, { method: "POST", body, headers })).json();
    assert.equal(result.claim.player, WALLET);
    const { cashOuts } = await (await fetch(url, { headers })).json();
    assert.equal(cashOuts[0].signature, result.signature);
    assert.equal((await fetch(url, { method: "DELETE", headers })).status, 404);
  });
  await run(createMarketplaceServer(shop, secret), async (url) => {
    assert.equal((await fetch(url, { method: "POST", body, headers })).status, 404);
  });
});
