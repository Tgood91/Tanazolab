import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Ledger } from "./ledger.ts";
import { createMarketplaceServer, mintSession, readSession } from "./server.ts";
import { MarketplaceService } from "./service.ts";
import { aftermarketCars } from "../vehicles/aftermarket-cars.ts";
import { behemothRalliart } from "../vehicles/behemoth-ralliart.ts";
import { driftBuilds } from "../vehicles/drift-builds.ts";
import { stiNismoBuilds } from "../vehicles/sti-nismo.ts";
import { weaponListings } from "./weapons.ts";

const secret = "test-secret-".repeat(4);
const intent = (itemId: string, idempotencyKey: string, quantity = 1) => ({ itemId, quantity, idempotencyKey });

function setup(options: Partial<ConstructorParameters<typeof MarketplaceService>[0]> = {}, silver = 20000) {
  const ledger = options.ledger ?? new Ledger({ secret });
  const service = new MarketplaceService({ catalog: weaponListings, ledger, ...options });
  if (silver) service.credit("ana", silver, "test", "credit-0001");
  return service;
}

const reasonOf = (result: { reason: string }) => result.reason;

test("buying and selling move Silver and items together", () => {
  const service = setup();
  const bought = service.buy("ana", intent("carbine-223", "buy-00001", 2));
  assert.deepEqual(bought, {
    ok: true, reason: "purchased", itemId: "carbine-223", quantity: 2, ownedAfter: 2, total: 6666, balanceAfter: 13334, nonce: 2,
  });
  assert.equal(reasonOf(service.sell("ana", intent("carbine-223", "sell-0001"))), "sold");
  assert.deepEqual(service.account("ana"), { balance: 16667, inventory: { "carbine-223": 1 }, frozen: false });
});

test("a repeated key returns the first receipt and charges once", () => {
  const service = setup();
  const first = service.buy("ana", intent("carbine-223", "same-key-1"));
  service.buy("ana", intent("mini-14-ammo", "other-key-1"));
  assert.deepEqual(service.buy("ana", intent("carbine-223", "same-key-1")), first);
  assert.equal(service.account("ana").inventory["carbine-223"], 1);
  assert.equal(reasonOf(service.buy("ana", intent("carbine-223", "same-key-1", 2))), "idempotency_conflict");
  assert.equal(reasonOf(service.sell("ana", intent("carbine-223", "same-key-1"))), "idempotency_conflict");
});

test("bad trades are refused and leave the account alone", () => {
  const draft = { id: "draft-gun", available: false, status: "draft" };
  const service = setup({ catalog: [...weaponListings, draft], limits: { tradesPerWindow: 100 } }, 4000);
  const cases: [string, number, string][] = [
    ["rpeeg-rocket-launcher", 1, "insufficient_funds"],
    ["draft-gun", 1, "not_available"],
    ["nope", 1, "unknown_item"],
    ["carbine-223", 11, "order_too_large"],
    ["carbine-223", 0, "invalid_quantity"],
    ["carbine-223", -1, "invalid_quantity"],
    ["carbine-223", 0.5, "invalid_quantity"],
    ["carbine-223", "1" as never, "invalid_quantity"],
  ];
  cases.forEach(([id, quantity, reason], i) => {
    assert.equal(reasonOf(service.buy("ana", intent(id, `bad-trade-${i}`, quantity))), reason);
  });
  assert.equal(reasonOf(service.sell("ana", intent("carbine-223", "sell-none"))), "insufficient_items");
  assert.equal(reasonOf(service.buy("ana", intent("carbine-223", "x"))), "invalid_idempotency_key");
  assert.deepEqual(service.account("ana"), { balance: 4000, inventory: {}, frozen: false });
});

test("stock runs out and a sale puts it back", () => {
  const service = setup({ stock: { "carbine-223": 1 } });
  assert.equal(reasonOf(service.buy("ana", intent("carbine-223", "stock-001"))), "purchased");
  assert.equal(reasonOf(service.buy("ana", intent("carbine-223", "stock-002"))), "out_of_stock");
  service.sell("ana", intent("carbine-223", "stock-003"));
  assert.equal(service.stockLeft("carbine-223"), 1);
});

