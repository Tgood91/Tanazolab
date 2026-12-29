-- S15 Silvia drift build, 350 hp (355 PS). powerPs, torqueNm, weightKg, wheelbaseMm and gears are the factory 6-speed Spec-R; buildPs is the target, not a dyno figure.
-- Not in the shop: it has no price, poster or testRoad yet. model becomes the on-chain item id once listed, so settle it before then.
-- The LSD is Cusco's chart entry for the manual SR20DET car with the helical diff.
SilviaS15Drift = {
  { model = "silvia-s15-drift", name = "Nissan Silvia Spec-R S15 Drift", class = "sports", section = "jdm", maker = "Nissan", year = 1999, chassis = "S15", engine = "SR20DET 2.0 turbo I4", drivetrain = "RWD", gearbox = "6-speed", powerPs = 250, torqueNm = 275, buildPs = 355, weightKg = 1240, wheelbaseMm = 2525, gears = { first = 3.626, second = 2.2, third = 1.541, fourth = 1.213, fifth = 1, sixth = 0.767, reverse = 3.437, final = 3.692 }, springsKgMm = { front = 8, rear = 6 }, parts = { turbo = "HKS GTIII-RS A/R 0.60 11004-AN016", intercooler = "HKS S Type 13001-AN012", injectors = "Tomei/DW 550cc 01J-00-05504", coilovers = "HKS Hipermax D 80015-AN103", lsd = "Cusco Type-RS 2-way LSD 271 L2B" }, available = false },
}
