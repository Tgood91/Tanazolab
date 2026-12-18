# Tanazolab

Tanaz's code vault — ALL code logged in one place.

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
