// server.ts — HTTP API and shop page for the marketplace. Node 22.18+.
//   Demo:  node calgary-gta/marketplace/server.ts --demo
//   Real:  MARKETPLACE_SECRET=... MARKETPLACE_LEDGER=/path/ledger.jsonl node calgary-gta/marketplace/server.ts
//   Cash-outs (Base Sepolia; run `npm ci` here first): also set CASHOUT_CONTRACT, CASHOUT_RPC_URL and
//   CASHOUT_SIGNER_KEY_FILE.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { CashOutService, type CashOutIntent } from "./cashout.ts";
import { Ledger } from "./ledger.ts";
import { MarketplaceService, type TradeIntent } from "./service.ts";
import { behemothRalliart } from "../vehicles/behemoth-ralliart.ts";
import { stiNismoBuilds } from "../vehicles/sti-nismo.ts";
import { weaponListings } from "./weapons.ts";

const listings = [...weaponListings, ...behemothRalliart, ...stiNismoBuilds];
const PLAYER = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BODY = 4096;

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

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readIntent(req: IncomingMessage): Promise<Record<string, unknown> | undefined> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) return undefined;
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return body && typeof body === "object" ? body : undefined;
  } catch {
    return undefined;
  }
}

export function createMarketplaceServer(service: MarketplaceService, secret: string, cashOuts?: CashOutService) {
  const images = new Set(listings.flatMap((item) => (item.image ? [item.image] : [])));

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const route = `${req.method} ${url.pathname}`;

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

    const isTrade = route === "POST /api/buy" || route === "POST /api/sell";
    const isCashOut = cashOuts !== undefined && url.pathname === "/api/cashout" && /^(GET|POST) /.test(route);
    if (!isTrade && !isCashOut && route !== "GET /api/account") return send(res, 404, { ok: false, reason: "not_found" });
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1];
    const player = token && readSession(secret, token);
    if (!player) return send(res, 401, { ok: false, reason: "unauthorized" });
    if (isCashOut && req.method === "GET") {
      return send(res, 200, { ok: true, cashOuts: await cashOuts.open(player) });
    }
    if (!isTrade && !isCashOut) return send(res, 200, { ok: true, ...service.account(player) });

    const intent = await readIntent(req);
    if (!intent) return send(res, 400, { ok: false, reason: "invalid_body" });
    if (isCashOut) {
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
  if (!secret || (!demo && !file)) {
    console.error("Set MARKETPLACE_SECRET (32+ characters) and MARKETPLACE_LEDGER, or pass --demo.");
    process.exit(1);
  }
  const ledger = new Ledger({ secret, file });
  const service = new MarketplaceService({ catalog: listings, ledger });

  const { CASHOUT_CONTRACT: contract, CASHOUT_RPC_URL: rpcUrl, CASHOUT_SIGNER_KEY_FILE: keyFile } = process.env;
  let cashOuts: CashOutService | undefined;
  if (!demo && (contract || rpcUrl || keyFile)) {
    if (!contract || !rpcUrl || !keyFile) {
      console.error("Cash-outs need CASHOUT_CONTRACT, CASHOUT_RPC_URL and CASHOUT_SIGNER_KEY_FILE together.");
      process.exit(1);
    }
    const { connectCashOutChain } = await import("./chain.ts");
    const chain = await connectCashOutChain({ contract, rpcUrl, privateKey: readFileSync(keyFile, "utf8").trim() });
    cashOuts = new CashOutService({ ledger, chain });
    const settle = () => cashOuts!.settle().then(
      ({ failed }) => failed && console.error(`${failed} cash-outs could not be checked; retrying`),
      (error) => console.error("cash-out settlement failed; retrying", error),
    );
    void settle();
    setInterval(settle, 60_000);
  }
  const port = Number(process.env.PORT ?? 4030);
  createMarketplaceServer(service, secret, cashOuts).listen(port, process.env.HOST ?? "127.0.0.1", () => {
    console.log(`marketplace on http://localhost:${port}`);
    if (demo) {
      service.credit("demo", 20000, "demo wallet", "demo-wallet");
      console.log(`demo shop: http://localhost:${port}/#session=${mintSession(secret, "demo")}`);
    }
  });
}
