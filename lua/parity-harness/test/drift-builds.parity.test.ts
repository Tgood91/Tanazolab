// Checks the drift builds in both languages against golden/drift-builds.json, which src/dump-drift-builds.lua wrote.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { driftBuilds } from "../../../calgary-gta/vehicles/drift-builds.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const golden = JSON.parse(read("../golden/drift-builds.json"));

test("drift builds in TypeScript match golden JSON", () => {
  assert.deepStrictEqual(driftBuilds, golden);
});

// Reads the rows as text, so it runs without Lua. The dump script checks the same thing by running the Lua.
test("drift builds in Lua match golden JSON", () => {
  const files = ["silvia-s15-drift", "180sx-rps13-drift", "skyline-er34-drift", "lancer-evo-vi-drift", "cavalier-z24"];
  const rows = files.flatMap((file) => read(`../../../calgary-gta/vehicles/${file}.lua`).match(/^ {2}\{.*\},$/gm) ?? []);
  assert.deepStrictEqual(rows.map((row) => JSON.parse(row.trim().slice(0, -1).replace(/(\w+) = /g, '"$1": '))), golden);
});
