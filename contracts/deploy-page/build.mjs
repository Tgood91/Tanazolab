// Puts the compiled contracts into index.html. Run `forge build` first. `--check` only reports whether it is current.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const page = new URL("./index.html", import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(`../out/${name}.sol/${name}.json`, import.meta.url), "utf8"));
const code = {};
for (const name of ["SilverPricer", "SilverEscrow", "CalgaryMarketplace"]) code[name] = load(name).bytecode.object;
code.setRevenueDepositor = "0x" + load("SilverEscrow").methodIdentifiers["setRevenueDepositor(address)"];
code.build = createHash("sha256").update(JSON.stringify(code)).digest("hex").slice(0, 12);

const before = readFileSync(page, "utf8");
const after = before.replace(/\/\*BYTECODE\*\/.*\/\*END\*\//, `/*BYTECODE*/const CODE = ${JSON.stringify(code)};/*END*/`);
if (process.argv.includes("--check")) {
  if (after !== before) throw new Error("deploy page is out of date: run node deploy-page/build.mjs");
} else writeFileSync(page, after);
console.log("build", code.build);
