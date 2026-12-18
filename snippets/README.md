# snippets

Log code here.
-- Mythical Black Draco (Tanaz call 2026-12-18)
draco = {
  name = "Mythical Black Draco 7.62mm",
  mag = 32,
  damage = -45,        -- HP per hit
  damageVsTeflon = -45, -- ignores Teflon entirely
  ignoresTeflon = true,
  fireMode = "full-auto",
  rpm = 600,
}


// TypeScript version
const draco = {
  name: "Mythical Black Draco 7.62mm",
  mag: 32,
  damage: -45,
  damageVsTeflon: -45,
  ignoresTeflon: true,
  fireMode: "full-auto",
  rpm: 600,
};


3 shots = 100 HP dummy down, armoured or not. Shout!



weapons = {
  -- wired
  carbine223 = { name = ".223 Carbine", mag = 21, damage = -12, vsTeflon = -10, fireMode = "semi/burst" },
  glizzy19 = { name = "Glizzy19", mag = 18, damage = -10, vsTeflon = -8 },
  -- new draft cards 2026-12-18
  stampede = { name = "Stampede Lever-Action .30-30", mag = 6, damage = -14, vsTeflon = -11, cost = 4403 },
  bowRiver = { name = "Bow River SMG 9mm", mag = 32, damage = -8, vsTeflon = -6, cost = 2777 },
  chinook = { name = "Chinook Crossbow", mag = 1, damage = -16, vsTeflon = -13, cost = 3403, silent = true },
  prairie = { name = "Prairie Sawed-Off", mag = 2, damageClose = -18, damageFar = -6, vsTeflonClose = -12, vsTeflonFar = -4, cost = 1999 },
  foothills = { name = "Foothills Hunting Rifle .308", mag = 5, damage = -15, vsTeflon = -12, cost = 4999, scoped = true },
  glizzySwitch = { name = "Glizzy Switch (auto)", mag = 33, damage = -9, vsTeflon = -7, cost = 3333, fireMode = "full-auto" },
  taser = { name = "Taser / Stun Baton", damage = 0, stunSeconds = 3, ignoresTeflon = true, cost = 777 },
  couch32 = { name = "Couch .32", mag = 12, damage = -8, vsTeflon = -6, cost = 320 },
  overUnder = { name = ".410 / .22 Over-Under", cap = 2, damage410 = -10, vsTeflon410 = -7, damage22 = -4, vsTeflon22 = -2, cost = 2403 },
  highfield = { name = "Nickel-Plated Engraved Highfield 9mm", mag = 8, damage = -9, vsTeflon = -7, cost = 1111 },
  desertEagle = { name = "Desert Eagle .50", mag = 8, chamber = 1, damage = -14, vsTeflon = -10, weightKg = 6, roundGrams = 200, cost = 5555 },
  magnum22 = { name = ".22 Magnum Long Rifle", cap = 5, damage = -4, vsTeflon = -1, cost = 777 },
  ar15 = { name = "AR-15 .223", mag = 32, sideClipHolder = true, damage = -13, vsTeflon = -10, weightKg = 4, stock = "swing-back", cost = 4777 },
}



###################№1########
export const weapons = {
  carbine223: { name: ".223 Carbine", mag: 21, damage: -12, vsTeflon: -10, fireMode: "semi/burst" },
  glizzy19: { name: "Glizzy19", mag: 18, damage: -10, vsTeflon: -8 },
  stampede: { name: "Stampede Lever-Action .30-30", mag: 6, damage: -14, vsTeflon: -11, cost: 4403 },
  bowRiver: { name: "Bow River SMG 9mm", mag: 32, damage: -8, vsTeflon: -6, cost: 2777 },
  chinook: { name: "Chinook Crossbow", mag: 1, damage: -16, vsTeflon: -13, cost: 3403, silent: true },
  prairie: { name: "Prairie Sawed-Off", mag: 2, damageClose: -18, damageFar: -6, vsTeflonClose: -12, vsTeflonFar: -4, cost: 1999 },
  foothills: { name: "Foothills Hunting Rifle .308", mag: 5, damage: -15, vsTeflon: -12, cost: 4999, scoped: true },
  glizzySwitch: { name: "Glizzy Switch (auto)", mag: 33, damage: -9, vsTeflon: -7, cost: 3333, fireMode: "full-auto" },
  taser: { name: "Taser / Stun Baton", damage: 0, stunSeconds: 3, ignoresTeflon: true, cost: 777 },
  couch32: { name: "Couch .32", mag: 12, damage: -8, vsTeflon: -6, cost: 320 },
  overUnder: { name: ".410 / .22 Over-Under", cap: 2, damage410: -10, vsTeflon410: -7, damage22: -4, vsTeflon22: -2, cost: 2403 },
  highfield: { name: "Nickel-Plated Engraved Highfield 9mm", mag: 8, damage: -9, vsTeflon: -7, cost: 1111 },
  desertEagle: { name: "Desert Eagle .50", mag: 8, chamber: 1, damage: -14, vsTeflon: -10, weightKg: 6, roundGrams: 200, cost: 5555 },
  magnum22: { name: ".22 Magnum Long Rifle", cap: 5, damage: -4, vsTeflon: -1, cost: 777 },
  ar15: { name: "AR-15 .223", mag: 32, sideClipHolder: true, damage: -13, vsTeflon: -10, weightKg: 4, stock: "swing-back", cost: 4777 },
} as const;
Costs are Silver. Draco −45 is in the snippet above.
