# Grand Theft Calgary — 403 / YYC Edition

> **Stampede City, YYC Edition.**
> A drivable, playable open-world map of Calgary and the roads that connect it to the rest of Canada — and beyond — built street by street, alley by alley, bridge by bridge.

Calgary GTA (403/YYC Edition) is an in-development open-world driving and roleplay game set in Calgary, Alberta — area code **403**, airport code **YYC**. It started as a GTA RP server build and grew into one spread-out, continuous map: all four quadrants of Calgary, the Trans-Canada Highway west to the coast and east across the country, and the American cities its culture is in conversation with — Atlanta and Chicago — all driveable in a single world, in a single session, on a phone.

This is not a screenshot project. Every street, alley, and bridge in the game is a **verifiable** piece of geography: named, counted, driven, and checked off in a live coverage system. When the game says a road exists, you can drive it. When it says 96% complete, that number comes from the save file, not from marketing.

---

## The World

### Calgary — all four quadrants

The heart of the map is Calgary itself: **NW, NE, SW, and SE**, built out neighbourhood by neighbourhood — 66 neighbourhoods, 129 streets, 113 alleys, and 11 bridges across the Bow and Elbow rivers, for **253 verifiable Calgary segments** in total.

- **Spawn: Huntington Hills, NW** — a real neighbourhood, mapped down to its real street names: Huntercrest Road, Hunterview Drive, 64 Avenue NW.
- **Downtown core** — pseudo-3D extruded towers between 14 Street and Deerfoot Trail, Bow River to 17 Avenue, skinned with real facade textures: lit night windows, dark glass, dense teal, concrete frame. Brick low-rise in Beltline, East Village, and Inglewood; concrete mid-rise on the west downtown and north bank; rooftop beacons; and the **Calgary Tower standing at 9 Avenue**, where it belongs.
- **Alleys behind nearly every street** — because a Calgary game without back alleys isn't Calgary. 108 of 113 alleys already driven and verified.
- **SW quadrant: 70/70 complete.** Every street, alley, and bridge in the southwest has been driven and checked off.

### The highways — Canada, coast to coast

Calgary doesn't sit in a vacuum, and neither does this map.

- **Hwy 1, the Trans-Canada** — a full west-to-east Canada band across the map, textured by role: dashed mainline, worn and patchwork sections, no-passing zones, fresh-paved Fraser Valley, pullout aprons at Vancouver, Hope, the snowshed, Coquihalla Summit, Kamloops, and Rogers Pass.
- **The Coquihalla (Hwy 5)** — the 1,244 m summit climb, rust-stained on the way up, no-passing on the way down. Built by someone who has driven it in real life and grades the elevation feel against memory.
- **12 more Canadian highways** — 24 Canada segments in total.
- **Grande Prairie to Nova Scotia** — a full cross-country route in 9 legs, marked with amber chevrons: Hwy 43 to Edmonton, the QEII to Calgary, and on east. Seven of nine legs driven.

### Atlanta 1017 and Chicago 312

The map also carries the two American cities in its DNA:

- **Atlanta 1017 — 240/240 COMPLETE.** 132 streets and bridges, 108 alleys, every one driven and verified, including a 133-metre West End alley measured to the metre. Atlanta was finished first, and it set the standard: nothing counts until it's driven.
- **Chicago 312** and **Mount 770** round out the world, with bridges and alleys filling the middle band between cities.

### Coverage — the honest scoreboard

| Region | Verified |
|---|---|
| **Whole map** | **577 / 601 (96.0%)** |
| Calgary | 242 / 253 |
| SW | 70 / 70 complete |
| NW | 56 / 57 |
| NE | 54 / 60 |
| SE | 62 / 66 |
| Atlanta 1017 | 240 / 240 complete |
| Canada highways | 17 / 24 |
| GP to Nova Scotia route | 7 / 9 legs |
| Total distance driven in testing | 372,513 m |

