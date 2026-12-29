-- 180SX Type X drift build, 300 hp (304 PS). powerPs, torqueNm, weightKg, wheelbaseMm and gears are the factory 5-speed car; buildPs is the target, not a dyno figure. No reverse ratio was found.
-- HKS has discontinued the 11004-AN004 turbo kit, so a real one means used or leftover stock. Its A/R comes from a seller.
-- The LSD is Cusco's chart entry for manual SR20DET cars built 91.1-96.11 with the viscous diff. From 96.12 it is LSD 270 L2B.
-- Not in the shop: it has no price, poster or testRoad yet. model becomes the on-chain item id once listed, so settle it before then.
Nissan180sxDrift = {
  { model = "180sx-rps13-drift", name = "Nissan 180SX Type X RPS13 Drift", class = "sports", section = "jdm", maker = "Nissan", year = 1996, chassis = "RPS13", engine = "SR20DET 2.0 turbo I4", drivetrain = "RWD", gearbox = "5-speed", powerPs = 205, torqueNm = 274, buildPs = 304, weightKg = 1220, wheelbaseMm = 2475, gears = { first = 3.321, second = 1.902, third = 1.308, fourth = 1, fifth = 0.759, final = 4.083 }, springsKgMm = { front = 7, rear = 5 }, parts = { turbo = "HKS GT-RS A/R 0.64 11004-AN004", intercooler = "Blitz SE 23102", injectors = "Tomei/DW 550cc 01J-00-05504", coilovers = "HKS Hipermax S 80330-AN026P", lsd = "Cusco Type-RS 2-way LSD 264 L2B", rearUpperLinks = "NISMO 55125-RS580" }, available = false },
}
