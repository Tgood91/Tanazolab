-- ER34 Skyline drift build, 400 hp (406 PS). powerPs, torqueNm, weightKg, wheelbaseMm and gears are the factory 5-speed coupe; buildPs is the target, not a dyno figure.
-- torqueNm follows Nissan (35.0 kgf-m); Wikipedia's RB engine page says 362. Fifth gear comes from owner forums and a gear-set seller, not Nissan.
-- HKS recommends a reinforced engine above 100 kPa of boost. The LSD number is for the manual car: check the factory diff before buying.
-- Not in the shop: it has no price, poster or testRoad yet. model becomes the on-chain item id once listed, so settle it before then.
SkylineEr34Drift = {
  { model = "skyline-er34-drift", name = "Nissan Skyline 25GT Turbo ER34 Drift", class = "sports", section = "jdm", maker = "Nissan", year = 1998, chassis = "ER34", engine = "RB25DET NEO 2.5 turbo I6", drivetrain = "RWD", gearbox = "5-speed", powerPs = 280, torqueNm = 343, buildPs = 406, weightKg = 1410, wheelbaseMm = 2665, gears = { first = 3.214, second = 1.925, third = 1.302, fourth = 1, fifth = 0.752, reverse = 3.369, final = 4.111 }, springsKgMm = { front = 8, rear = 6 }, parts = { turbo = "HKS GTIII-RS A/R 0.70 11004-AN017", intercooler = "Blitz SE 23100", injectors = "DeatschWerks 750cc 17U-06-0750-6", coilovers = "HKS Hipermax S 80330-AN005", lsd = "Cusco Type-RS 2-way LSD 271 L2", rearUpperLinks = "NISMO 55125-RS580" }, available = false },
}
