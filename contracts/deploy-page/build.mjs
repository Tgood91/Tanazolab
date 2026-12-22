// Puts the compiled contracts into the pages. Run `forge build` first. `--check` only reports whether they are current.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(`../out/${name}.sol/${name}.json`, import.meta.url), "utf8"));
const selector = (name, signature) => "0x" + load(name).methodIdentifiers[signature];

function build(file, contracts, selectors) {
  const page = new URL(file, import.meta.url);
  const code = {};
  for (const name of contracts) code[name] = load(name).bytecode.object;
  Object.assign(code, selectors);
  code.build = createHash("sha256").update(JSON.stringify(code)).digest("hex").slice(0, 12);

  const before = readFileSync(page, "utf8");
  const after = before.replace(/\/\*BYTECODE\*\/.*\/\*END\*\//, `/*BYTECODE*/const CODE = ${JSON.stringify(code)};/*END*/`);
  if (process.argv.includes("--check")) {
    if (after !== before) throw new Error(`${file} is out of date: run node deploy-page/build.mjs`);
  } else writeFileSync(page, after);
  console.log(file, "build", code.build);
}

build("./index.html", ["SilverPricer", "SilverEscrow", "CalgaryMarketplace"], {
  setRevenueDepositor: selector("SilverEscrow", "setRevenueDepositor(address)"),
  setPaused: selector("SilverEscrow", "setPaused(bool)"),
});
// The mainnet page is the same page with one switch flipped, so the two cannot drift apart.
const main = new URL("./mainnet.html", import.meta.url);
const flipped = readFileSync(new URL("./index.html", import.meta.url), "utf8").replace("const MAINNET = false;", "const MAINNET = true;");
if (process.argv.includes("--check")) {
  if (readFileSync(main, "utf8") !== flipped) throw new Error("mainnet.html is out of date: run node deploy-page/build.mjs");
} else writeFileSync(main, flipped);
build("./catalog.html", ["ProductCatalog"], {
  owner: selector("CalgaryMarketplace", "owner()"),
  completeOwnershipHandover: selector("CalgaryMarketplace", "completeOwnershipHandover(address)"),
});
