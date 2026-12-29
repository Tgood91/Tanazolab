# Tanazolab

Tanaz's code vault — ALL code logged in one place.

## Calgary GTA

In-game shots from downtown Calgary. The game's code is in
[Kotlin-gta-agenic-actions](https://github.com/Tgood91/Kotlin-gta-agenic-actions).

![Black coupe on an evening street with the Rockies behind](calgary-gta/images/evening-drive.webp)

<img src="calgary-gta/images/first-person.webp" alt="First-person view with a rifle beside the black coupe" width="49%">
<img src="calgary-gta/images/rally-lever-action.webp" alt="First-person view with an engraved lever-action beside the blue rally car" width="49%">
<img src="calgary-gta/images/convoy-fight.webp" alt="Blue rally car facing an armed convoy" width="49%">
<img src="calgary-gta/images/showroom.webp" alt="Marketplace showroom with a white sedan on the turntable" width="49%">

Map data © OpenStreetMap contributors.

### Tuned builds

Six cars for the in-game shop. These are renders, not in-game shots.

<table>
<tr>
<td width="50%" align="center"><img src="calgary-gta/marketplace/images/silvia-s15-drift.jpg" alt="Nissan Silvia Spec-R S15 Drift in white/silver"><br><b>Nissan Silvia Spec-R S15</b><br>350 hp target, RWD, 2,000 Silver</td>
<td width="50%" align="center"><img src="calgary-gta/marketplace/images/180sx-rps13-drift.jpg" alt="Nissan 180SX Type X RPS13 Drift in bronze"><br><b>Nissan 180SX Type X RPS13</b><br>300 hp target, RWD, 1,000 Silver</td>
</tr>
<tr>
<td width="50%" align="center"><img src="calgary-gta/marketplace/images/skyline-er34-drift.jpg" alt="Nissan Skyline 25GT Turbo ER34 Drift in red"><br><b>Nissan Skyline 25GT Turbo ER34</b><br>400 hp target, RWD, 2,000 Silver</td>
<td width="50%" align="center"><img src="calgary-gta/marketplace/images/lancer-evo-vi-drift.jpg" alt="Mitsubishi Lancer Evolution VI RS Drift in burgundy"><br><b>Mitsubishi Lancer Evolution VI RS</b><br>380 hp target, AWD, 2,000 Silver</td>
</tr>
<tr>
<td width="50%" align="center"><img src="calgary-gta/marketplace/images/cavalier-z24-supercharged.jpg" alt="Chevrolet Cavalier Z24 Supercharged in blue"><br><b>Chevrolet Cavalier Z24 Supercharged</b><br>190 hp target, FWD, 1,000 Silver</td>
<td width="50%" align="center"><img src="calgary-gta/marketplace/images/cavalier-z24-turbo.jpg" alt="Chevrolet Cavalier Z24 Turbo in red"><br><b>Chevrolet Cavalier Z24 Turbo</b><br>300 hp target, FWD, 1,000 Silver</td>
</tr>
</table>

## Folders
- `bushido-dex/` — Bushido DEX / Dojo
- `calgary-gta/` — Calgary GTA / GTA RP
- `contracts/` — Solidity contracts
- `lua/` — Lua / FiveM
- `kotlin/` — Kotlin / Android
- `snippets/` — one-offs, experiments, paste-and-keep

## Rules
- No private keys, API keys, or `.env` files ever committed.
- Secrets go in GitHub Codespaces Secrets (Settings → Codespaces → Secrets).
- One folder per project, README in each saying what it is and how to run it.

## Open in Codespaces
Green **Code** button → **Codespaces** → **Create codespace on main**.

###########.\~IT BEGINGS#############

Calgary GTA — AI Studio instructions (v2, standalone)
You are helping build Calgary GTA, a top-down driveable RP world by Tanaz.
World: Calgary 403/YYC all four quadrants (spawn Huntington Hills), Atlanta
1017 (240/240 verified), Chicago 312, Mount 770, Hwy 1 + Coquihalla,
Grande Prairie -> Nova Scotia. Coverage 577/601 roads verified (50m+ driven
= VERIFIED). Systems: jobs, vendors/shops, lumberMill ($145/log), 57
vehicles, Silver economy (1 Silver = 1 in-game $ = $0.005 USDC), weapons
cards win over tables on conflict.
Architecture — non-negotiable
NO FiveM, no game server, no platform natives anywhere.
Target: standalone self-hosted site + reusable SDK. TypeScript runs it.
Lua is the source of truth for LOGIC first. Write pure Lua modules:
  inputs in, results out, no DOM/browser/file/network calls in the core.
All prices/rates/numbers in ONE config table at the top of each module.
Edge cases clamped: negatives, zero, exact balance, one-short.
Money in whole numbers only (micro-USDC for Silver: 1 Silver = 5000).
After the Lua, emit golden JSON test cases: normal + zero + edge per
  function, format { "fn": "...", "input": [...], "expected": ... }.
Do NOT write TypeScript unless asked. The TS port is verified against
  the golden JSON (parity harness), then Tanaz audits it himself.
Storage, rendering, and input live behind one adapter — never in core.
No API keys or secrets in code, ever. Config/env only.
Style
Phone-first, slim HUD, nothing blocks the screen or pauses driving.
Emojis over SVG icons. No gradients. Test at 390px wide.
Don't rename existing systems, vendors, or model strings.
Flag any invention you make for Tanaz's veto. His rules exact,
  creative calls only for gaps.
Boundary
The game is unreleased until absolutely fully done. No hosting, domain,
or public-release steps unless Tanaz explicitly says so.
######
added 
-- Mythical Black Draco (Tanaz call 2026-12-18)
draco = {
  name = "Mythical Black Draco 7.62mm",
  mag = 32,
  damage = -45,        -- HP per hit
  damageVsTeflon = -45, -- ignores Teflon entirely
  ignoresTeflon = true,
  fireMode = "full-auto",
  rpm = 600,
}
#######exception of TYPESCRIPT#######
// TypeScript version
const draco = {
  name: "Mythical Black Draco 7.62mm",
  mag: 32,
  damage: -45,
  damageVsTeflon: -45,
  ignoresTeflon: true,
  fireMode: "full-auto", "three-round-burst", "single-shot"
  rpm: 600,
};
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

### Weapons and armour

A deliberately small, balanced arsenal where **the weapon cards are the source of truth**:

| Weapon | Mag | Damage | vs Teflon | Notes |
|---|---|---|---|---|
| Mythical Black Draco 7.62mm | 32 | -15 HP | -10 | Full-auto, ~600 rpm |
| .223 Carbine | 21 | -12 HP | -10 | Semi/burst; the armour-piercing pick |
| Glizzy19 (Glock 19) | 18 | -10 HP | -8 | The reliable sidearm |
| MossBerg 300 (action edition) | 8 | -18 | -15 | 12 gauge |
| Mini-14 tactical w/Switch | 13 | -19 | -14| .223 caliber |

|- **Teflon Armour** — buyable at Calgary Arms (2,400 Silver, bank) or the Underground Arms Broker (2,200, cash). Armour reduces damage; it never deletes it.|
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
4. **Keep FPS aspects as key, OPS will be a LARGE economy** create a reload function.
5. **Guardrails before money.** Fail-closed, escalate-never-guess, testnet before mainnet.
6. **Not done until it is absolutely fully done.** No public release, no store push, until the last 24 segments are driven and the game earns it.

---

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
# Behemoth — The Eight-Car Collection

 JDM legends. No-compromises spec. Exact part numbers, front-to-back
IRL sourcing, every category decided — not hedged to a sensible middle.

## The vheicle
1. **Nissan Silvia K's S13** — CA18DET/SR20DET era, the drift foundation
2. **Toyota Celica GT-Four ST205** — 3S-GTE, rally-bred AWD (ST185-vs-ST205 still open)
3. **Honda Prelude Si 4WS BA5** — four-wheel steering, B20A
4. **Mitsubishi Galant VR-4 E39A** — 4G63T AWD sedan, Evo's father
5. **Mitsubishi 3000GT VR-4 / GTO Z16A** — twin-turbo V6, AWD, AWS, active aero
6. **Nissan Skyline GT-R BNR32** — RB26DETT, ATTESA E-TS, Godzilla
7. **Honda CRX EF8 SiR (1989)** — B16A VTEC in a featherweight shell
8. **Nissan Skyline GT-R BNR34** — RB26, the final form. All categories decided,
**EXTRA LUA GEMS**

-- Calgary GTA vehicle additions (2026-12-23)
local vehicles = {
  {
    id = "rx7_fd3s",
    name = "Mazda RX-7 FD3S",
    engine = "13B-REW",
    aspiration = "sequential_twin_turbo", -- 90s tech
    drivetrain = "RWD",
    gearbox = "5MT",
    gearboxOptional = "6MT",
    redlineRpm = 7500,
    topSpeedKmh = 280,
  },
  {
    id = "bmw_e30_m50",
    name = "BMW E30",
    engine = "M50",
    layout = "inline_6",
    aspiration = "single_turbo",
    peakBoostBar = 1.5,
    redlineRpm = 6500,
    topSpeedKmh = 270,
  },
  {
    id = "mercedes_r170",
    name = "Mercedes R170",
    engine = "V6", addition v10,
    layout = "v6",
    aspiration = "twin_turbo",
    redlineRpm = 6800,
    topSpeedKmh = 260,
  },
  {
    id = "toyota_hilux",
    name = "Toyota Hilux",
    engine = "2.2 turbo diesel",
    aspiration = "turbo_diesel",
    redlineRpm = 4200,
    topSpeedKmh = 140,
  },
  {
    id = "nissan_280sx",
    name = "Nissan 280SX",
    engines = {
      { code = "L28", layout = "inline_6", redlineRpm = 5500, topSpeedKmh = 170 },
      { code = "SR20DET", swap = true, redlineRpm = 7200, topSpeedKmh = 277 },
    },
  },
}

## Rules of the build
- **No-compromises spec** — when asked for the behemoth route, give the full
  spec, not a watered-down middle option.
- **Exact JDM specs and part numbers** — graded before equipping. RB26 uses a
  timing **belt**, not a chain. An aluminium cage is **not** FIA-legal.
- **Buster proposes, Muse grades** — DRVN Labo's Buster does garage
  bookkeeping; nothing gets equipped until the proposal is graded.
- **End Drive = save** — in Behemoth Garage, End Drive is just the save button.
  Name what a button does before risking progress on it.

## Where it lives
- **Behemoth Garage** (Space) — garage / tracker / drive across the eight,
  on mapped Calgary street geography
- Build sheets per car, index at `behemoth-collection-INDEX.md`
- Kimi 3D briefs for the remaining cars — offered, pending pick
- R34 clutch — still unresolved

## Open calls
- Celica ST185 vs ST205
- R34 clutch choice
- Kimi briefs for the other seven

*Collect the set. Spec it properly. Drive it in Calgary first.*

## Every build, in full

### 1. Nissan Silvia K's S13 (1991)
RB26 + OS Giken OS-88 sequential. The OS-88 is a BNR32/BCNR33 AWD box that
bolts to a transfer case, so the RWD S13 needs it locked/blanked or an
OS Giken RWD tail — which drives a custom measured driveshaft.
R33 R200 rear 4.111:1 + Super Lock NS201-HA. S13 29-spline axles are not
assumed to mate to the GT-R diff. OS-88 R3C clutch is 26-spline — a standard
RB26 clutch will not fit. Custom crossmember/tunnel. Road speed via
wheel-speed/GPS, not Nissan VSS. Brakes: Endless 6-pot monoblock front
calipers on 355mm two-piece floating rotors — the JDM halo pick.

### 2. Toyota Celica GT-Four ST205
AWD + 4WS graft. Toyota never sold 4WS+AWD together (4WS was the JDM ST183
FWD), so the sheet grafts ST183 dual-mode 4WS onto the ST205 GT-Four:
~550 awhp, custom rear subframe, lock-out switch. ST185-vs-ST205 still open.

### 3. Honda Prelude Si 4WS BA5
The 4WS car: BA5 mechanical rear-steer, H22A ~450 whp sheet. No factory AWD,
and grafting it fights the 4WS rear box. Honest flags: H22 mounts and 4WS
rear boxes are fabrication / OEM-used-only territory.

### 4. Mitsubishi Galant VR-4 E39A
4G63T AWD sedan — Evo's father. Factory AWD + 4WS era car, front-to-back
IRL sourcing with chassis/VIN format and engine stamp.

### 5. Mitsubishi 3000GT VR-4 / GTO Z16A
Twin-turbo V6, AWD, AWS, active aero. The technology flagship of the set.

### 6. Nissan Skyline GT-R BNR32
RB26DETT, ATTESA E-TS. Godzilla. Donor logic for half the set's drivetrain
decisions (OS-88, R200, Super Lock).

### 7. Honda CRX EF8 SiR (1989)
First VTEC car ever sold. B16A first-gen: 1,595cc, 81x77.4, 10.2:1,
160 PS @ 7,600, VTEC at 4,500, redline 8,000 — 100 hp/litre in 1989 in a
~970 kg double-wishbone coupe. NA screamer expansion: B20 VTEC, 250 whp,
9,200 rpm, ~920 kg, real-life Mugen PRO.II widebody (Chargespeed EF8 carbon
spoiler as alternative).

### 8. Nissan Skyline GT-R BNR34
All twelve completion categories decided: square 275/35R18 Yokohama A052s
(staggered would fight ATTESA), no MAF (F-CON V Pro is MAP-based), ATTESA
transfer + front-diff fluids added, exact 8-can driveline fluid order sourced.
11 NISMO wishes equipped incl. Super Coppermix Twin 3002B-RRR47-C.
NISMO buckets / 5-point harnesses / aluminium cage equipped — with the
corrections that RB26 uses a timing belt not chain, and an aluminium cage
is not FIA-legal. Kimi 3D design brief saved.

## The garage
Behemoth Garage (Space, live 2026-12-13): all 8 cars seeded from the build
sheets, 149 parts with exact part numbers, three modes — Garage Game
(equip/unequip, wish priorities, completion %), Build Tracker (VIN/chassis
format, engine stamp, have/ordered/wish, safety flags), Drive the Map
(Huntington Hills, Huntercrest Rd spawn, magenta alleys, WASD + phone
pedals, 50m+ verification, Copy Log / Copy JSON export).
