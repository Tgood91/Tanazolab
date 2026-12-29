// Compares the car listings in Lua and TypeScript directly, and checks that everything a build points at exists.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { edgeFade, sampleHeight, surfaceBand } from "../../../calgary-gta/terrain/terrain.ts";
import { nissan180sxDrift } from "../../../calgary-gta/vehicles/180sx-rps13-drift.ts";
import { aftermarketCars } from "../../../calgary-gta/vehicles/aftermarket-cars.ts";
import { behemothRalliart } from "../../../calgary-gta/vehicles/behemoth-ralliart.ts";
import { driftBuilds } from "../../../calgary-gta/vehicles/drift-builds.ts";
import { jdmMarketplace } from "../../../calgary-gta/vehicles/jdm-marketplace.ts";
import { lancerEvoViDrift } from "../../../calgary-gta/vehicles/lancer-evo-vi-drift.ts";
import { cavalierZ24Builds } from "../../../calgary-gta/vehicles/cavalier-z24.ts";
import { silviaS15Drift } from "../../../calgary-gta/vehicles/silvia-s15-drift.ts";
import { skylineEr34Drift } from "../../../calgary-gta/vehicles/skyline-er34-drift.ts";
import { stiNismoBuilds } from "../../../calgary-gta/vehicles/sti-nismo.ts";

const root = new URL("../../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const countKeys = (value: unknown): number =>
  value && typeof value === "object" ? Object.values(value).reduce((sum: number, inner) => sum + 1 + countKeys(inner), 0) : 0;

for (const [file, listings] of [["sti-nismo", stiNismoBuilds], ["behemoth-ralliart", behemothRalliart], ["aftermarket-cars", aftermarketCars], ["silvia-s15-drift", silviaS15Drift], ["skyline-er34-drift", skylineEr34Drift], ["180sx-rps13-drift", nissan180sxDrift], ["lancer-evo-vi-drift", lancerEvoViDrift], ["cavalier-z24", cavalierZ24Builds]] as const) {
  test(`${file}.lua and ${file}.ts hold the same cars`, () => {
    const rows = read(`calgary-gta/vehicles/${file}.lua`).match(/^ {2}\{.*\},$/gm) ?? [];
    const lua = rows.map((row) => JSON.parse(row.trim().slice(0, -1).replace(/(\w+) = /g, '"$1": ')));
    assert.deepStrictEqual(lua, listings);
    // A key written twice keeps only its last value, so the row would parse to fewer keys than it has.
    rows.forEach((row, i) => assert.equal(countKeys(lua[i]), row.match(/\w+ = /g)?.length, `${lua[i].model} repeats a key`));
  });
}

test("every car has its poster and road, builds have a sheet, and no model is listed twice", () => {
  const roads = JSON.parse(read("calgary-gta/map/roads-map.json"));
  const sheets = read("behemoth/STI-NISMO.md");
  const cars = [...behemothRalliart, ...stiNismoBuilds, ...aftermarketCars, ...driftBuilds];
  const models = cars.map((car) => car.model);
  const eight = (list: readonly { model: string; name: string; class: string }[]) =>
    list.filter((car) => car.class === "behemoth").map((car) => [car.model, car.name]);
  assert.deepEqual(eight(behemothRalliart), eight(jdmMarketplace));
  assert.equal(new Set(models).size, models.length);
  for (const build of cars) {
    assert.ok(existsSync(new URL(`calgary-gta/marketplace/images/${build.image}`, root)), build.image);
    assert.ok(roads[build.testRoad], build.testRoad);
    assert.equal(build.available, "price" in build, `${build.model}: only priced builds are available`);
  }
  for (const build of stiNismoBuilds) {
    assert.ok(sheets.includes(`\`${build.model}\``), `${build.model} has no build sheet`);
    assert.ok(build.buildPs > build.powerPs, build.model);
  }
});

test("terrain matches the golden cases in its brief", () => {
  assert.equal(edgeFade(0, 0.5, 0.18), 0);
  assert.equal(edgeFade(0.5, 0.5, 0.18), 1);
  assert.equal(sampleHeight("peakSnow", 1, 0.5, 0.5, 1100), 2000);
  assert.equal(sampleHeight("ridgeGreen", 1, 0, 0.5, 1100), 1100);
  assert.deepEqual([[2500, 0.1], [2500, 0.8], [1500, 0.1], [1045, 0.1]].map(([m, slope]) => surfaceBand(m, slope)), ["snow", "rock", "foothill", "prairie"]);
});
