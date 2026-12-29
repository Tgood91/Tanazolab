-- Evo VI RS drift build, 380 hp (385 PS). powerPs, torqueNm, weightKg, wheelbaseMm and gears are the factory car; buildPs is the target, not a dyno figure.
-- It is the RS because Cusco's rear LSD does not fit cars with AYC (the GSR). The car is still AWD: a rear-drive conversion is not modelled.
-- Gears follow Japanese catalog data. Wikipedia gives the RS a close-ratio box; owners list it as 2.785, 1.950, 1.444, 1.096, 0.825.
-- HKS has discontinued the 11004-AM003 turbo kit, so a real one means used or leftover stock. Its A/R comes from a seller.
-- Not in the shop: it has no price, poster or testRoad yet. model becomes the on-chain item id once listed, so settle it before then.
LancerEvoViDrift = {
  { model = "lancer-evo-vi-drift", name = "Mitsubishi Lancer Evolution VI RS Drift", class = "sports", section = "jdm", maker = "Mitsubishi", year = 1999, chassis = "CP9A", engine = "4G63 2.0 turbo I4", drivetrain = "AWD", gearbox = "5-speed", powerPs = 280, torqueNm = 373, buildPs = 385, weightKg = 1260, wheelbaseMm = 2510, gears = { first = 2.785, second = 1.95, third = 1.407, fourth = 1.031, fifth = 0.761, reverse = 3.416, final = 4.529 }, springsKgMm = { front = 7, rear = 6 }, parts = { turbo = "HKS GTII 7460R KAI A/R 0.74 11004-AM003", intercooler = "GReddy Spec-LS 12030427", injectors = "DeatschWerks 800cc 18U-08-0800-4", coilovers = "HKS Hipermax S 80300-AM003", lsd = "Cusco Type-RS 2-way rear LSD 141 L2" }, available = false },
}
