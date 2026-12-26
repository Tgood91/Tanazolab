import assert from "node:assert/strict";
import { test } from "node:test";
import { logLine, recentActivity } from "./activity.ts";
import { Ledger, type Recorded } from "./ledger.ts";
import { createMarketplaceServer, mintSession } from "./server.ts";
import { MarketplaceService } from "./service.ts";

const secret = "test-secret-".repeat(4);
const catalog = [{ id: "gun", name: "Gun", price: 50, available: true }];
const wallet = `0x${"ab".repeat(20)}`;
const player = `w_${wallet}`;

test("activity lists mints, trades and cash-outs newest first, without private fields", () => {
  const ledger = new Ledger({ secret, now: () => 1000 });
  const service = new MarketplaceService({ catalog, ledger });
  ledger.append({ player, deltaSilver: 0, reason: "wallet", idempotencyKey: "wallet:login", memo: wallet });
  service.credit(player, 1000, "owner mint", "mint-0001");
  service.buy(player, { itemId: "gun", quantity: 2, idempotencyKey: "trade-0001" });
  service.sell(player, { itemId: "gun", quantity: 1, idempotencyKey: "trade-0002" });
  const cashOut = { wallet, claimNonce: "7", expiry: 5000, chainId: 84532, contract: wallet };
  const { entry } = ledger.append({ player, deltaSilver: -200, reason: "cashout", idempotencyKey: "cash-0001", cashOut });
  ledger.append({ player, deltaSilver: 0, reason: "cashout_paid", idempotencyKey: "paid:1", closes: entry.nonce });
  service.credit("someone-else", 5, "job", "job-00001");
  assert.deepEqual(recentActivity(ledger, player), [
    { at: 1000, kind: "cashout_paid", silver: 0, balance: 750, paidSilver: 200 },
    { at: 1000, kind: "cashout", silver: -200, balance: 750 },
    { at: 1000, kind: "sale", silver: 50, balance: 950, itemId: "gun", quantity: 1 },
    { at: 1000, kind: "purchase", silver: -100, balance: 900, itemId: "gun", quantity: 2 },
    { at: 1000, kind: "mint", silver: 1000, balance: 1000 },
  ]);
  assert.equal(recentActivity(ledger, player, 2).length, 2);
  assert.deepEqual(recentActivity(ledger, "nobody"), []);
});

test("one log line per entry, only once it is saved, and never for a failed or reloaded one", async () => {
  const lines: string[] = [], log: (string | undefined)[] = [];
  let release = () => {}, fail = false;
  const store = { append: async (_: number, line: string) => {
    await new Promise<void>((done) => { release = done; });
    if (fail) throw new Error("database down");
    lines.push(line);
  } };
  const onSaved = (recorded: Recorded) => { log.push(logLine(recorded)); throw new Error("a listener's bug"); };
  const ledger = new Ledger({ secret, store, onSaved });
  const settle = () => new Promise((done) => setImmediate(done));
  const service = new MarketplaceService({ catalog, ledger });
  service.credit(player, 100, "owner mint", "mint-0001");
  await settle();
  assert.deepEqual(log, [], "not saved yet");
  release();
  await ledger.durable();
  await settle();
  assert.deepEqual(log, ["ledger #1: credit by 0xabab…abab, +100 Silver, balance 100"]);
  fail = true;
  service.buy(player, { itemId: "gun", quantity: 1, idempotencyKey: "trade-0001" });
  await settle();
  release();
  await assert.rejects(ledger.durable(), /database down/);
  await settle();
  assert.equal(log.length, 1);
  new Ledger({ secret, store, lines, onSaved });
  await settle();
  assert.equal(log.length, 1, "loading is not new activity");
});

test("HTTP: activity needs a session and shows only that player's entries", async (t) => {
  const ledger = new Ledger({ secret });
  const service = new MarketplaceService({ catalog, ledger });
  service.credit("ana", 100, "job", "job-00001");
  service.credit("ben", 7, "job", "job-00001");
  const server = createMarketplaceServer(service, secret);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/activity?player=ana`;
  assert.equal((await fetch(url)).status, 401);
  const body = await (await fetch(url, { headers: { authorization: `Bearer ${mintSession(secret, "ben")}` } })).json() as { activity: { silver: number }[] };
  assert.deepEqual(body.activity.map((entry) => entry.silver), [7]);
});
