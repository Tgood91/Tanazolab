// draw-cars.ts — draws the car posters as SVG: node calgary-gta/marketplace/art/draw-cars.ts
// Mountains come from the terrain heightmaps, the street sign from each build's testRoad. No stats in the art.
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { sampleHeight, type InstanceId } from "../../terrain/terrain.ts";
import { aftermarketCars } from "../../vehicles/aftermarket-cars.ts";
import { behemothRalliart } from "../../vehicles/behemoth-ralliart.ts";
import { stiNismoBuilds } from "../../vehicles/sti-nismo.ts";
import { box, dot, flat, INK, line, poster, shape } from "./kit.ts";
import { profiles, realisticPoster } from "./realistic.ts";

const cars = [...stiNismoBuilds, ...behemothRalliart, ...aftermarketCars];
type Model = (typeof cars)[number]["model"];
type Point = [x: number, y: number, radius?: number];
type Wing = "low" | "tall" | "gt" | "roof";
/** Side view in mm: x runs from the nose, y up from the road. Rounded, for proportion only. */
type Body = {
  length: number; height: number; wheelbase: number; nose: number; hood: number; cowl: [number, number];
  roof: [number, number]; deck: [number, number]; doors: 2 | 4; hatch?: boolean; lamp: "slim" | "tall" | "swept"; tail: "round" | "block";
};
type Look = { body: Body; paint: string; light: string; dark: string; wheel: string; spokes: number; wing?: Wing; stripe?: string; flares?: boolean; hoodPaint?: string; scoop?: boolean; slashes?: boolean; sky: number };

