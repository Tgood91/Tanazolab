// Compares sti-nismo.lua with sti-nismo.ts directly, and checks that everything a build points at exists.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { edgeFade, sampleHeight, surfaceBand } from "../../../calgary-gta/terrain/terrain.ts";
import { jdmMarketplace } from "../../../calgary-gta/vehicles/jdm-marketplace.ts";
import { stiNismoBuilds } from "../../../calgary-gta/vehicles/sti-nismo.ts";

const root = new URL("../../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

test("sti-nismo.lua and sti-nismo.ts hold the same builds", () => {
  const rows = read("calgary-gta/vehicles/sti-nismo.lua").match(/^ {2}\{.*\},$/gm) ?? [];
  const lua = rows.map((row) => JSON.parse(row.trim().slice(0, -1).replace(/(\w+) = /g, '"$1": ')));
  assert.deepStrictEqual(lua, stiNismoBuilds);
});

test("every build has its poster, road and build sheet, and no model is listed twice", () => {
  const roads = JSON.parse(read("calgary-gta/map/roads-map.json"));
  const sheets = read("behemoth/STI-NISMO.md");
  const models = [...stiNismoBuilds, ...jdmMarketplace].map((car) => car.model);
  assert.equal(new Set(models).size, models.length);
  for (const build of stiNismoBuilds) {
    assert.ok(existsSync(new URL(`calgary-gta/marketplace/images/${build.image}`, root)), build.image);
    assert.ok(roads[build.testRoad], build.testRoad);
    assert.ok(sheets.includes(`\`${build.model}\``), `${build.model} has no build sheet`);
    assert.ok(build.buildPs > build.powerPs, build.model);
    assert.equal(build.available, "price" in build, `${build.model}: only priced builds are available`);
  }
});

test("terrain matches the golden cases in its brief", () => {
  assert.equal(edgeFade(0, 0.5, 0.18), 0);
  assert.equal(edgeFade(0.5, 0.5, 0.18), 1);
  assert.equal(sampleHeight("peakSnow", 1, 0.5, 0.5, 1100), 2000);
  assert.equal(sampleHeight("ridgeGreen", 1, 0, 0.5, 1100), 1100);
  assert.deepEqual([[2500, 0.1], [2500, 0.8], [1500, 0.1], [1045, 0.1]].map(([m, slope]) => surfaceBand(m, slope)), ["snow", "rock", "foothill", "prairie"]);
});
