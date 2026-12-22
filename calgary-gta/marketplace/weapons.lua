-- Calgary GTA weapon listings, from the weapon cards, with the prices and stats Tanaz set on 2026-12-22 (those override the card art).
-- Keep one listing per line: weapons.parity.test.ts reads this file and compares it to weapons.ts.
-- Damage is HP per hit. A listing without a price stays status = "draft" and cannot be bought.
return {
  { id = "black-draco", name = "Mythical Black Draco 7.62mm", category = "weapons", class = "automatic-rifle", tier = "mythical", vendor = "Calgary Arms", mag = 32, damage = -39, damageVsTeflon = -35, stars = 5, price = 10017, image = "black-draco.jpg", available = true },
  { id = "rpeeg-rocket-launcher", name = "RPEEG Rocket Launcher", category = "weapons", class = "launcher", vendor = "Calgary Arms", mag = 1, damage = -17, damageVsTeflon = -17, ignoresTeflon = true, stars = 5, price = 10017, image = "rpeeg-rocket-launcher.jpg", available = true },
  { id = "winchesstar-300-magnum", name = "Winchesstar 300 Magnum", category = "weapons", class = "hunting-rifle", vendor = "Calgary Arms", mag = 5, damage = -13, damageVsTeflon = -13, ignoresTeflon = true, stars = 4.5, price = 5555, image = "winchesstar-300-magnum.jpg", available = true },
  { id = "carbine-223", name = ".223 Carbine", category = "weapons", class = "carbine", vendor = "Calgary Arms", mag = 21, damage = -12, damageVsTeflon = -10, stars = 4, price = 3333, image = "carbine-223.jpg", available = true },
  { id = "mini-14-tactical", name = ".223 Mini-14 Tactical", category = "weapons", class = "carbine", vendor = "Calgary Arms", mag = 21, damage = -12, damageVsTeflon = -10, stars = 4, weightKg = 3.1, price = 3333, image = "mini-14-tactical.jpg", available = true },
  { id = "mini-14-tactical-wood", name = "Mini-14 Tactical (Wood Stock)", category = "weapons", class = "carbine", vendor = "Calgary Arms", mag = 18, damage = -14, damageVsTeflon = -10, price = 71017, image = "mini-14-tactical-wood.jpg", available = true },
  { id = "mozzburg-300", name = "Mozzburg 300", category = "weapons", class = "shotgun", vendor = "Calgary Arms", mag = 8, damage = -15, damageVsTeflon = -13, stars = 4, price = 2222, image = "mozzburg-300.jpg", available = true },
  { id = "glizzy19", name = "Glizzy19", category = "weapons", class = "pistol", vendor = "Calgary Arms", mag = 18, damage = -10, damageVsTeflon = -8, price = 1111, image = "glizzy19.jpg", available = true },
  { id = "baretta-9mm", name = "Baretta 9mm", category = "weapons", class = "pistol", vendor = "Calgary Arms", mag = 12, damage = -8, damageVsTeflon = -5, price = 777, image = "baretta-9mm.jpg", available = true },
  { id = "mini-14-ammo", name = "Mini-14 Ammo (21 rounds)", category = "ammo", class = "ammo", vendor = "Calgary Arms", ammoFor = "mini-14-tactical", rounds = 21, weightKg = 0.26, price = 420, available = true },
}