const legacy: Body = { length: 4510, height: 1395, wheelbase: 2580, nose: 900, hood: 700, cowl: [1360, 930], roof: [1990, 3080], deck: [3750, 1000], doors: 4, lamp: "slim", tail: "block" };
const gc8: Body = { length: 4350, height: 1405, wheelbase: 2520, nose: 850, hood: 700, cowl: [1290, 930], roof: [1900, 2950], deck: [3600, 1010], doors: 4, lamp: "slim", tail: "block" };
const gdb: Body = { length: 4415, height: 1430, wheelbase: 2535, nose: 880, hood: 740, cowl: [1280, 960], roof: [1930, 3000], deck: [3680, 1060], doors: 4, lamp: "tall", tail: "block" };
const gvb: Body = { length: 4580, height: 1465, wheelbase: 2625, nose: 930, hood: 770, cowl: [1300, 990], roof: [2010, 3120], deck: [3860, 1100], doors: 4, lamp: "swept", tail: "block" };
const vab: Body = { length: 4635, height: 1470, wheelbase: 2650, nose: 940, hood: 770, cowl: [1260, 1000], roof: [2020, 3170], deck: [3920, 1110], doors: 4, lamp: "swept", tail: "block" };
const grb: Body = { length: 4415, height: 1465, wheelbase: 2620, nose: 930, hood: 770, cowl: [1300, 990], roof: [2010, 3420], deck: [4180, 1060], doors: 4, hatch: true, lamp: "swept", tail: "block" };
const r32: Body = { length: 4545, height: 1340, wheelbase: 2615, nose: 880, hood: 690, cowl: [1500, 910], roof: [2160, 2980], deck: [3740, 980], doors: 2, lamp: "slim", tail: "round" };
const r33: Body = { ...r32, length: 4675, height: 1360, wheelbase: 2720, nose: 900, cowl: [1520, 920], roof: [2200, 3070], deck: [3880, 1000] };
const r34: Body = { ...r32, length: 4600, height: 1360, wheelbase: 2665, hood: 730, cowl: [1530, 940], roof: [2160, 3010], deck: [3780, 1030], lamp: "tall" };
const s14: Body = { length: 4500, height: 1295, wheelbase: 2525, nose: 920, hood: 660, cowl: [1500, 890], roof: [2130, 2850], deck: [3680, 960], doors: 2, lamp: "slim", tail: "block" };
const z33: Body = { length: 4420, height: 1305, wheelbase: 2650, nose: 830, hood: 700, cowl: [1370, 940], roof: [2110, 2620], deck: [3960, 960], doors: 2, lamp: "tall", tail: "block" };
const z34: Body = { length: 4330, height: 1315, wheelbase: 2550, nose: 840, hood: 710, cowl: [1310, 950], roof: [2040, 2560], deck: [3870, 980], doors: 2, lamp: "swept", tail: "block" };
const r35: Body = { length: 4690, height: 1370, wheelbase: 2780, nose: 950, hood: 750, cowl: [1430, 960], roof: [2150, 2950], deck: [4000, 1060], doors: 2, lamp: "swept", tail: "round" };
const s13: Body = { length: 4470, height: 1290, wheelbase: 2475, nose: 930, hood: 650, cowl: [1470, 880], roof: [2100, 2790], deck: [3640, 950], doors: 2, lamp: "slim", tail: "block" };
const st205: Body = { length: 4420, height: 1305, wheelbase: 2535, nose: 950, hood: 680, cowl: [1440, 900], roof: [2090, 2750], deck: [3850, 990], doors: 2, lamp: "tall", tail: "block" };
const ba5: Body = { length: 4510, height: 1295, wheelbase: 2565, nose: 910, hood: 660, cowl: [1420, 880], roof: [2050, 2930], deck: [3690, 950], doors: 2, lamp: "slim", tail: "block" };
const e39: Body = { length: 4560, height: 1440, wheelbase: 2600, nose: 900, hood: 740, cowl: [1330, 960], roof: [1950, 3080], deck: [3730, 1040], doors: 4, lamp: "slim", tail: "block" };
const gto: Body = { length: 4555, height: 1285, wheelbase: 2470, nose: 1010, hood: 670, cowl: [1530, 890], roof: [2180, 2800], deck: [3960, 980], doors: 2, lamp: "slim", tail: "block" };
const ef8: Body = { length: 3800, height: 1270, wheelbase: 2300, nose: 790, hood: 670, cowl: [1200, 890], roof: [1810, 2480], deck: [3580, 960], doors: 2, hatch: true, lamp: "slim", tail: "block" };
const cz4: Body = { length: 4495, height: 1480, wheelbase: 2650, nose: 900, hood: 790, cowl: [1260, 1010], roof: [1970, 3080], deck: [3820, 1110], doors: 4, lamp: "swept", tail: "block" };
const d33: Body = { length: 4380, height: 1265, wheelbase: 2510, nose: 950, hood: 650, cowl: [1430, 870], roof: [2070, 2650], deck: [3830, 960], doors: 2, lamp: "swept", tail: "block" };
const fd3s: Body = { length: 4285, height: 1230, wheelbase: 2425, nose: 910, hood: 580, cowl: [1420, 840], roof: [2080, 2620], deck: [3620, 940], doors: 2, lamp: "slim", tail: "round" };
const e30: Body = { length: 4325, height: 1380, wheelbase: 2570, nose: 750, hood: 740, cowl: [1420, 930], roof: [1950, 2950], deck: [3550, 960], doors: 2, lamp: "tall", tail: "block" };
const r170: Body = { length: 4010, height: 1280, wheelbase: 2400, nose: 790, hood: 720, cowl: [1500, 930], roof: [2020, 2550], deck: [3100, 980], doors: 2, lamp: "swept", tail: "block" };
const ln65: Body = { length: 4700, height: 1790, wheelbase: 2840, nose: 740, hood: 1020, cowl: [1280, 1140], roof: [1720, 2500], deck: [2680, 1140], doors: 2, lamp: "tall", tail: "block" };
const s130: Body = { length: 4420, height: 1295, wheelbase: 2320, nose: 950, hood: 660, cowl: [1620, 900], roof: [2280, 2900], deck: [3950, 950], doors: 2, lamp: "tall", tail: "block" };
const se3p: Body = { length: 4435, height: 1340, wheelbase: 2700, nose: 830, hood: 680, cowl: [1380, 920], roof: [2080, 2850], deck: [3780, 1000], doors: 4, lamp: "swept", tail: "round" };