24 segments left: 11 in Calgary, 7 on the Canada highways, 6 across Chicago/Mount/other. The last Calgary pieces have names — Stoney Trail North, Skyview Ranch Road, Abbeydale Drive, Copperfield Boulevard, Auburn Bay Boulevard, the Langevin Bridge, and a handful of alleys measured in single-digit metres. The finish line is a list, not a vibe.

---

## Gameplay

### Driving first

This is a driving game at its core, tuned for a phone:

- **57 vehicles across 18 classes** — compacts, sedans, SUVs, work trucks, vans, muscle, sports, supers, emergency, off-road, bikes, heavy rigs, and a plane. The Benefactor Panto did most of the verification mileage; it has earned its place.
- **Speeds with intent:** Compact 120, Sedan 136, Sports 192, Super 232 m/s, Semi 108, Plane 300 — with acceleration, braking, reverse, and alley/off-road caps all tuned as one system.
- **Phone HUD rule:** a slim coverage pull-down you can check *while driving*, small notifications, a zoomable/draggable minimap — **nothing blocks the screen and nothing pauses the drive.** Your saved position, coverage, and progress persist between sessions.
- **Title screen:** the *Grand Theft Calgary — Stampede City YYC Edition* cover art, full-screen, tap to start.

### Jobs and economy

- **lumberMill job (live):** Hollow Creek, Mount 770. `/apply lumbermill`, `/duty`, earn **$145 per log** as a Logger. The first of the job systems, built to prove the loop: apply, work, get paid.
- **Silver economy:** **1 Silver = 1 in-game dollar**, pegged at **$0.005 USDC**. Prices mean the same thing in both currencies — no exchange-rate games. A Silver-to-USDC DCA guardrail (4-hour epochs, idempotency, circuit breaker, slippage bounds, peg-anomaly escalation, fail-closed) has been test-harnessed 10/10. Nothing executed; the guardrails come before the money, always.

### Marketplace core