test("raising a price does not let earlier buyers sell back at a profit", () => {
  const dir = mkdtempSync(join(tmpdir(), "reprice-"));
  const file = join(dir, "ledger.jsonl");
  const at = (price: number) => {
    const ledger = new Ledger({ secret, file });
    return { ledger, service: new MarketplaceService({ ledger, catalog: [{ id: "car", price, available: true, stock: 15 }] }) };
  };
  try {
    let { ledger, service } = at(1000);
    service.credit("ana", 20000, "test", "credit-0001");
    service.buy("ana", intent("car", "launch-001", 2));
    ledger.close();

    ({ ledger, service } = at(5000)); // repriced and restarted
    service.buy("ana", intent("car", "later-0001"));
    const totals = ["resell-01", "resell-02", "resell-03"].map((key) => {
      const sold = service.sell("ana", intent("car", key));
      return sold.ok && sold.total;
    });
    assert.deepEqual(totals, [2333, 2333, 2334]); // 7000 paid, 7000 back
    assert.equal(service.account("ana").balance, 20000);
    service.buy("ana", intent("car", "later-0002"));
    ledger.close();

    ({ ledger, service } = at(1000)); // a price cut pays the lower price
    const cut = service.sell("ana", intent("car", "resell-04"));
    assert.equal(cut.ok && cut.total, 1000);
    ledger.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("each car goes on sale once: 15 copies, $5 or $10, one per player", () => {
  const service = setup({ catalog: [...behemothRalliart, ...stiNismoBuilds, ...aftermarketCars, ...driftBuilds] }, 40000);
  const page = service.catalog({ pageSize: 100 });
  assert.ok(page.ok);
  assert.equal(page.total, 42);
  for (const item of page.items) {
    assert.equal(item.stock, 15);
    assert.ok(item.price === 1000 || item.price === 2000, item.model);
  }
  const car = "impreza-sti-gc8";
  assert.equal(reasonOf(service.buy("ana", intent(car, "copies-01", 2))), "player_limit");
  assert.equal(reasonOf(service.buy("ana", intent(car, "copies-02"))), "purchased");
  assert.equal(reasonOf(service.buy("ana", intent(car, "copies-02"))), "purchased"); // a retry is the same purchase
  assert.equal(reasonOf(service.buy("ana", intent(car, "copies-03"))), "player_limit");
  assert.equal(reasonOf(service.buy("ana", intent("impreza-22b-gc8", "copies-04"))), "purchased");
  for (let i = 1; i <= 15; i++) {
    service.credit(`p${i}`, 1000, "test", "credit-0001");
    assert.equal(reasonOf(service.buy(`p${i}`, intent(car, "copies-01"))), i < 15 ? "purchased" : "out_of_stock");
  }
  assert.equal(service.stockLeft(car), 0);
  service.sell("ana", intent(car, "copies-05"));
  assert.equal(reasonOf(service.buy("ana", intent(car, "copies-06"))), "purchased");
});

test("rate limit applies per player and clears after the window", () => {
  let time = 1_000_000;
  const now = () => time;
  const service = setup({ now, ledger: new Ledger({ secret, now }), limits: { tradesPerWindow: 2 } });
  const buy = (key: string) => reasonOf(service.buy("ana", intent("mini-14-ammo", key)));
  assert.deepEqual([buy("rate-0001"), buy("rate-0002"), buy("rate-0003")], ["purchased", "purchased", "rate_limited"]);
  assert.equal(reasonOf(service.buy("ben", intent("mini-14-ammo", "rate-0001"))), "insufficient_funds");
  time += 10_001;
  assert.equal(buy("rate-0003"), "purchased");
});

test("daily earn cap resets the next UTC day", () => {
  let time = Date.UTC(2026, 0, 1);
  const now = () => time;
  const service = setup({ now, ledger: new Ledger({ secret, now }) }, 50000);
  assert.equal(reasonOf(service.credit("ana", 1, "job", "earn-0002")), "daily_earn_cap");
  time += 86_400_000;
  assert.equal(reasonOf(service.credit("ana", 1, "job", "earn-0002")), "credited");
});

test("ledger file: rebuilds, keeps freezes, drops a torn write, rejects tampering", () => {
  const dir = mkdtempSync(join(tmpdir(), "marketplace-"));
  try {
    const file = join(dir, "ledger.jsonl");
    let ledger = new Ledger({ secret, file });
    let service = setup({ ledger });
    const bought = service.buy("ana", intent("carbine-223", "disk-0001"));
    service.setFrozen("ana", true, "anomaly", "freeze-001");
    const before = service.account("ana");
    ledger.close();
    const saved = readFileSync(file, "utf8");
    appendFileSync(file, '{"player":"ana","deltaSil');

    ledger = new Ledger({ secret, file });
    service = setup({ ledger }, 0);
    assert.equal(readFileSync(file, "utf8"), saved);
    assert.deepEqual(service.account("ana"), before);
    assert.deepEqual(service.buy("ana", intent("carbine-223", "disk-0001")), bought);
    assert.equal(reasonOf(service.buy("ana", intent("carbine-223", "disk-0002"))), "account_frozen");
    ledger.close();

    writeFileSync(file, saved.replace('"deltaSilver":20000', '"deltaSilver":90000'));
    assert.throws(() => new Ledger({ secret, file }), /line 1 rejected: bad HMAC/);
    writeFileSync(file, saved.split("\n").toSpliced(1, 1).join("\n"));
    assert.throws(() => new Ledger({ secret, file }), /line 2 rejected/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("sessions cannot be forged or used after expiry", () => {
  const token = mintSession(secret, "ana", 1000, 0);
  assert.equal(readSession(secret, token, 999), "ana");
  assert.equal(readSession(secret, token, 1000), undefined);
  assert.equal(readSession(secret, token.replace("ana", "ben"), 0), undefined);
  assert.equal(readSession("another-secret", token, 0), undefined);
});

test("HTTP API ignores client-sent price and player", async () => {
  const server = createMarketplaceServer(setup(), secret);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (path: string, body: string, token = mintSession(secret, "ana")) =>
    fetch(base + path, { method: "POST", body, headers: { authorization: `Bearer ${token}` } });
  try {
    const body = JSON.stringify({ ...intent("carbine-223", "http-0001"), price: 1, player: "ben" });
    assert.equal((await post("/api/buy", body, "junk")).status, 401);
    const receipt = await (await post("/api/buy", body)).json();
    assert.equal(receipt.balanceAfter, 20000 - 3333);
    assert.equal((await post("/api/buy", "not json")).status, 400);
    assert.equal((await post("/api/buy", "x".repeat(5000))).status, 400);
    const catalog = await (await fetch(`${base}/api/catalog?category=weapons&pageSize=5`)).json();
    assert.equal(catalog.total, 9);
    assert.equal((await fetch(`${base}/api/catalog?page=zero`)).status, 400);
    assert.equal((await fetch(`${base}/images/glizzy19.svg`)).status, 200);
    assert.equal((await fetch(`${base}/images/..%2fserver.ts`)).status, 404);
  } finally {
    server.close();
  }
});

test("/healthz answers with the server's state, and without a session", async () => {
  const ledger = new Ledger({ secret });
  const service = setup({ ledger });
  assert.equal(ledger.entries, 1);
  const server = createMarketplaceServer(service, secret, undefined, undefined, undefined, async () => ({ status: "ok", ledger: { entries: ledger.entries } }));
  const bare = createMarketplaceServer(service, secret);
  await Promise.all([server, bare].map((s) => new Promise<void>((resolve) => s.listen(0, "127.0.0.1", resolve))));
  const at = (s: typeof server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}/healthz`;
  try {
    const response = await fetch(at(server));
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.status, "ok");
    assert.deepEqual(body.ledger, { entries: 1 });
    assert.equal(typeof body.uptimeSeconds, "number");
    const plain = await fetch(at(bare));
    assert.equal(plain.status, 200);
    assert.deepEqual(Object.keys(await plain.json()).sort(), ["ok", "uptimeSeconds"]);
    assert.equal((await fetch(at(server), { method: "POST" })).status, 404);
  } finally {
    await Promise.all([server, bare].map((s) => new Promise((resolve) => s.close(resolve))));
  }
});

test("every car's section has a tab in the shop, so none is hidden", () => {
  const page = readFileSync(new URL("./shop.html", import.meta.url), "utf8");
  for (const car of [...behemothRalliart, ...stiNismoBuilds, ...aftermarketCars, ...driftBuilds]) {
    assert.ok(page.includes(`data-dept="${car.section}"`), `${car.model}: no tab for section ${car.section}`);
  }
});
