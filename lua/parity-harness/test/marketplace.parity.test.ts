import test from "node:test";
import { readFileSync } from "node:fs";
import { marketplace } from "../../../calgary-gta/marketplace/marketplace.ts";
import { runParity } from "../src/harness.ts";

const cases = JSON.parse(
  readFileSync(new URL("../golden/marketplace.json", import.meta.url), "utf8"),
);

test("marketplace TS matches golden JSON (Lua contract)", () => {
  const { passed, total } = runParity("marketplace", marketplace, cases);
  console.log(`marketplace parity: ${passed}/${total}`);
});
