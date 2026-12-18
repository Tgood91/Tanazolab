import test from "node:test";
import { readFileSync } from "node:fs";
import { economy } from "../src/economy.ts";
import { runParity } from "../src/harness.ts";

const cases = JSON.parse(
  readFileSync(new URL("../golden/economy.json", import.meta.url), "utf8"),
);

test("economy TS matches golden JSON (Lua contract)", () => {
  const { passed, total } = runParity("economy", economy, cases);
  console.log(`economy parity: ${passed}/${total}`);
});
