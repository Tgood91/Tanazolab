import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { verifyMessage } from "viem";
import { Ledger } from "./ledger.ts";
import { PurchaseDelivery, walletPlayer, type MarketChain } from "./purchases.ts";
import { parseSignerKey } from "./chain.ts";
import { createMarketplaceServer, mintSession, TESTNET_SILVER, type CashOutSwitch } from "./server.ts";
import { MarketplaceService } from "./service.ts";
import { CashOutService } from "./cashout.ts";
import { WalletLogin } from "./wallet-login.ts";

const secret = "test-secret-".repeat(4);
const catalog = [{ id: "car", name: "Car", price: 100, available: true }, { id: "gun", name: "Gun", price: 50, available: true }];
const wallet = "0x" + "ab".repeat(20);
const player = walletPlayer(wallet);

function fakeChain(totals: Record<string, number>, contract = "0xMarket") {
  return {
    chainId: 84532, contract, escrow: "0xEscrow", usdc: "0xUsdc", itemHash: (id: string) => `hash:${id}`,
    bought: async (_: string, ids: string[]) => ids.map((id) => totals[id] ?? 0),
    snapshot: async (ids: string[]) => ({
      owner: "0x1", signer: "0x2", marketPaused: false, escrowPaused: false, reserve: "0", revenue: "0",
      listings: ids.map(() => ({ price: 1, stock: 1, perPlayer: 0, active: true })),
    }),
    verifyMessage: (address: string, message: string, signature: string) =>
      verifyMessage({ address: address as `0x${string}`, message, signature: signature as `0x${string}` }).catch(() => false),
  } satisfies MarketChain;
}

test("a purchase is delivered once, however often delivery runs", async () => {
  const totals: Record<string, number> = { car: 2 };
  const ledger = new Ledger({ secret });
  const delivery = new PurchaseDelivery({ ledger, chain: fakeChain(totals), catalog });
  const runs = await Promise.all([delivery.deliver(player), delivery.deliver(player), delivery.deliver(player)]);
  assert.deepEqual(runs.flat(), [{ itemId: "car", quantity: 2 }]);
  totals.car = 3;
  totals.gun = 1;
  assert.deepEqual(await delivery.deliver(player), [{ itemId: "car", quantity: 1 }, { itemId: "gun", quantity: 1 }]);
  totals.car = 2; // a lagging node must not take anything back, or cause a second delivery later
  assert.deepEqual(await delivery.deliver(player), []);
  totals.car = 3;
  assert.deepEqual(await delivery.deliver(player), []);
  assert.deepEqual(ledger.inventory(player), { car: 3, gun: 1 });
  assert.equal(ledger.balance(player), 0);
  assert.deepEqual(await delivery.deliver("ana"), [], "only wallet players");
});

