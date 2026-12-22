// Compares weapons.lua with weapons.ts directly, so the check needs no Lua install.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { weaponListings } from "../../../calgary-gta/marketplace/weapons.ts";

const market = new URL("../../../calgary-gta/marketplace/", import.meta.url);

test("weapons.lua and weapons.ts hold the same listings", () => {
  const rows = readFileSync(new URL("weapons.lua", market), "utf8").match(/^ {2}\{.*\},$/gm) ?? [];
  const lua = rows.map((row) => JSON.parse(row.trim().slice(0, -1).replace(/(\w+) = /g, '"$1": ')));
  assert.deepStrictEqual(lua, weaponListings);
});

test("listings are complete enough to sell", () => {
  for (const item of weaponListings) {
    assert.equal(item.available, item.price !== undefined, `${item.id}: only priced listings are available`);
    if (item.image) assert.ok(existsSync(new URL(`images/${item.image}`, market)), item.image);
    if (item.ammoFor) assert.ok(weaponListings.some((other) => other.id === item.ammoFor), item.ammoFor);
  }
});