const blue = { paint: "#1f4fa8", light: "#5f92e6", dark: "#12306c" };
const white = { paint: "#e9ecea", light: "#ffffff", dark: "#aab4b8" };
const silver = { paint: "#a9b3ba", light: "#e4eaed", dark: "#6c7880" };
const black = { paint: "#2b2f37", light: "#626b78", dark: "#171a20" };
const gunmetal = { paint: "#59626d", light: "#929daa", dark: "#363d46" };
const gold = "#d9a53a", grey = "#8d98a1", bronze = "#8a6238", red = "#d2353a";

const looks: Record<Model, Look> = {
  "legacy-rs-ra-bc5": { body: legacy, ...white, wheel: grey, spokes: 5, wing: "low", sky: 0 },
  "skyline-nismo-bnr32": { body: r32, ...gunmetal, wheel: grey, spokes: 5, wing: "tall", flares: true, sky: 1 },
  "impreza-sti-gc8": { body: gc8, ...blue, wheel: gold, spokes: 6, wing: "low", sky: 2 },
  "silvia-270r-s14": { body: s14, ...black, wheel: grey, spokes: 5, wing: "tall", stripe: red, sky: 3 },
  "skyline-400r-bcnr33": { body: r33, paint: "#e8b91c", light: "#ffe272", dark: "#a67b0c", wheel: grey, spokes: 6, wing: "tall", flares: true, stripe: red, sky: 4 },
  "impreza-22b-gc8": { body: { ...gc8, doors: 2 }, ...blue, wheel: gold, spokes: 10, wing: "tall", flares: true, sky: 5 },
  "impreza-s201-gc8": { body: gc8, ...silver, wheel: "#e9ecea", spokes: 10, wing: "gt", sky: 1 },
  "impreza-s202-gdb": { body: gdb, paint: "#d8c33a", light: "#fff08a", dark: "#93811b", wheel: gold, spokes: 6, wing: "gt", sky: 0 },
  "impreza-s203-gdb": { body: gdb, ...gunmetal, wheel: grey, spokes: 10, wing: "low", sky: 2 },
  "impreza-s204-gdb": { body: gdb, ...blue, wheel: grey, spokes: 10, wing: "low", sky: 3 },
  "skyline-ztune-bnr34": { body: r34, ...silver, wheel: "#3a4048", spokes: 6, wing: "gt", flares: true, sky: 4 },
  "fairlady-380rs-z33": { body: z33, ...white, wheel: "#3a4048", spokes: 5, wing: "tall", stripe: red, sky: 5 },
  "impreza-r205-grb": { body: grb, ...blue, wheel: "#3a4048", spokes: 5, wing: "roof", flares: true, sky: 0 },
  "impreza-s206-gvb": { body: gvb, ...white, wheel: "#3a4048", spokes: 10, wing: "gt", flares: true, sky: 1 },
  "fairlady-nismo-z34": { body: z34, paint: "#b8252c", light: "#f06a62", dark: "#74131a", wheel: grey, spokes: 5, wing: "tall", flares: true, sky: 2 },
  "gtr-nismo-r35": { body: r35, ...white, wheel: "#3a4048", spokes: 6, wing: "gt", flares: true, stripe: red, sky: 3 },
  "wrx-s207-vab": { body: vab, paint: "#e3b51d", light: "#ffe272", dark: "#9a740b", wheel: "#3a4048", spokes: 10, wing: "low", flares: true, sky: 4 },
  "wrx-s208-vab": { body: vab, ...gunmetal, wheel: grey, spokes: 10, wing: "gt", flares: true, sky: 5 },
  "wrx-ej20-final-vab": { body: vab, ...blue, wheel: gold, spokes: 10, wing: "tall", flares: true, stripe: red, sky: 0 },
  "gtr-nismo-se-r35": { body: r35, paint: "#747c82", light: "#a9b1b6", dark: "#4a5156", wheel: "#23272d", spokes: 6, wing: "gt", flares: true, stripe: red, hoodPaint: "#2b2f37", sky: 1 },
  "silvia-s13": { body: s13, paint: "#2f8f86", light: "#7fd0c4", dark: "#1a5b56", wheel: "#e9ecea", spokes: 5, wing: "low", sky: 3 },
  "celica-st205": { body: st205, ...white, wheel: grey, spokes: 6, wing: "tall", scoop: true, sky: 2 },
  "prelude-ba5": { body: ba5, paint: "#b8252c", light: "#f06a62", dark: "#74131a", wheel: grey, spokes: 10, wing: "low", sky: 0 },
  "galant-vr4": { body: e39, paint: "#3b5a48", light: "#7ea08b", dark: "#22382c", wheel: grey, spokes: 5, wing: "low", sky: 5 },
  "3000gt-vr4": { body: gto, paint: "#c4262e", light: "#ff7a6e", dark: "#7c131b", wheel: grey, spokes: 5, wing: "tall", sky: 4 },
  "skyline-bnr32": { body: r32, ...black, wheel: bronze, spokes: 6, wing: "tall", flares: true, sky: 1 },
  "crx-ef8": { body: ef8, paint: "#e3b51d", light: "#ffe272", dark: "#9a740b", wheel: "#e9ecea", spokes: 5, wing: "roof", flares: true, sky: 2 },
  "skyline-bnr34": { body: r34, ...blue, wheel: bronze, spokes: 6, wing: "tall", flares: true, sky: 5 },
  "lancer-evo-x-ralliart": { body: cz4, ...white, wheel: "#3a4048", spokes: 10, wing: "gt", flares: true, hoodPaint: "#2b2f37", slashes: true, sky: 1 },
  "eclipse-gsx-d33a": { body: d33, paint: "#6fae2e", light: "#b6e670", dark: "#3f6a17", wheel: "#e9ecea", spokes: 5, wing: "tall", sky: 4 },
  "rx7-fd3s": { body: fd3s, paint: "#b8252c", light: "#f06a62", dark: "#74131a", wheel: grey, spokes: 5, wing: "low", sky: 5 },
  "bmw-e30-m50": { body: e30, paint: "#2b3f73", light: "#6f8acb", dark: "#182547", wheel: grey, spokes: 10, sky: 2 },
  "mercedes-r170": { body: r170, ...silver, wheel: grey, spokes: 5, sky: 4 },
  "toyota-hilux": { body: ln65, ...white, wheel: "#e9ecea", spokes: 8, flares: true, sky: 1 },
  "nissan-280sx": { body: s130, paint: "#8a5a2b", light: "#c9935a", dark: "#573616", wheel: grey, spokes: 5, sky: 0 },
  "mazda-rx8-13b-msp": { body: se3p, paint: "#c4262e", light: "#ff7a6e", dark: "#7c131b", wheel: "#3a4048", spokes: 5, wing: "low", sky: 3 },
};