- `marketplace/marketplace.lua` is the pure gameplay implementation; `marketplace.ts` is its TypeScript port, checked against `lua/parity-harness/golden/marketplace.json`.
- The core pages and searches caller-supplied listings and produces whole-Silver buy/sell quotes. It does not mutate balances, inventory, or settle payments; server-side authorization and ledger updates remain authoritative.
- Vehicles, armour, weapons, clothes, and car parts can be represented as catalog entries. Only use inventory and prices backed by existing game specs; clothes and car-part listings remain empty until their data is approved.
- `marketplace/weapons.lua` / `weapons.ts` list the weapon cards. A card with no price stays `draft`: the shop shows it, but it cannot be bought.
- Weapon art is drawn by `marketplace/art/draw.ts` and carries no stats, so it cannot go out of date. The original card images are still in `marketplace/images/` as `.jpg`; change a listing's `image` to go back.
- `vehicles/sti-nismo.lua` / `.ts` list twenty STI and NISMO builds, 1989 to 2021, shown in the shop's second tab. One listing per car with 15 copies, one per player, at a launch price of 1,000 or 2,000 Silver ($5 or $10); build sheets and sources are in `behemoth/STI-NISMO.md`. Posters come from `marketplace/art/draw-cars.ts`, which reads `terrain/` for the mountains and each build's `testRoad` in `map/roads-map.json` for the street sign.
- `vehicles/behemoth-ralliart.lua` / `.ts` list the Behemoth 8 and a 2011 Ralliart Evo X at 2,000 Silver, and a 1999 Eclipse GSX at 1,000, on the same terms. The older prices in `jdm-marketplace` are not used by the shop.
- `vehicles/silvia-s15-drift.lua` / `.ts` hold a 350 hp S15 Silvia drift build with its gearing, spring rates and part numbers. It is not in the shop yet.
- `vehicles/skyline-er34-drift.lua` / `.ts` hold a 400 hp ER34 Skyline drift build in the same format, also not in the shop yet.
- `vehicles/180sx-rps13-drift.lua` / `.ts` hold a 300 hp 180SX Type X drift build in the same format, also not in the shop yet.
- `vehicles/lancer-evo-vi-drift.lua` / `.ts` hold a 380 hp Lancer Evolution VI RS drift build in the same format, also not in the shop yet.
- `vehicles/cavalier-z24.lua` / `.ts` hold two front-wheel-drive Cavalier Z24 builds, a 190 hp GM supercharger car and a 300 hp turbo car, also not in the shop yet.
- `marketplace/service.ts` + `ledger.ts` run trades on the server: append-only HMAC ledger, idempotency keys, stock, rate limits, account freeze, daily earn cap. Run one server process per ledger file.
- To reprice, edit `price` in the listing's `.lua` and `.ts` files and restart the server. Selling back pays today's price or what the player paid, whichever is lower, so a price rise cannot be farmed.
- `marketplace/server.ts` serves the shop page and API. Try it with `node calgary-gta/marketplace/server.ts --demo` (Node 22.18+). The game server signs players in with `mintSession` and pays them with `service.credit`; neither is reachable over HTTP.
- `marketplace/cashout.ts` + `chain.ts` turn Silver into signed claims for `contracts/src/SilverCashOut.sol` (Base Sepolia only). `POST /api/cashout` takes Silver off the ledger and returns a signed claim; `GET /api/cashout` lists open ones. Someone still has to submit the claim to the contract, either the player's wallet or a relayer. Every minute the server marks redeemed claims paid and refunds expired ones, using finalized blocks only.
- The game server sets the payout address with `cashOuts.linkWallet` after the player proves they own the wallet. Freezing a player stops new signatures but not a claim already handed out (valid for up to an hour); for that, pause the contract.
- The signer key comes from `CASHOUT_SIGNER_KEY` (0x hex, or 32 random bytes in base64) or `CASHOUT_SIGNER_KEY_FILE`. If the contract does not trust that key yet, the server still starts, with cash-outs off. `/testnet` then shows the owner the address to approve, and cash-outs start within about 30 seconds of the approval.
- On `/testnet` the market owner can mint test Silver to their own wallet, within the 50,000 daily earn cap. The server checks the on-chain owner on every request, so nobody else can.
- `/testnet` lists the signed-in player's last 20 mints, trades and cash-outs (`GET /api/activity`). The server also logs one line per entry once it is saved, for example `ledger #12: purchase 1 x carbine-223 by 0xba39…b111, -3333 Silver, balance 6667`.
- `render.yaml` in the repo root sets the marketplace up on Render, with secrets Render generates. The ledger lives in Neon: set `DATABASE_URL` in the Render dashboard. The older Render database `calgary-gta-ledger` is only a backup, and it expires 30 days after it was created unless upgraded.
- `marketplace/testnet.html` is the testnet market at `/testnet`: an escrow notice, a short explanation, wallet sign-in, buying with test USDC, cash-out, and owner tools (list items, fund the reserve, set the signer). It is on only when `MARKET_CONTRACT` and `MARKET_RPC_URL` are set, and refuses any chain but Base Sepolia.
- `GAME_ORIGIN` connects the driving game: the site at that exact address may sign a wallet in and collect the items it bought. Buying, selling and cash-outs stay on the marketplace site. Leave it unset to keep the game disconnected.
- `marketplace/purchases.ts` delivers items bought on-chain. It compares the contract's running total per wallet with what the ledger has delivered, so nothing is lost or doubled. A player who signs in with a wallet is `w_<address>`. Items bought with USDC cannot be sold for Silver.
- Tests: `cd calgary-gta/marketplace && npm ci && npm test`, plus `node --test lua/parity-harness/test/*.test.ts`. `chain.test.ts` explains how to run against a local chain.

### Weapons and armour

A deliberately small, balanced arsenal where **the weapon cards are the source of truth**:

| Weapon | Mag | Damage | vs Teflon | Notes |
|---|---|---|---|---|
| Mythical Black Draco 7.62mm | 32 | -39 HP | -35 | Full-auto, ~600 rpm |
| .223 Carbine | 21 | -12 HP | -10 | Semi/burst; the armour-piercing pick |
| Glizzy19 (Glock 19) | 18 | -10 HP | -8 | The reliable sidearm |

- **Teflon Armour** — buyable at Calgary Arms (2,400 Silver, bank) or the Underground Arms Broker (2,200, cash). Armour reduces damage; it never deletes it.
- Server-enforced carried and loaded rounds, spec lines in shop and inventory, and a 100 HP range dummy in Phone to Character with a Teflon toggle so you can feel the numbers before you spend.
- Ten more weapon cards are drafted (Mini-14 Tactical, RPEEG rocket launcher, Winchesstar 300 Magnum, Mozzburg 300, Baretta 9mm) — draft-only until they are balanced and wired in properly.

### On-chain direction

Value settles on-chain; play stays off-chain.

- **Base Sepolia testnet first.** Nothing touches mainnet until it is proven.
- EIP-712 signed job claims (`POST /api/pay/job-claim`) — locally proven, nothing broadcast.
- Fresh deployer and signer wallets, faucet funding, and the broadcast itself are deliberate, manual steps. No shortcuts with real funds.

---

## How it is built

- **TypeScript core** — the GTA RP Lua codebase ported package by package: data to plain TypeScript, logic to pure core, natives to one adapter. Roads-mapper and shared-data packages pass parity tests (7/7 and 8/8); the Calgary GTA package passes 22/22.
- **Real geography** — OpenStreetMap street networks, ArcGIS layers (403yyc portal), and a Calgary 3D Studio companion with a 418-alley layer and drive mode.
- **Real textures** — ambientCG CC0 PBR road and facade textures, sized and approved before every download, downscaled for mobile so the game stays light.
- **Verified, not vibes** — drive logs are generated from the game itself, filed with dates, and totals are read from the live save. A derived number once had to be corrected against the save; the rule since then is absolute: **read the live total, never derive it.**

### Design rules (non-negotiable)

1. **The map is the game.** Streets, alleys, bridges — named, counted, driven.
2. **Nothing blocks the drive.** HUD stays slim; notifications stay small.
3. **Cards win.** When design docs conflict, the weapon cards and wired stats are truth.
4. **Guardrails before money.** Fail-closed, escalate-never-guess, testnet before mainnet.
5. **Not done until it is absolutely fully done.** No public release, no store push, until the last 24 segments are driven and the game earns it.

---

## Run it on your own PC

The marketplace server runs locally for free with Node.js 22.18 or newer (Git Bash on Windows, macOS or Linux):

```bash
bash calgary-gta/start-local.sh            # shop and Silver ledger only
bash calgary-gta/start-local.sh --testnet  # also the read-only Base Sepolia shop at /testnet
```

The ledger and its secret are kept in `~/.calgary-gta`, outside the repo. Cash-outs stay off, and the script ignores any live-server settings (database, signer key, contracts) that happen to be in the shell. The game's own `start-local.sh` points the game at this server.

## Status

**In development. Playable, 96% of the map verified, not yet released.**

Remaining before release:

- [ ] Drive the last 24 segments (Calgary 11, Canada 7, Chicago/Mount/other 6)
- [ ] Grade downtown facades and Hwy 1 textures against the real thing
- [ ] Vehicle detailing pass (pickup beds, van boxes, wings, light bars)
- [ ] Wire in or cut the 10 draft weapon cards
- [ ] Base Sepolia deployment of the on-chain claim system
- [ ] Gallery screenshots and store listing

---

## About

Built by **Tanaz (Tanner Goodridge)** — Grande Prairie / Calgary, Alberta. Part of the Bushido ecosystem: *Discipline over DeFi*, applied to game development. The same builder behind the Bushido DEX and Dojo, building this one street at a time.

*403. YYC. Stampede City. Drive it like you live here — because somebody does.*
