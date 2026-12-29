# JSON Parity Harness — Lua <-> TypeScript

Pipeline: Lua first -> freeze behaviour as golden JSON -> port to TS -> verify TS against JSON (and vice versa) -> Tanaz audits the contract + diffs last.

## Rules
- Golden JSON is the contract. Neither language owns it.
- Never edit both sides to make a test pass. If outputs differ, one side is wrong.
- Regenerate golden JSON only when behaviour intentionally changes, and say why in the commit.
- Natives live in one adapter file only. Core logic is pure.

## Layout
- `src/economy.lua` — Lua source of truth (next module: economy)
- `src/economy.ts` — TS port, pure functions
- `../calgary-gta/marketplace/marketplace.lua` and `marketplace.ts` — pure marketplace catalog and quote logic
- `src/harness.ts` — generic runner: feeds golden inputs, diffs outputs
- `golden/economy.json` — frozen input/expected pairs
- `golden/marketplace.json` — marketplace behavior contract
- `golden/drift-builds.json` — the six drift and Cavalier builds, written by `src/dump-drift-builds.lua`
- `test/economy.parity.test.ts` — run: `node --test test/economy.parity.test.ts`
- `test/marketplace.parity.test.ts` — run: `node --test test/marketplace.parity.test.ts`
- `test/drift-builds.parity.test.ts` — run: `node --test test/drift-builds.parity.test.ts`; checks the Lua and TypeScript builds against the golden
- `src/run-lua.lua` — Lua-side runner for when lua/FiveM is available; prints JSON to compare against golden

## Adding a module
1. Write `<module>.lua`, pure logic only.
2. Hand-write or generate `golden/<module>.json` cases (include edge cases: 0, negative, huge).
3. Port to `<module>.ts`.
4. Add a parity test using `runParity`.
5. Audit: read Lua, TS, golden, diff. Ship only on green.