// sky, glow, mountains back to front, road, lit
const skies: [string, string, string, string, string, string][] = [
  ["#6fb4c9", "#f3efd6", "#8fb6c2", "#33606d", "#2b3236", "#fff3c4"],
  ["#e0815a", "#ffd9a0", "#c9765f", "#5e2b38", "#2c2028", "#ffe7a8"],
  ["#6f8f6a", "#e9efc4", "#93ab86", "#2f4d3a", "#252d28", "#fff0a0"],
  ["#c65d78", "#ffc9a8", "#b0607a", "#4a2142", "#271c2a", "#ffe3a0"],
  ["#2f4c8c", "#8fd0e8", "#4c74ad", "#15244e", "#141a28", "#ffe07a"],
  ["#dba545", "#fff0b4", "#c49150", "#5f3a1c", "#2c241c", "#fff6cf"],
];

/** Reads a 16-bit greyscale PNG into 0..1 heights. Only what the two terrain maps need. */
function readHeights(file: string): { size: number; at: (u: number, v: number) => number } {
  const png = readFileSync(new URL(`../../terrain/${file}`, import.meta.url));
  const size = png.readUInt32BE(16);
  if (png.readUInt32BE(20) !== size || png[24] !== 16 || png[25] !== 0 || png[28] !== 0) throw new Error(`${file}: expected a square 16-bit greyscale PNG`);
  const data: Buffer[] = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(data)), stride = size * 2, out = Buffer.alloc(size * stride);
  for (let y = 0; y < size; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      const a = x > 1 ? out[i - 2] : 0, b = y ? out[i - stride] : 0, c = x > 1 && y ? out[i - stride - 2] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      const guess = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
      out[i] = raw[y * (stride + 1) + 1 + x] + guess;
    }
  }
  const cell = (n: number) => Math.min(size - 1, Math.floor(n * size));
  return { size, at: (u, v) => out.readUInt16BE((cell(v) * size + cell(u)) * 2) / 65535 };
}
const maps: Record<InstanceId, ReturnType<typeof readHeights>> = {
  peakSnow: readHeights("peak-snow-height.png"), ridgeGreen: readHeights("ridge-green-height.png"),
};

