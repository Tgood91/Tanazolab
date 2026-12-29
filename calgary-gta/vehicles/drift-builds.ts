// The S15, 180SX, ER34, Evo VI and Cavalier builds as one list, in the order of lua/parity-harness/golden/drift-builds.json.
import { nissan180sxDrift } from "./180sx-rps13-drift.ts";
import { cavalierZ24Builds } from "./cavalier-z24.ts";
import { lancerEvoViDrift } from "./lancer-evo-vi-drift.ts";
import { silviaS15Drift } from "./silvia-s15-drift.ts";
import { skylineEr34Drift } from "./skyline-er34-drift.ts";

export const driftBuilds = [...silviaS15Drift, ...nissan180sxDrift, ...skylineEr34Drift, ...lancerEvoViDrift, ...cavalierZ24Builds];
