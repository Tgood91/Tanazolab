import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { Ledger, type LedgerStore } from "./ledger.ts";
import { createMarketplaceServer, mintSession } from "./server.ts";
import { MarketplaceService } from "./service.ts";
import { weaponListings } from "./weapons.ts";

const secret = "test-secret-".repeat(4);

/** A database stand-in: rows keyed by nonce, refusing a nonce it already has, like the real table. */
function memoryStore(options: { failAt?: number; delayMs?: number } = {}) {
  const rows = new Map<number, string>();
  const store: LedgerStore = {
    async append(nonce, line) {
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      if (nonce === options.failAt) throw new Error("database down");
      if (rows.has(nonce)) throw new Error("duplicate key");
      if (nonce !== rows.size + 1) throw new Error(`out of order: ${nonce}`);
      rows.set(nonce, line);
    },
  };
  return { store, rows, lines: () => [...rows.values()] };
}

test("entries written to a store load back after a restart", async () => {
  const db = memoryStore({ delayMs: 2 });
  const first = new Ledger({ secret, store: db.store, lines: db.lines() });
  first.append({ player: "ana", deltaSilver: 500, reason: "credit", idempotencyKey: "credit-0001" });
  first.append({ player: "ana", deltaSilver: -100, reason: "purchase", idempotencyKey: "buy-000001", itemId: "car", deltaItems: 1 });
  await first.durable();
  assert.equal(db.rows.size, 2);

  const again = new Ledger({ secret, store: db.store, lines: db.lines() });
  assert.equal(again.balance("ana"), 400);
  assert.equal(again.owned("ana", "car"), 1);
  const next = again.append({ player: "ana", deltaSilver: 50, reason: "credit", idempotencyKey: "credit-0002" });
  assert.equal(next.entry.nonce, 3);
  await again.durable();
  assert.equal(db.rows.size, 3);
});

test("an edited row in the store stops the ledger loading", async () => {
  const db = memoryStore();
  const ledger = new Ledger({ secret, store: db.store, lines: [] });
  ledger.append({ player: "ana", deltaSilver: 500, reason: "credit", idempotencyKey: "credit-0001" });
  await ledger.durable();
  const edited = db.lines().map((line) => line.replace('"deltaSilver":500', '"deltaSilver":90000'));
  assert.throws(() => new Ledger({ secret, store: db.store, lines: edited }), /rejected: bad HMAC/);
});

test("a different secret names the likely cause", async () => {
  const db = memoryStore();
  const ledger = new Ledger({ secret, store: db.store, lines: [] });
  ledger.append({ player: "ana", deltaSilver: 500, reason: "credit", idempotencyKey: "credit-0001" });
  await ledger.durable();
  assert.throws(() => new Ledger({ secret: "other-secret-".repeat(4), store: db.store, lines: db.lines() }), /MARKETPLACE_SECRET changed/);
});

test("a failed store write closes the ledger", async () => {
  const db = memoryStore({ failAt: 2 });
  const ledger = new Ledger({ secret, store: db.store, lines: [] });
  ledger.append({ player: "ana", deltaSilver: 500, reason: "credit", idempotencyKey: "credit-0001" });
  ledger.append({ player: "ana", deltaSilver: 50, reason: "credit", idempotencyKey: "credit-0002" });
  await assert.rejects(ledger.durable(), /database down/);
  assert.throws(() => ledger.append({ player: "ana", deltaSilver: 1, reason: "credit", idempotencyKey: "credit-0003" }), /ledger is closed/);
  assert.equal(db.rows.size, 1);
});

test("a file and a store cannot both be used", () => {
  assert.throws(() => new Ledger({ secret, file: "/tmp/x.jsonl", store: memoryStore().store }), /not both/);
});

test("the server replies only after the trade is saved, and says so when saving fails", async (t) => {
  for (const failAt of [undefined, 2]) {
    const db = memoryStore({ failAt, delayMs: 20 });
    const ledger = new Ledger({ secret, store: db.store, lines: [] });
    const service = new MarketplaceService({ catalog: weaponListings, ledger });
    service.credit("ana", 20000, "test", "credit-0001");
    const server = createMarketplaceServer(service, secret, undefined, undefined, () => ledger.durable());
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    t.after(() => server.close());
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}/api/buy`, {
      method: "POST",
      headers: { authorization: `Bearer ${mintSession(secret, "ana")}`, "content-type": "application/json" },
      body: JSON.stringify({ itemId: weaponListings[0].id || weaponListings[0].model, quantity: 1, idempotencyKey: "buy-000001" }),
    });
    const body = await response.json();
    if (failAt === undefined) {
      assert.equal(response.status, 200);
      assert.equal(body.ok, true);
      assert.equal(db.rows.size, 2, "the trade was saved before the reply");
    } else {
      assert.equal(response.status, 503);
      assert.deepEqual(body, { ok: false, reason: "ledger_unavailable" });
    }
    server.close();
  }
});