const mix = (a: string, b: string, t: number) => "#" + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

/** The heightmap seen side-on, as slices from far to near. `turn` picks which side we look from. */
function range(id: InstanceId, turn: number, x0: number, x1: number, base: number, scale: number, far: string, near: string, snow?: string): string {
  const slices = 7, steps = 110;
  let out = "";
  for (let s = 0; s < slices; s++) {
    const tops = Array.from({ length: steps + 1 }, (_, i) => {
      let top = 0;
      for (let k = 0; k < 12; k++) { // the tallest ground inside this slice hides the rest of it
        const u = i / steps, v = (s + k / 12) / slices;
        const [a, b] = [[u, v], [v, 1 - u], [1 - u, 1 - v], [1 - v, u]][turn % 4];
        top = Math.max(top, sampleHeight(id, maps[id].at(a, b), a, b, 0));
      }
      return [x0 + ((x1 - x0) * i) / steps, base + s * 5 - top * scale];
    });
    const ridge = tops.map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(1)}`).join("L");
    out += flat(`M${x0} 520L${ridge}L${x1} 520z`, mix(far, near, s / (slices - 1)));
    if (snow && s < 5) out += `<path d="M${ridge}" fill="none" stroke="${snow}" stroke-width="${5 - s * 0.7}" stroke-linejoin="round" opacity="${0.95 - s * 0.16}"/>`;
  }
  return out;
}

function streetSign(road: string): string {
  const label = road.toUpperCase(), width = label.length * 15 + 44;
  return flat("M62 150h9v352h-9z", "#8b969d") + shape(box(40, 112, width, 46, 6), "#1d6b4b", 4)
    + `<text x="${40 + width / 2}" y="144" text-anchor="middle" font-family="Barlow, Roboto, Arial, sans-serif" font-weight="700" font-size="24" textLength="${width - 40}" fill="#ffffff">${label}</text>`;
}

function backdrop(look: Look, turn: number, road: string): string {
  const [sky, glow, far, near, ground, lit] = skies[look.sky];
  return `<rect width="1200" height="675" fill="${sky}"/>` + flat("M0 470Q600 10 1200 470V675H0z", glow)
    + flat("M0 0h1200v250Q600-90 0 250z", mix(sky, INK, 0.45)) + `<path d="M0 0h1200v190Q600-110 0 190z" fill="url(#dots)"/>`
    + range("peakSnow", turn, -120, 1320, 430, 0.42, mix(far, glow, 0.35), far, "#fbf9f2")
    + range("ridgeGreen", turn + 1, -200, 1400, 482, 0.3, mix(far, near, 0.45), near)
    + flat("M0 500h1200v175H0z", ground) + flat("M0 500h1200v10H0z", mix(ground, lit, 0.35))
    + Array.from({ length: 7 }, (_, i) => flat(`M${i * 190 - 40} 628h104l-10 12h-104z`, "#d9ad3c")).join("")
    // Shadow on the road, drawn here so the sticker outline does not trace it.
    + `<ellipse cx="606" cy="${ROAD}" rx="${((look.body.length / 2) * SCALE + 14).toFixed(0)}" ry="13" fill="#07090c" opacity=".75"/>`
    + streetSign(road);
}

const SCALE = 0.205, ROAD = 575;
/** Closed outline through the points, with each corner rounded off by its radius (mm). */
function outline(points: Point[], X: (n: number) => number, Y: (n: number) => number): string {
  return points.map(([x, y, radius = 0], i) => {
    const toward = ([px, py]: Point) => {
      const reach = Math.hypot(px - x, py - y), t = Math.min(radius, reach / 2) / reach;
      return `${X(x + (px - x) * t).toFixed(1)} ${Y(y + (py - y) * t).toFixed(1)}`;
    };
    const before = points[(i + points.length - 1) % points.length], after = points[(i + 1) % points.length];
    return `${i ? "L" : "M"}${toward(before)}Q${X(x).toFixed(1)} ${Y(y).toFixed(1)} ${toward(after)}`;
  }).join("") + "z";
}

function car(look: Look, scoop: boolean): string {
  const { body: b, paint, light, dark } = look;
  const X = (mm: number) => 600 + (mm - b.length / 2) * SCALE, Y = (mm: number) => ROAD - mm * SCALE;
  const path = (points: Point[]) => outline(points, X, Y);
  const [cowlX, cowlY] = b.cowl, [roofA, roofB] = b.roof, [deckX, deckY] = b.deck, L = b.length;
  const front = b.nose, rear = b.nose + b.wheelbase, R = 330;
  const belt = (x: number) => cowlY + ((deckY - cowlY) * (x - cowlX)) / (deckX - cowlX);

  const hull: Point[] = [
    [40, 190, 40], [0, 430, 60], [50, b.hood - 60, 90], [260, b.hood + 40, 200], [cowlX, cowlY, 140],
    [roofA, b.height - 15, 330], [(roofA + roofB) / 2, b.height, 300], [roofB, b.height - 25, b.hatch ? 200 : 420],
    [deckX, deckY, b.hatch ? 60 : 150], [L - 40, deckY - 25, 50], [L, 640, 80], [L - 50, 260, 70], [L - 190, 200, 40],
  ];
  // Side glass sits inside the pillars; the belt line rises toward the tail.
  const back = b.hatch ? deckX - 170 : deckX - (b.doors === 4 ? 230 : 330);
  const glass: Point[] = [
    [cowlX + 190, belt(cowlX) + 30, 30], [roofA + 60, b.height - 85, 130], [roofB - 40, b.height - 95, 150], [back, belt(back) + 40, 50],
  ];
  const mid = b.doors === 4 ? (roofA + roofB) / 2 + 120 : roofB - 20;
  const doorFront = cowlX + 150, doorBack = b.doors === 4 ? mid : roofB + 60;

  const wheel = (cx: number) => {
    const x = X(cx), y = Y(R), r = R * SCALE;
    const spokes = Array.from({ length: look.spokes }, (_, i) => {
      const a = (i / look.spokes) * 2 * Math.PI - Math.PI / 2;
      return line(`M${x.toFixed(1)} ${y}L${(x + Math.cos(a) * r * 0.68).toFixed(1)} ${(y + Math.sin(a) * r * 0.68).toFixed(1)}`, look.wheel, look.spokes > 6 ? 6 : 11);
    }).join("");
    return dot(x, y, r, "#171a1f", 5) + dot(x, y, r * 0.74, "#30363d", 3) + dot(x, y, r * 0.52, "#6b747c", 0)
      + shape(`M${x - r * 0.6} ${y - 14}q-8 14 0 28l14 -4v-20z`, red, 2) + spokes
      + `<circle cx="${x}" cy="${y}" r="${(r * 0.71).toFixed(1)}" fill="none" stroke="${look.wheel}" stroke-width="6"/>` + dot(x, y, 8, look.wheel, 3);
  };
  const arch = (cx: number) => {
    const x = X(cx), r = (R + 45) * SCALE, foot = Y(170);
    const cut = `M${x - r} ${foot}V${Y(R)}A${r} ${r} 0 0 1 ${x + r} ${Y(R)}V${foot}z`;
    const lip = r + 13;
    return (look.flares ? shape(`M${x - lip - 5} ${Y(240)}L${x - lip} ${Y(R)}A${lip} ${lip} 0 0 1 ${x + lip} ${Y(R)}L${x + lip + 5} ${Y(240)}z`, light, 3) : "") + flat(cut, "#0b0d11");
  };

  const wings: Record<Wing, string> = {
    low: shape(path([[L - 420, deckY - 20, 10], [L - 400, deckY + 130, 30], [L + 20, deckY + 170, 20], [L + 20, deckY + 125, 20], [L - 300, deckY + 90, 20], [L - 310, deckY - 20, 10]]), paint, 4),
    tall: shape(path([[L - 330, deckY - 20, 5], [L - 270, deckY + 210, 5], [L - 190, deckY + 210, 5], [L - 230, deckY - 20, 5]]), dark, 4)
      + shape(path([[L - 440, deckY + 190, 20], [L - 420, deckY + 240, 30], [L + 40, deckY + 275, 20], [L + 40, deckY + 215, 20]]), paint, 4),
    gt: shape(path([[L - 340, deckY - 20, 5], [L - 240, deckY + 300, 5], [L - 180, deckY + 300, 5], [L - 250, deckY - 20, 5]]), "#22262c", 4)
      + shape(path([[L - 430, deckY + 275, 10], [L - 410, deckY + 325, 30], [L + 50, deckY + 360, 10], [L + 50, deckY + 310, 20]]), "#22262c", 4)
      + shape(path([[L - 20, deckY + 230, 10], [L - 20, deckY + 400, 20], [L + 75, deckY + 400, 20], [L + 75, deckY + 230, 10]]), "#22262c", 4),
    roof: shape(path([[roofB - 60, b.height - 40, 10], [roofB, b.height + 15, 40], [roofB + 420, b.height - 10, 20], [roofB + 420, b.height - 70, 20]]), paint, 4),
  };
  const lamps = {
    slim: [[70, b.hood - 75, 15], [150, b.hood + 5, 25], [430, b.hood + 5, 20], [400, b.hood - 95, 25]],
    tall: [[60, b.hood - 130, 30], [170, b.hood + 10, 40], [440, b.hood + 20, 40], [390, b.hood - 140, 40]],
    swept: [[70, b.hood - 120, 25], [180, b.hood - 10, 30], [640, b.hood + 55, 15], [410, b.hood - 120, 40]],
  }[b.lamp] as Point[];
  const tailY = deckY - 170;

  return (scoop ? shape(path([[620, b.hood + 60, 20], [660, b.hood + 215, 40], [cowlX - 60, cowlY + 70, 60], [cowlX, cowlY - 30, 10]]), dark, 4)
      + flat(path([[645, b.hood + 95, 5], [668, b.hood + 195, 10], [720, b.hood + 195, 10], [705, b.hood + 105, 5]]), "#0b0d11") : "")
    + (look.wing === "gt" || look.wing === "tall" ? wings[look.wing] : "")
    + shape(path(hull), paint)
    // Light from above: bright shoulder, dark lower flank.
    + flat(path([[110, b.hood - 40, 30], [270, b.hood + 15, 120], [cowlX + 20, cowlY - 30, 60], [deckX, deckY - 45, 60], [L - 60, deckY - 55, 20], [L - 60, deckY - 105, 20], [deckX, deckY - 105, 60], [cowlX + 20, cowlY - 100, 60]]), light)
    + flat(path([[45, 215, 20], [30, 400, 30], [front, 440, 30], [rear, 440, 30], [L - 25, 420, 30], [L - 70, 265, 30], [L - 190, 215, 20]]), dark)
    + (look.hoodPaint ? shape(path([[210, b.hood - 5, 20], [280, b.hood + 38, 120], [cowlX, cowlY - 5, 40], [cowlX - 20, cowlY - 70, 30]]), look.hoodPaint, 3) : "")
    + (look.wing === "low" || look.wing === "roof" ? wings[look.wing] : "")
    + shape(path(glass), "#1c2730", 4)
    + flat(path([[roofA + 40, b.height - 110, 20], [roofA + 330, b.height - 105, 20], [roofA + 20, belt(roofA) + 60, 10], [roofA - 260, belt(roofA) + 60, 10]]), "#4f7183")
    + shape(path([[mid - 35, belt(mid) + 10, 0], [mid - 50, b.height - 70, 0], [mid + 40, b.height - 70, 0], [mid + 55, belt(mid) + 10, 0]]), b.doors === 4 ? "#12161b" : paint, 3)
    // Doors, handles, mirror, filler.
    + line(`M${X(doorFront)} ${Y(belt(doorFront) - 10)}L${X(doorFront + 10)} ${Y(330)}H${X(doorBack - 20)}L${X(doorBack)} ${Y(belt(doorBack))}`, INK, 3)
    + (b.doors === 4 ? line(`M${X(doorBack)} ${Y(330)}H${X(rear - 430)}Q${X(rear - 330)} ${Y(520)} ${X(rear - 60)} ${Y(belt(rear) - 120)}L${X(back - 30)} ${Y(belt(back) + 20)}`, INK, 3) : "")
    + line(`M${X(doorBack - 230)} ${Y(belt(doorBack) - 150)}h26`, INK, 6) + (b.doors === 4 ? line(`M${X(rear - 330)} ${Y(belt(rear) - 160)}h26`, INK, 6) : "")
    + shape(path([[cowlX + 260, belt(cowlX) + 20, 20], [cowlX + 250, belt(cowlX) + 150, 40], [cowlX + 430, belt(cowlX) + 150, 40], [cowlX + 430, belt(cowlX) + 30, 30]]), paint, 4)
    + (look.stripe ? line(`M${X(30)} ${Y(235)}H${X(L - 110)}`, look.stripe, 7) : "")
    + (look.slashes ? Array.from({ length: 10 }, (_, i) => { // red-to-orange rally slashes along the doors
      const x = doorFront + 190 + i * 92 + (i > 4 ? 70 : 0);
      return flat(path([[x, 460], [x + 110, 850], [x + 160, 850], [x + 50, 460]]), i > 4 ? "#f0702c" : "#d2282e");
    }).join("") : "")
    // Front bumper intake, lip, lamps.
    + shape(path([[20, 270, 10], [30, 430, 20], [270, 420, 30], [220, 260, 20]]), "#0f1216", 3)
    + shape(path([[-45, 150, 10], [-45, 195, 15], [front - 380, 205, 10], [front - 380, 150, 10]]), "#1a1d22", 3)
    + shape(path(lamps), "#f4f1df", 4) + flat(path([[lamps[0][0] + 60, lamps[0][1] + 25, 10], [lamps[1][0] + 30, lamps[1][1] - 20, 10], [lamps[1][0] + 130, lamps[1][1] - 20, 10], [lamps[0][0] + 170, lamps[0][1] + 25, 10]]), "#9fd2e6")
    + (b.tail === "round"
      ? dot(X(L - 75), Y(tailY + 30), 13, red, 4) + dot(X(L - 235), Y(tailY + 30), 13, red, 4)
      : shape(path([[L - 290, tailY - 30, 20], [L - 270, tailY + 95, 20], [L - 28, tailY + 95, 15], [L - 12, tailY - 30, 15]]), red, 4) + flat(path([[L - 250, tailY + 45, 8], [L - 245, tailY + 75, 8], [L - 60, tailY + 75, 8], [L - 60, tailY + 45, 8]]), "#ff8d7c"))
    + shape(path([[front + 400, 150, 10], [front + 400, 215, 10], [rear - 400, 215, 10], [rear - 400, 150, 10]]), "#1a1d22", 3)
    + shape(path([[L - 210, 180, 20], [L - 210, 250, 20], [L + 25, 250, 15], [L + 25, 180, 15]]), "#9aa5ad", 3)
    + arch(front) + arch(rear) + wheel(front) + wheel(rear);
}

for (const [i, build] of cars.entries()) {
  const look = looks[build.model], road = build.testRoad.split("|")[0], real = profiles[build.model];
  const svg = real ? realisticPoster(real, {
    sky: "#5f8fb8", haze: "#c9d8df", sun: i % 2 ? 0.78 : 0.24, sign: streetSign(road),
    mountains: range("peakSnow", i, -120, 1320, 440, 0.36, "#f3f6f8", "#7189a0") + range("ridgeGreen", i + 1, -200, 1400, 486, 0.22, "#6f8478", "#465a4c"),
  }) : poster(backdrop(look, i, road), car(look, build.maker === "STI" || look.scoop === true), "translate(0 -4)");
  writeFileSync(new URL(`../images/${build.image}`, import.meta.url), svg);
}
