// server.ts — HTTP API and shop page for the marketplace. Node 22.18+.
//   Demo:  node calgary-gta/marketplace/server.ts --demo
//   Local: bash calgary-gta/start-local.sh  (file ledger in ~/.calgary-gta, nothing on-chain; --testnet adds /testnet)
//   Real:  MARKETPLACE_SECRET=... MARKETPLACE_LEDGER=/path/ledger.jsonl node calgary-gta/marketplace/server.ts
//   Or keep the ledger in Postgres (e.g. a free Neon database) instead of a file: set DATABASE_URL in place of
//   MARKETPLACE_LEDGER. MARKETPLACE_SECRET must then stay the same across restarts, or the ledger won't load.
//   Testnet market page at /testnet (Base Sepolia; run `npm ci` here first): also set MARKET_CONTRACT and
//   MARKET_RPC_URL. GAME_ORIGIN (e.g. https://game.example) lets the game at that address sign wallets in too.
//   Cash-outs (Base Sepolia; run `npm ci` here first): also set CASHOUT_CONTRACT, CASHOUT_RPC_URL and
//   CASHOUT_SIGNER_KEY (or CASHOUT_SIGNER_KEY_FILE). Until the escrow's owner approves that key's address on
//   /testnet, the server runs with cash-outs off and checks again every 30 seconds.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { logLine } from "./activity.ts";
import { CashOutService, type CashOutIntent } from "./cashout.ts";
import { Ledger, type Recorded } from "./ledger.ts";
import { walletOf, walletPlayer, type MarketChain, type MarketSnapshot, type PurchaseDelivery } from "./purchases.ts";
import { MarketplaceService, type TradeIntent } from "./service.ts";
import { aftermarketCars } from "../vehicles/aftermarket-cars.ts";
import { behemothRalliart } from "../vehicles/behemoth-ralliart.ts";
import { driftBuilds } from "../vehicles/drift-builds.ts";
import { stiNismoBuilds } from "../vehicles/sti-nismo.ts";
import { weaponListings } from "./weapons.ts";
import type { WalletLogin } from "./wallet-login.ts";

const listings = [...weaponListings, ...behemothRalliart, ...stiNismoBuilds, ...aftermarketCars, ...driftBuilds];
const PLAYER = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BODY = 4096;
const MAX_LOGIN_BODY = 32_768; // smart-contract wallets send long signatures
/** Test Silver a wallet can take once, so there is something to cash out. 400 Silver = $2 of testnet USDC. */
export const TESTNET_SILVER = 400;

export type TestnetMarket = {
  chain: MarketChain; login: WalletLogin; purchases: PurchaseDelivery;
  /** The one other site allowed to sign wallets in and collect their items. */
  gameOrigin?: string;
};
/** Cash-outs that may start later: `waitingFor` is the signer address the escrow's owner still has to approve. */
export type CashOutSwitch = { service?: CashOutService; waitingFor?: string };
/** All the game may call. Trading and cash-outs stay on this site. */
const GAME_ROUTES = new Set(["/api/wallet/challenge", "/api/wallet/login", "/api/deliver"]);

function sessionMac(secret: string, body: string): Buffer {
  return createHmac("sha256", secret).update(`session:${body}`).digest();
}

/** The game server calls this once it knows who the player is, then opens /#session=<token>. */
export function mintSession(secret: string, player: string, ttlMs = 3_600_000, now = Date.now()): string {
  if (!PLAYER.test(player)) throw new Error("invalid player id");
  const body = `${player}.${now + ttlMs}`;
  return `${body}.${sessionMac(secret, body).toString("base64url")}`;
}

export function readSession(secret: string, token: string, now = Date.now()): string | undefined {
  const [player, expiry, mac, extra] = token.split(".");
  if (!player || !expiry || !mac || extra !== undefined) return undefined;
  const actual = Buffer.from(mac, "base64url");
  const expected = sessionMac(secret, `${player}.${expiry}`);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return undefined;
  return Number(expiry) > now ? player : undefined;
}