test("delivery survives a restart, a lost ledger and a new marketplace contract", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ledger-"));
  try {
    const file = join(dir, "l.jsonl");
    const first = new Ledger({ secret, file });
    await new PurchaseDelivery({ ledger: first, chain: fakeChain({ car: 1 }), catalog }).deliver(player);
    first.close();
    const again = new Ledger({ secret, file });
    assert.deepEqual(await new PurchaseDelivery({ ledger: again, chain: fakeChain({ car: 1 }), catalog }).deliver(player), []);
    assert.equal((await new PurchaseDelivery({ ledger: again, chain: fakeChain({ car: 1 }, "0xNew"), catalog }).deliver(player)).length, 1);
    assert.equal(again.owned(player, "car"), 2);
    again.close();
    const lost = new Ledger({ secret });
    assert.equal((await new PurchaseDelivery({ ledger: lost, chain: fakeChain({ car: 1 }), catalog }).deliver(player)).length, 1);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("copies paid for in USDC never turn into Silver", async () => {
  const ledger = new Ledger({ secret });
  const service = new MarketplaceService({ catalog, ledger });
  service.credit(player, 100, "job", "credit-001");
  assert.ok(service.buy(player, { itemId: "car", quantity: 1, idempotencyKey: "buy-00001" }).ok);
  await new PurchaseDelivery({ ledger, chain: fakeChain({ car: 2, gun: 1 }), catalog }).deliver(player);
  const sell = (itemId: string, quantity: number, idempotencyKey: string) => service.sell(player, { itemId, quantity, idempotencyKey });
  assert.deepEqual(sell("gun", 1, "sell-0001"), { ok: false, reason: "bought_with_usdc" });
  assert.deepEqual(sell("car", 2, "sell-0002"), { ok: false, reason: "bought_with_usdc" });
  assert.deepEqual(sell("car", 4, "sell-0003"), { ok: false, reason: "insufficient_items" });
  const sold = sell("car", 1, "sell-0004"); // the one bought with Silver, at its full price
  assert.ok(sold.ok && sold.total === 100);
  assert.deepEqual(sell("car", 1, "sell-0005"), { ok: false, reason: "bought_with_usdc" });
  assert.equal(ledger.balance(player), 100);
  assert.throws(() => ledger.append({ player, deltaSilver: 5, reason: "sale", itemId: "car", deltaItems: -1, idempotencyKey: "x" }), /USDC/);
});

test("wallet login: right signer, right site, once, in time", async () => {
  let now = 1_800_000_000_000;
  const login = new WalletLogin(fakeChain({}), () => now);
  const account = privateKeyToAccount(generatePrivateKey());
  const site = "https://game.example";
  const start = () => login.challenge(account.address, site)!;
  const good = start();
  assert.match(good.message, /^game\.example wants you to sign in/);
  const signature = await account.signMessage(good);
  assert.equal(await login.complete(good.nonce, signature, site), account.address.toLowerCase());
  assert.equal(await login.complete(good.nonce, signature, site), undefined, "used twice");
  const other = start();
  assert.equal(await login.complete(other.nonce, await privateKeyToAccount(generatePrivateKey()).signMessage(other), site), undefined);
  const moved = start();
  assert.equal(await login.complete(moved.nonce, await account.signMessage(moved), "https://evil.example"), undefined);
  const late = start();
  now += 6 * 60_000;
  assert.equal(await login.complete(late.nonce, await account.signMessage(late), site), undefined);
  assert.equal(login.challenge("0x123", site), undefined);
});

test("HTTP: sign in, take delivery, test Silver once, cash-out wallet linked", async (t) => {
  const ledger = new Ledger({ secret });
  const service = new MarketplaceService({ catalog, ledger });
  const chain = fakeChain({ car: 1 });
  const cashOuts = new CashOutService({ ledger, chain: {
    chainId: 84532, contract: "0xEscrow", sign: async () => "0x00", nonceUsed: async () => false, finalizedBlock: async () => ({ number: 0n, timestamp: 0 }),
  } });
  const server = createMarketplaceServer(service, secret, cashOuts, { chain, login: new WalletLogin(chain), purchases: new PurchaseDelivery({ ledger, chain, catalog }) });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const post = async (path: string, body: unknown, token?: string) => {
    const res = await fetch(base + path, { method: "POST", body: JSON.stringify(body), headers: token ? { authorization: `Bearer ${token}` } : {} });
    return { status: res.status, body: await res.json() as any };
  };
  assert.equal((await fetch(`${base}/testnet`)).status, 200);
  assert.ok((await (await fetch(`${base}/api/testnet`)).json() as any).items.length > 30);
  assert.equal((await post("/api/deliver", {})).status, 401);
  assert.equal((await post("/api/testnet/silver", {})).status, 401);
  assert.equal((await post("/api/testnet/silver", {}, mintSession(secret, "ana"))).status, 409);

  const account = privateKeyToAccount(generatePrivateKey());
  const { nonce, message } = (await post("/api/wallet/challenge", { wallet: account.address })).body;
  assert.equal((await post("/api/wallet/login", { nonce, signature: "0x" + "11".repeat(65) })).status, 401);
  const next = (await post("/api/wallet/challenge", { wallet: account.address })).body;
  assert.notEqual(next.message, message);
  const signedIn = (await post("/api/wallet/login", { nonce: next.nonce, signature: await account.signMessage(next) })).body;
  assert.equal(signedIn.player, walletPlayer(account.address));
  assert.equal(ledger.wallet(signedIn.player), account.address.toLowerCase());
  const token = signedIn.session;
  assert.deepEqual((await post("/api/deliver", {}, token)).body.delivered, [{ itemId: "car", quantity: 1 }]);
  await post("/api/testnet/silver", {}, token);
  await post("/api/testnet/silver", {}, token);
  assert.equal(ledger.balance(signedIn.player), TESTNET_SILVER);
});

test("HTTP: only the game's address may sign in from another site, and only to collect items", async (t) => {
  const ledger = new Ledger({ secret });
  const chain = fakeChain({ gun: 1 });
  const game = "https://game.example";
  const server = createMarketplaceServer(new MarketplaceService({ catalog, ledger }), secret, undefined,
    { chain, login: new WalletLogin(chain), purchases: new PurchaseDelivery({ ledger, chain, catalog }), gameOrigin: game });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const call = async (path: string, origin: string, body?: unknown, token?: string) => {
    const res = await fetch(base + path, { method: body ? "POST" : "OPTIONS", body: body && JSON.stringify(body), headers: { origin, ...(token ? { authorization: `Bearer ${token}` } : {}) } });
    return { status: res.status, allowed: res.headers.get("access-control-allow-origin"), body: body ? await res.json() as any : undefined };
  };
  const preflight = await call("/api/deliver", game);
  assert.deepEqual([preflight.status, preflight.allowed], [204, game]);
  for (const [path, origin] of [["/api/deliver", "https://evil.example"], ["/api/deliver", "null"], ["/api/buy", game], ["/api/sell", game], ["/api/cashout", game], ["/api/account", game], ["/api/testnet/silver", game]]) {
    const refused = await call(path, origin);
    assert.deepEqual([refused.status, refused.allowed], [404, null], `${path} from ${origin}`);
  }

  const account = privateKeyToAccount(generatePrivateKey());
  const start = async (origin: string) => (await call("/api/wallet/challenge", origin, { wallet: account.address })).body;
  const good = await start(game);
  assert.match(good.message, /^game\.example wants you to sign in/);
  const signedIn = await call("/api/wallet/login", game, { nonce: good.nonce, signature: await account.signMessage(good) });
  assert.equal(signedIn.allowed, game);
  const items = await call("/api/deliver", game, {}, signedIn.body.session);
  assert.deepEqual([items.allowed, items.body.inventory], [game, { gun: 1 }]);
  // A message signed for the game is no use anywhere else, and another site is never named in one.
  const moved = await start(game);
  assert.equal((await call("/api/wallet/login", "https://evil.example", { nonce: moved.nonce, signature: await account.signMessage(moved) })).status, 401);
  assert.match((await start("https://evil.example")).message, /^127\.0\.0\.1/);
});

test("HTTP: without the testnet market none of its routes exist", async (t) => {
  const ledger = new Ledger({ secret });
  const server = createMarketplaceServer(new MarketplaceService({ catalog, ledger }), secret);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  for (const [method, path] of [["GET", "/testnet"], ["GET", "/api/testnet"], ["POST", "/api/wallet/login"], ["POST", "/api/deliver"], ["POST", "/api/testnet/silver"]]) {
    assert.equal((await fetch(base + path, { method })).status, 404, path);
  }
});

test("HTTP: cash-outs switch on once the signer is approved, even for a player already signed in", async (t) => {
  const ledger = new Ledger({ secret });
  const chain = fakeChain({});
  const later: CashOutSwitch = { waitingFor: "0xNewSigner" };
  const server = createMarketplaceServer(new MarketplaceService({ catalog, ledger }), secret, later,
    { chain, login: new WalletLogin(chain), purchases: new PurchaseDelivery({ ledger, chain, catalog }) });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const info = async () => await (await fetch(`${base}/api/testnet`)).json() as any;
  const wallet = `0x${"ab".repeat(20)}`;
  const headers = { authorization: `Bearer ${mintSession(secret, walletPlayer(wallet))}` };
  const post = (path: string, body: unknown) => fetch(base + path, { method: "POST", headers, body: JSON.stringify(body) });

  assert.equal((await info()).cashOuts, false);
  assert.equal((await info()).pendingSigner, "0xNewSigner");
  assert.equal((await post("/api/cashout", { silver: 200, idempotencyKey: "cash-0001" })).status, 404);

  later.service = new CashOutService({ ledger, chain: {
    chainId: 84532, contract: "0xEscrow", sign: async () => "0x00", nonceUsed: async () => false, finalizedBlock: async () => ({ number: 0n, timestamp: 0 }),
  } });
  later.waitingFor = undefined;
  assert.equal((await info()).cashOuts, true);
  assert.equal((await info()).pendingSigner, undefined);
  assert.equal((await post("/api/testnet/silver", {})).status, 200);
  const cashed = await (await post("/api/cashout", { silver: 200, idempotencyKey: "cash-0002" })).json() as any;
  assert.equal(cashed.ok, true);
  assert.equal(cashed.claim.player, wallet);
});

test("a signer key may be 0x hex or the base64 Render generates, and nothing else", () => {
  const hex = `0x${"0f".repeat(32)}`;
  assert.equal(parseSignerKey(`${hex}\n`), hex);
  assert.equal(parseSignerKey(Buffer.from("0f".repeat(32), "hex").toString("base64")), hex);
  for (const bad of ["", "0x12", "0f".repeat(32), Buffer.alloc(31).toString("base64"), Buffer.alloc(33).toString("base64")]) {
    assert.throws(() => parseSignerKey(bad), /signer key must be/);
  }
});

test("HTTP: only the owner can mint test Silver, only to themselves, within the daily cap", async (t) => {
  const ledger = new Ledger({ secret });
  const owner = `0x${"ab".repeat(20)}`;
  const plain = fakeChain({});
  const chain: MarketChain = { ...plain, snapshot: async (ids) => ({ ...await plain.snapshot(ids), owner: `0x${"AB".repeat(20)}` }) };
  const server = createMarketplaceServer(new MarketplaceService({ catalog, ledger }), secret, undefined,
    { chain, login: new WalletLogin(chain), purchases: new PurchaseDelivery({ ledger, chain, catalog }) });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const mint = (body: unknown, player?: string) => fetch(`${base}/api/testnet/mint`, {
    method: "POST", body: JSON.stringify(body), headers: player ? { authorization: `Bearer ${mintSession(secret, player)}` } : {},
  }).then((res) => res.status);
  const ask = { silver: 10_000, idempotencyKey: "mint-0001" };
  assert.equal(await mint(ask), 401);
  assert.equal(await mint(ask, "ana"), 401);
  assert.equal(await mint(ask, walletPlayer(`0x${"cd".repeat(20)}`)), 403);
  assert.equal(await mint(ask, walletPlayer(owner)), 200);
  assert.equal(await mint(ask, walletPlayer(owner)), 200, "a retry returns the first receipt");
  assert.equal(ledger.balance(walletPlayer(owner)), 10_000);
  assert.equal(await mint({ silver: 40_001, idempotencyKey: "mint-0002" }, walletPlayer(owner)), 409);
  assert.equal(await mint({ silver: -5, idempotencyKey: "mint-0003" }, walletPlayer(owner)), 409);
  assert.equal(await mint({ silver: 5 }, walletPlayer(owner)), 409);
});