function sendNow(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readIntent(req: IncomingMessage, limit = MAX_BODY): Promise<Record<string, unknown> | undefined> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) return undefined;
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return body && typeof body === "object" ? body : undefined;
  } catch {
    return undefined;
  }
}

/** `durable` resolves once the ledger is saved; with it, no reply is sent before the entry it reports is stored. */
export function createMarketplaceServer(
  service: MarketplaceService, secret: string, cashOutSource?: CashOutService | CashOutSwitch, testnet?: TestnetMarket, durable?: () => Promise<void>,
  health?: () => Promise<Record<string, unknown>>,
) {
  function send(res: ServerResponse, status: number, body: unknown): Promise<void> | void {
    if (!durable) return sendNow(res, status, body);
    return durable().then(() => sendNow(res, status, body), (error) => {
      console.error("ledger write failed", error);
      if (!res.headersSent) sendNow(res, 503, { ok: false, reason: "ledger_unavailable" });
    });
  }

  const liveCashOuts = () => (cashOutSource instanceof CashOutService ? cashOutSource : cashOutSource?.service);
  const waitingFor = () => (cashOutSource instanceof CashOutService ? undefined : cashOutSource?.waitingFor);

  let cached: { at: number; snapshot: Promise<MarketSnapshot> } | undefined;
  /** Everyone looking at the page shares one chain read every few seconds. */
  function snapshot(chain: MarketChain): Promise<MarketSnapshot> {
    if (!cached || Date.now() - cached.at > 4000) {
      const fresh = { at: Date.now(), snapshot: chain.snapshot(listings.map((item) => (item.id || item.model)!)) };
      fresh.snapshot.catch(() => { if (cached === fresh) cached = undefined; });
      cached = fresh;
    }
    return cached.snapshot;
  }

  /** The testnet page and its API. Returns false if the route is not one of them. */
  async function handleTestnet(market: TestnetMarket, route: string, req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const { chain, login, purchases, gameOrigin } = market;
    const cashOuts = liveCashOuts();
    const [method, path] = route.split(" ");
    const fromGame = gameOrigin !== undefined && req.headers.origin === gameOrigin && GAME_ROUTES.has(path);
    if (fromGame) {
      res.setHeader("access-control-allow-origin", gameOrigin);
      res.setHeader("vary", "origin");
      if (method === "OPTIONS") {
        res.writeHead(204, { "access-control-allow-methods": "POST", "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "600" });
        res.end();
        return true;
      }
    }
    if (route === "GET /testnet") {
      const page = await readFile(new URL("./testnet.html", import.meta.url));
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'",
        "referrer-policy": "no-referrer",
      });
      res.end(page);
      return true;
    }
    if (route === "GET /api/testnet") {
      const { listings: onChain, ...state } = await snapshot(chain);
      send(res, 200, {
        ok: true, chainId: chain.chainId, market: chain.contract, escrow: chain.escrow, usdc: chain.usdc, ...state,
        cashOuts: cashOuts !== undefined, pendingSigner: waitingFor(), testSilver: TESTNET_SILVER,
        items: listings.map((item, i) => {
          const id = (item.id || item.model)!;
          return { id, name: item.name, image: item.image, price: item.price, stock: item.stock, perPlayer: item.perPlayer, hash: chain.itemHash(id), listing: onChain[i] };
        }),
      });
      return true;
    }
    if (route === "POST /api/wallet/challenge" || route === "POST /api/wallet/login") {
      // The message names the site the player is looking at, so their wallet can warn about any other.
      const origin = fromGame ? gameOrigin : `${req.headers["x-forwarded-proto"] === "https" ? "https" : "http"}://${req.headers.host}`;
      const body = await readIntent(req, MAX_LOGIN_BODY);
      if (route === "POST /api/wallet/challenge") {
        const challenge = login.challenge(body?.wallet, origin);
        send(res, challenge ? 200 : 400, challenge ? { ok: true, ...challenge } : { ok: false, reason: "invalid_wallet" });
        return true;
      }
      const wallet = await login.complete(body?.nonce, body?.signature, origin);
      if (!wallet) {
        send(res, 401, { ok: false, reason: "bad_signature" });
        return true;
      }
      const player = walletPlayer(wallet);
      cashOuts?.linkWallet(player, wallet, "wallet:login"); // the colon keeps it out of reach of player-chosen keys
      send(res, 200, { ok: true, player, session: mintSession(secret, player) });
      return true;
    }
    if (route === "POST /api/testnet/mint") {
      // Test Silver for the owner's own wallet only. The daily earn cap still applies.
      const player = sessionPlayer(req), wallet = player && walletOf(player);
      if (!wallet) { send(res, 401, { ok: false, reason: "unauthorized" }); return true; }
      if ((await snapshot(chain)).owner.toLowerCase() !== wallet) { send(res, 403, { ok: false, reason: "owner_only" }); return true; }
      const body = await readIntent(req);
      const result = typeof body?.idempotencyKey === "string"
        ? service.credit(player, body.silver as number, "owner mint", body.idempotencyKey) : { ok: false as const, reason: "invalid_idempotency_key" };
      send(res, result.ok ? 200 : 409, result);
      return true;
    }
    if (route !== "POST /api/deliver" && !(cashOuts && route === "POST /api/testnet/silver")) return false;
    const player = sessionPlayer(req);
    if (!player) send(res, 401, { ok: false, reason: "unauthorized" });
    else if (route === "POST /api/deliver") {
      const delivered = await purchases.deliver(player);
      send(res, 200, { ok: true, delivered, ...service.account(player) });
    } else {
      // The fixed key makes it once per wallet: asking again returns the first receipt.
      const result = player.startsWith("w_")
        ? service.credit(player, TESTNET_SILVER, "testnet silver", "testnet-silver") : { ok: false as const, reason: "wallet_only" };
      send(res, result.ok ? 200 : 409, result);
    }
    return true;
  }

  function sessionPlayer(req: IncomingMessage): string | undefined {
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1];
    return token && readSession(secret, token);
  }

  const images = new Set(listings.flatMap((item) => (item.image ? [item.image] : [])));

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const route = `${req.method} ${url.pathname}`;

    // For the host's health check: answers as long as the server is up, without waiting on ledger writes
    if (route === "GET /healthz") {
      return sendNow(res, 200, { ok: true, uptimeSeconds: Math.round(process.uptime()), ...(health ? await health() : {}) });
    }
    if (route === "GET /") {
      const page = await readFile(new URL("./shop.html", import.meta.url));
      res.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'",
        "referrer-policy": "no-referrer",
      });
      res.end(page);
      return;
    }
    if (req.method === "GET" && url.pathname.startsWith("/images/")) {
      const name = url.pathname.slice("/images/".length);
      if (!images.has(name)) return send(res, 404, { ok: false, reason: "not_found" });
      const image = await readFile(new URL(`./images/${name}`, import.meta.url));
      res.writeHead(200, { "content-type": name.endsWith(".svg") ? "image/svg+xml" : "image/jpeg", "cache-control": "public, max-age=3600" });
      res.end(image);
      return;
    }
    if (route === "GET /api/catalog") {
      const query = url.searchParams;
      const number = (key: string) => (query.has(key) ? Number(query.get(key)) : undefined);
      const page = service.catalog({
        category: query.get("category") ?? undefined,
        search: query.get("search") ?? undefined,
        page: number("page"),
        pageSize: number("pageSize"),
      });
      return send(res, page.ok ? 200 : 400, page);
    }

    if (testnet && await handleTestnet(testnet, route, req, res)) return;

    const cashOuts = liveCashOuts();
    const isTrade = route === "POST /api/buy" || route === "POST /api/sell";
    const isCashOut = cashOuts !== undefined && url.pathname === "/api/cashout" && /^(GET|POST) /.test(route);
    const isActivity = route === "GET /api/activity";
    if (!isTrade && !isCashOut && !isActivity && route !== "GET /api/account") return send(res, 404, { ok: false, reason: "not_found" });
    const player = sessionPlayer(req);
    if (!player) return send(res, 401, { ok: false, reason: "unauthorized" });
    if (isActivity) return send(res, 200, { ok: true, activity: service.activity(player) });
    if (isCashOut && req.method === "GET") {
      return send(res, 200, { ok: true, cashOuts: await cashOuts.open(player) });
    }
    if (!isTrade && !isCashOut) return send(res, 200, { ok: true, ...service.account(player) });

    const intent = await readIntent(req);
    if (!intent) return send(res, 400, { ok: false, reason: "invalid_body" });
    if (isCashOut) {
      // Someone who signed in before cash-outs started has no wallet linked yet. Their player id is the wallet they proved.
      const wallet = walletOf(player);
      if (wallet) cashOuts.linkWallet(player, wallet, "wallet:login");
      const outcome = await cashOuts.request(player, intent as CashOutIntent);
      return send(res, outcome.ok ? 200 : 409, outcome);
    }
    const result = url.pathname === "/api/buy" ? service.buy(player, intent as TradeIntent) : service.sell(player, intent as TradeIntent);
    send(res, result.ok ? 200 : result.reason === "rate_limited" ? 429 : 409, result);
  }

  return createServer((req, res) => {
    handle(req, res).catch((error) => {
      console.error(error);
      if (res.headersSent) res.destroy();
      else send(res, 500, { ok: false, reason: "server_error" });
    });
  });
}

if (import.meta.main) {
  const demo = process.argv.includes("--demo");
  const secret = demo ? randomBytes(32).toString("hex") : process.env.MARKETPLACE_SECRET;
  const file = demo ? undefined : process.env.MARKETPLACE_LEDGER;
  const databaseUrl = demo ? undefined : process.env.DATABASE_URL;
  if (!secret || (!demo && !file && !databaseUrl)) {
    console.error("Set MARKETPLACE_SECRET (32+ characters) and DATABASE_URL or MARKETPLACE_LEDGER, or pass --demo.");
    process.exit(1);
  }
  const onSaved = (recorded: Recorded) => { const line = logLine(recorded); if (line) console.log(line); };
  let ledger: Ledger;
  let ping: (() => Promise<boolean>) | undefined;
  if (databaseUrl) {
    if (file) console.log("DATABASE_URL is set, so MARKETPLACE_LEDGER is ignored.");
    const { openPgLedger } = await import("./pg-store.ts");
    const saved = await openPgLedger(databaseUrl);
    const store = {
      append: (nonce: number, line: string) => saved.store.append(nonce, line).catch((error: unknown) => {
        // The ledger is closed now. Exit so the host restarts us and we reload what the database holds.
        console.error("ledger database write failed; restarting", error);
        setTimeout(() => process.exit(1), 1000).unref();
        throw error;
      }),
    };
    ledger = new Ledger({ secret, store, lines: saved.lines, onSaved });
    ping = () => saved.ping();
    console.log(`ledger: ${saved.lines.length} entries loaded from the database`);
  } else {
    ledger = new Ledger({ secret, file, onSaved });
  }
  const service = new MarketplaceService({ catalog: listings, ledger });

  const { CASHOUT_CONTRACT: contract, CASHOUT_RPC_URL: rpcUrl, CASHOUT_SIGNER_KEY: envKey, CASHOUT_SIGNER_KEY_FILE: keyFile } = process.env;
  const cashOuts: CashOutSwitch = {};
  if (!demo && (contract || rpcUrl || envKey || keyFile)) {
    if (!contract || !rpcUrl || !(envKey || keyFile)) {
      console.error("Cash-outs need CASHOUT_CONTRACT, CASHOUT_RPC_URL and CASHOUT_SIGNER_KEY (or CASHOUT_SIGNER_KEY_FILE) together.");
      process.exit(1);
    }
    const { connectCashOutChain, SignerNotApproved } = await import("./chain.ts");
    const privateKey = envKey || readFileSync(keyFile!, "utf8");
    const start = async () => {
      const service = new CashOutService({ ledger, chain: await connectCashOutChain({ contract, rpcUrl, privateKey }) });
      const settle = () => service.settle().then(
        ({ failed }) => failed && console.error(`${failed} cash-outs could not be checked; retrying`),
        (error) => console.error("cash-out settlement failed; retrying", error),
      );
      void settle();
      setInterval(settle, 60_000);
      cashOuts.service = service;
      cashOuts.waitingFor = undefined;
      console.log("cash-outs are on");
    };
    const retry = () => setTimeout(() => start().catch((error) => {
      if (!(error instanceof SignerNotApproved)) console.error("cash-outs could not start; retrying", error);
      retry();
    }), 30_000);
    await start().catch((error) => {
      if (!(error instanceof SignerNotApproved)) throw error;
      cashOuts.waitingFor = error.signer;
      console.log(`cash-outs are off until the escrow's owner approves signer ${error.signer} on /testnet`);
      retry();
    });
  }

  const { MARKET_CONTRACT: market, MARKET_RPC_URL: marketRpc, GAME_ORIGIN: gameOrigin } = process.env;
  let testnet: TestnetMarket | undefined;
  if (!demo && (market || marketRpc)) {
    if (!market || !marketRpc) {
      console.error("The testnet market needs MARKET_CONTRACT and MARKET_RPC_URL together.");
      process.exit(1);
    }
    if (gameOrigin && (!URL.canParse(gameOrigin) || new URL(gameOrigin).origin !== gameOrigin)) {
      console.error("GAME_ORIGIN must be a bare origin, for example https://game.example with no slash at the end.");
      process.exit(1);
    }
    const [{ connectMarketChain }, { PurchaseDelivery }, { WalletLogin }] =
      await Promise.all([import("./chain.ts"), import("./purchases.ts"), import("./wallet-login.ts")]);
    const chain = await connectMarketChain({ contract: market, rpcUrl: marketRpc });
    if (contract && contract.toLowerCase() !== chain.escrow.toLowerCase()) {
      console.error("CASHOUT_CONTRACT must be the escrow that MARKET_CONTRACT pays into.");
      process.exit(1);
    }
    testnet = { chain, login: new WalletLogin(chain), purchases: new PurchaseDelivery({ ledger, chain, catalog: listings }), gameOrigin: gameOrigin || undefined };
  }
  // /healthz: the server's state, with the database checked at most every 30 seconds
  let checked: { at: number; up: Promise<boolean> } | undefined;
  const health = async () => {
    if (ping && (!checked || Date.now() - checked.at > 30_000)) checked = { at: Date.now(), up: ping() };
    const reachable = checked ? await checked.up : undefined;
    return {
      status: reachable === false ? "degraded" : "ok",
      ledger: { storage: databaseUrl ? "database" : file ? "file" : "memory", entries: ledger.entries, ...(reachable === undefined ? {} : { reachable }) },
      cashOuts: cashOuts.service ? "on" : cashOuts.waitingFor ? "waiting" : "off",
      testnet: testnet ? "on" : "off",
    };
  };
  const port = Number(process.env.PORT ?? 4030);
  createMarketplaceServer(service, secret, cashOuts, testnet, databaseUrl ? () => ledger.durable() : undefined, health).listen(port, process.env.HOST ?? "127.0.0.1", () => {
    console.log(`marketplace on http://localhost:${port}`);
    if (demo) {
      service.credit("demo", 20000, "demo wallet", "demo-wallet");
      console.log(`demo shop: http://localhost:${port}/#session=${mintSession(secret, "demo")}`);
    }
  });
}
