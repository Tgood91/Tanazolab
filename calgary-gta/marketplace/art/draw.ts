// draw.ts — draws the shop's weapon posters as SVG: node calgary-gta/marketplace/art/draw.ts
// One Calgary horizon, nine times of day. No stats in the art: those live in weapons.lua / weapons.ts.
import { writeFileSync } from "node:fs";

type Scene = { sky: string; glow: string; cloud: string; far: string; near: string; ground: string; lit: string };
type Metal = { base: string; light: string; dark: string };

const INK = "#0c0f14";
const steel: Metal = { base: "#39424d", light: "#6f7d8b", dark: "#222932" };
const black: Metal = { base: "#2a3038", light: "#58636f", dark: "#181c22" };
const nickel: Metal = { base: "#aeb8bf", light: "#eef3f4", dark: "#75818a" };
const walnut: Metal = { base: "#8a4a26", light: "#c47a42", dark: "#5c2d16" };
const olive: Metal = { base: "#6d7440", light: "#a3aa66", dark: "#454a28" };
const violet: Metal = { base: "#5b3a8c", light: "#9a74d6", dark: "#38215c" };
const brass = "#e0a93b";
const gold = "#f0c04d";

// --- marks ---
const shape = (d: string, fill: string, width = 5) =>
  `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
const flat = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, color: string, width = 4) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, r: number, fill: string, width = 3) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`;
const box = (x: number, y: number, w: number, h: number, r = 0) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}z`;
/** A bar lit from above: base, light strip on top, shade underneath. */
const bar = (x: number, y: number, w: number, h: number, m: Metal, r = 2) =>
  flat(box(x, y, w, h, r), m.base) + flat(box(x + 2, y + 2, w - 4, h * 0.26), m.light)
  + flat(box(x + 2, y + h * 0.74, w - 4, h * 0.26 - 2), m.dark)
  + `<path d="${box(x, y, w, h, r)}" fill="none" stroke="${INK}" stroke-width="5"/>`;
const slots = (x: number, y: number, count: number, step: number, w: number, h: number, fill = INK) =>
  Array.from({ length: count }, (_, i) => flat(box(x + i * step, y, w, h, Math.min(w, h) / 2), fill)).join("");
const rail = (x: number, y: number, w: number) =>
  flat(box(x, y, w, 9), INK) + slots(x + 4, y - 5, Math.floor(w / 14), 14, 8, 8);
const scroll = (x: number, y: number, s: number, flip = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${line("M0 0c18-26 52-20 50 4c-2 18-28 18-28 2c0-9 12-11 15-3M50 4c14 16 40 12 44-6c3-14-16-20-21-8M20 -12c-6-14-20-14-26-6", gold, 4)}</g>`;

const cartridge = (x: number, y: number, angle: number, s = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">`
  + shape("M0 0h58l10 5v14l-10 5H0z", brass, 4) + shape("M68 5c22 0 34 4 40 7c-6 3-18 7-40 7z", "#b9663a", 4)
  + flat("M4 4h52v5H4z", "#ffdf8e") + "</g>";
const shell = (x: number, y: number, angle: number) =>
  `<g transform="translate(${x} ${y}) rotate(${angle})">` + shape(box(24, 0, 60, 30, 3), "#c5342c", 4)
  + flat("M28 5h52v6H28z", "#f0705f") + shape(box(0, -2, 26, 34, 2), brass, 4) + "</g>";

const redDot = (x: number, y: number, m: Metal) =>
  shape(`M${x + 14} ${y + 40}h62l8 26h-78z`, m.dark) + bar(x, y, 92, 44, m, 8)
  + shape(box(x + 34, y - 12, 24, 14, 3), m.base, 4) + flat(box(x + 6, y + 10, 7, 24, 3), "#ff5f4d");
const trigger = (x: number, y: number, m: Metal) =>
  line(`M${x} ${y}v34q2 18 20 18h42q18 0 20-18v-34`, INK, 14) + line(`M${x} ${y}v34q2 18 20 18h42q18 0 20-18v-34`, m.base, 6)
  + line(`M${x + 44} ${y}q-2 20-14 32`, INK, 11) + line(`M${x + 44} ${y}q-2 20-14 32`, m.light, 5);
const grip = (x: number, y: number, m: Metal) =>
  shape(`M${x} ${y}h66q4 26 18 60l22 66q3 10-7 13l-52 11q-10 2-13-8l-20-74q-10-34-14-68z`, m.base)
  + flat(`M${x + 6} ${y + 4}h14q4 40 18 82l18 66l-10 2l-20-72q-14-40-20-78z`, m.light)
  + Array.from({ length: 5 }, (_, i) => line(`M${x + 44 + i * 5} ${y + 40 + i * 21}l26-5`, m.dark, 5)).join("");
/** Curved box magazine. `lean` pushes its foot toward the muzzle. */
const magazine = (x: number, y: number, w: number, h: number, lean: number, m: Metal) => {
  const edge = (dx: number) => `M${x + dx} ${y + 8}C${x + dx} ${y + h * 0.4} ${x + dx - lean * 0.35} ${y + h * 0.72} ${x + dx - lean} ${y + h - (dx / w) * -lean * 0.45}`;
  const foot = y + h, drop = lean * 0.45;
  return shape(`M${x} ${y}h${w}C${x + w} ${y + h * 0.42} ${x + w - lean * 0.35} ${y + h * 0.75} ${x + w - lean} ${foot + drop}L${x - lean} ${foot}C${x - lean * 0.35} ${y + h * 0.7} ${x} ${y + h * 0.4} ${x} ${y}z`, m.base)
    + [0.26, 0.52, 0.78].map((f, i) => line(edge(w * f), i ? m.dark : m.light, 6)).join("")
    + shape(`M${x - lean - 6} ${foot - 4}l${w + 8} ${drop}l-4 18l${-w - 8} ${-drop}z`, m.dark);
};
const carbineStock = (x: number, y: number, m: Metal) =>
  bar(x, y + 6, 120, 28, m) + shape(`M${x + 70} ${y - 4}h196q12 0 12 12v124q0 12-12 12h-24q-10 0-15-9l-40-66l-117-20z`, m.base)
  + flat(`M${x + 74} ${y}h188v10H${x + 74}z`, m.light) + shape(`M${x + 206} ${y + 48}h34v62z`, INK, 3)
  + shape(box(x + 266, y - 4, 16, 150, 5), m.dark);

// --- weapons, muzzle to the left ---
const draco = () =>
  bar(130, 296, 310, 16, black) + bar(100, 288, 84, 32, black, 4) + slots(116, 300, 3, 20, 12, 8)
  + shape("M262 312v-60l8-22h26l8 22v60z", black.base) + dot(283, 246, 7, gold)
  + bar(300, 262, 130, 20, black) + bar(400, 252, 220, 38, violet) + bar(400, 288, 220, 42, black)
  + slots(422, 266, 5, 38, 24, 11) + slots(422, 303, 5, 38, 24, 11)
  + magazine(656, 340, 92, 196, 104, violet)
  + trigger(772, 346, { ...black, base: gold, light: gold }) + grip(858, 344, black)
  + shape("M620 262q8-22 40-22h210q30 0 44 26l22 26v56H620z", black.base) + flat("M632 256q8-10 28-10h208q20 0 32 14z", black.light)
  + line("M624 284h300", gold, 5) + shape(box(690, 294, 104, 18, 6), black.dark, 4) + line("M806 322l72-10", black.light, 9)
  + scroll(640, 330, 0.62) + scroll(918, 328, 0.62, -1) + scroll(700, 270, 0.5) + scroll(850, 270, 0.5, -1)
  + [640, 664, 906].map((x) => dot(x, 300, 6, gold)).join("") + redDot(716, 176, black);

const rpeeg = () =>
  shape("M1010 300l74-34q14 60 0 128l-74-34z", steel.base) + flat("M1014 304l66-31q4 14 5 26l-71 18z", steel.light)
  + bar(330, 300, 690, 58, steel, 4)
  + shape("M640 286q100-16 220 0v86q-120 16-220 0z", walnut.base) + flat("M646 292q100-14 208 0v14q-108-12-208 0z", walnut.light)
  + line("M660 330q90-8 180 4M690 346q60-6 130 2", walnut.dark, 4) + bar(630, 280, 18, 98, steel) + bar(852, 280, 18, 98, steel)
  + shape("M342 306L300 296q-60-46-110-28q-46 18-74 46v30q28 28 74 46q50 18 110-28l42-10z", olive.base)
  + flat("M118 318q40-38 80-46q48-8 92 26q-70-14-172 20z", olive.light) + flat("M126 352q34 28 68 36q46 8 90-22q-80 8-158-14z", olive.dark)
  + bar(88, 316, 32, 26, nickel, 4) + line("M222 268v122", INK, 5) + line("M236 268v122", gold, 7)
  + shape("M318 300l34-34v40zM318 358l34 34v-40z", olive.dark, 4)
  + grip(470, 356, walnut) + trigger(384, 356, steel) + grip(604, 372, walnut)
  + shape("M400 300v-46h12v-20h22v20h12v46z", steel.dark)
  + shape("M560 300l10-60h70l10 60z", steel.dark) + bar(520, 196, 140, 48, steel, 8) + shape("M660 200l34-8v56l-34-8z", black.base)
  + dot(520, 220, 20, "#7fd6f5", 5);

const winchesstar = () =>
  bar(100, 288, 480, 20, steel) + shape("M116 290v-26h22l10 26z", steel.dark, 4) + shape(box(640, 340, 100, 72, 4), steel.dark)
  + trigger(752, 352, steel)
  + shape("M390 304q-24 0-24 22q0 20 26 22l430 26q14 40 44 46q24 4 40-20l154 82q16 8 20-8l10-126q2-16-14-20l-160-38q-50-12-76-14l-40 24z", walnut.base)
  + flat("M392 308l420-2l32-20q30 2 74 14l156 38v10l-160-32q-60-12-84-6l-30 14H380q0-14 12-16z", walnut.light)
  + line("M430 336q140 10 260 14M930 372q70 20 130 50M950 400q50 20 100 48", walnut.dark, 5)
  + shape("M1074 330l22 6-14 152-22-12z", INK, 3) + line("M470 322l22 18M494 320l22 20M518 320l22 20M542 320l20 20", walnut.dark, 4)
  + bar(570, 278, 280, 34, steel, 5) + line("M826 300l22 34", INK, 16) + line("M826 300l22 34", nickel.base, 8) + dot(850, 340, 14, nickel.light, 5)
  + bar(610, 232, 20, 48, black) + bar(764, 232, 20, 48, black)
  + shape("M520 178l76 12h210l76-10v66l-76-10H596l-76 12z", black.base) + flat("M524 186l74 11h206l74-9v10l-74 9H598l-74-10z", black.light)
  + bar(676, 166, 44, 34, black, 4) + shape("M508 176h14v74h-14z", "#7fd6f5", 4) + cartridge(480, 520, 6) + cartridge(330, 545, -10);

const carbine = () =>
  bar(120, 290, 190, 18, black) + bar(96, 283, 66, 32, black, 4) + slots(108, 296, 3, 17, 10, 7)
  + bar(286, 258, 320, 72, black, 6) + slots(306, 276, 7, 42, 28, 11) + slots(306, 304, 7, 42, 28, 11) + rail(290, 250, 590)
  + shape("M394 332h130l-12 26-26 8-8 58-24 4z", black.dark)
  + shape("M300 246l8-28h36l12 28z", black.dark) + shape("M806 246l10-28h34l10 28z", black.dark)
  + magazine(634, 372, 88, 168, 56, black) + trigger(748, 366, black) + grip(836, 356, black) + carbineStock(850, 268, black)
  + shape("M604 256h280v66H604z", black.base) + flat("M608 260h272v12H608z", black.light)
  + shape("M604 320h280l-6 46H740l-4 26H622l-18-40z", black.base) + shape(box(672, 284, 84, 20, 4), black.dark, 4)
  + dot(620, 336, 7, black.light) + dot(806, 338, 8, black.light) + line("M806 338h26", black.light, 8)
  + redDot(664, 176, black) + cartridge(360, 540, -8) + cartridge(200, 520, 8);

const mini14 = (body: Metal, metal: Metal, optic: boolean) =>
  bar(120, 290, 260, 18, metal) + bar(94, 283, 66, 32, black, 4) + slots(106, 296, 3, 17, 10, 7)
  + (optic ? "" : bar(280, 312, 110, 14, metal)) + shape("M232 292v-34q0-12 14-12t14 12v34z", metal.dark)
  + magazine(642, 354, 88, 164, 40, metal) + trigger(752, 360, metal) + grip(838, 352, black)
  // Side-folding stock: strut, brace, butt.
  + bar(880, 300, 190, 24, metal, 6) + (optic ? line("M886 342L1068 446", INK, 24) + line("M886 342L1068 446", metal.base, 14) : "")
  + shape(`M1050 290h36q12 0 12 12v150q0 18-18 18h-24q-10 0-4-12l14-26v-92l-20-22z`, metal.base) + dot(1072, 312, 11, metal.light)
  + shape("M366 298q-18 2-18 24q0 18 18 22l250 14h250q26 0 26-26v-32H640l-30-10H392z", body.base)
  + flat("M370 304l24-6h214l32 10h246v10H636l-30-10H368z", body.light)
  + (optic ? line("M420 330l24 12M450 330l24 12M480 330l24 12M510 330l24 12", body.light, 4) : line("M390 330q100 10 200 12M640 338q90 6 200 0", body.dark, 5))
  + bar(360, 272, 250, 24, black, 8) + slots(384, 279, 5, 40, 24, 9, "#5d6a76")
  + shape("M600 268h236q24 4 32 34H600z", metal.base) + flat("M606 272h226l10 9H606z", metal.light) + shape(box(676, 282, 82, 16, 4), metal.dark, 4)
  + line("M664 292l-30-10", INK, 15) + line("M664 292l-30-10", metal.light, 7)
  + shape("M826 270v-22q0-10 14-10t14 10v28z", metal.dark) + dot(760, 324, 8, metal.light) + bar(866, 288, 34, 56, metal, 6)
  + (optic ? rail(520, 262, 260) + redDot(660, 186, black) : "") + cartridge(380, 530, -6) + cartridge(230, 548, 12);

const mozzburg = () =>
  bar(110, 274, 570, 24, black) + bar(92, 268, 60, 36, black, 5) + slots(104, 283, 3, 15, 9, 7) + shape("M176 274l8-24h20l12 24z", black.dark)
  + bar(170, 306, 510, 24, black) + bar(150, 302, 34, 32, steel, 4) + bar(236, 270, 16, 64, black)
  + shape("M330 294h214q14 0 14 14v30q0 14-14 14H344q-26 0-26-28t12-30z", black.base) + flat("M334 298h210l8 8H326z", black.light)
  + slots(350, 312, 7, 28, 10, 32, black.dark)
  + trigger(752, 352, black) + grip(842, 346, black) + carbineStock(860, 276, black)
  + shape("M664 262h196q34 6 44 40v46H664z", black.base) + flat("M668 266h188l16 9H668z", black.light) + rail(672, 254, 170)
  + Array.from({ length: 6 }, (_, i) =>
    shape(box(684 + i * 30, 268, 24, 58, 4), "#c5342c", 4) + flat(box(688 + i * 30, 272, 6, 36), "#f0705f") + shape(box(683 + i * 30, 318, 26, 24, 2), brass, 4)).join("")
  + bar(676, 292, 192, 16, black) + shell(300, 520, -12) + shell(420, 540, 8) + shell(190, 545, 14);

const glizzy = () =>
  shape(box(700, 536, 104, 66, 8), black.dark) + bar(286, 176, 50, 30, steel, 4) + slots(294, 180, 4, 10, 4, 22)
  + shape("M330 238h516q22 0 26 18q4 22 28 36q10 8-2 16l-40 10q-22 10-18 36l54 186q4 16-12 20l-160 14q-14 0-18-14l-46-150q-8-26-30-26h-78q-22 0-28-22l-14-44H338zM566 316h84q10 0 12 14l8 30q0 10-12 10h-72q-14 0-18-14l-8-30q0-10 6-10z", black.base) + line("M622 316q2 26-16 42", steel.light, 9)
  + Array.from({ length: 7 }, (_, r) => Array.from({ length: 6 }, (_, c) => flat(box(714 + c * 19 + r * 6, 352 + r * 24, 9, 9, 4), "#58636f")).join("")).join("")
  + bar(320, 164, 550, 76, steel, 8) + slots(346, 176, 6, 15, 7, 50, steel.dark) + slots(756, 176, 6, 15, 7, 50, steel.dark)
  + shape(box(470, 180, 80, 24, 8), INK, 3) + flat(box(476, 190, 68, 9, 3), brass) + shape("M590 184h120l14 18-14 14H590l-12-16z", steel.dark, 4)
  + shape("M352 164v-14h20v14z", INK, 3) + shape("M836 164v-16h22v16z", INK, 3) + bar(690, 246, 46, 14, steel, 3)
  + shape("M700 164l6-60q2-12 14-12h40q12 0 14 12l4 34 42 8v18z", black.base) + flat("M716 106h42l4 40h-50z", "#7fd6f5") + dot(738, 128, 4, "#ff5f4d", 0)
  + bar(250, 262, 230, 62, black, 8) + shape("M250 256q-34 4-34 37t34 37z", "#fff1b8") + slots(276, 276, 4, 16, 7, 34, "#58636f") + dot(420, 292, 13, black.light);

const baretta = () =>
  bar(270, 190, 76, 30, nickel, 5)
  + shape("M330 238h560q8 26 34 44l26 18q10 10-4 16l-54 6q-26 10-20 42l42 178q4 18-14 22l-166 14q-16 0-18-16l-30-160q-6-34-34-34h-96q-24 0-32-22l-20-54H330zM560 312h84q10 0 12 12l6 28q0 12-14 12h-66q-14 0-18-14l-10-26q-2-12 6-12z", nickel.base) + line("M628 312q2 28-20 44", nickel.light, 10)
  + shape("M706 316h150q-10 30 0 62l34 146q2 10-8 12l-122 10q-10 0-12-10l-30-160q-6-34-12-60z", black.base)
  + Array.from({ length: 7 }, (_, r) => line(`M${730 + r * 5} ${352 + r * 25}l${120} -6`, "#58636f", 4)).join("")
  + dot(738, 336, 9, nickel.light) + dot(850, 516, 9, nickel.light) + dot(806, 426, 26, black.dark, 4) + line("M794 426l12-14 12 14-12 14z", nickel.base, 4)
  + shape("M320 168h70q10 0 16 10l12 12h190l14-22h262q14 0 16 16l4 56H320q-10 0-10-12v-46q0-14 10-14z", nickel.base)
  + flat("M324 173h62q10 0 14 10l12 13h-88zM626 174h256q8 0 10 9l1 9H616z", nickel.light)
  + bar(412, 188, 206, 26, steel, 3) + flat("M322 224h576v11H322z", nickel.dark) + slots(780, 180, 6, 14, 6, 44, nickel.dark)
  + shape("M338 168v-14h24l8 14z", nickel.dark, 4) + shape("M752 168v-16h22v16z", nickel.dark, 4)
  + shape("M896 196l34-34q12-4 16 8l-4 14-30 44z", nickel.dark) + line("M690 262h74", INK, 16) + line("M690 262h74", nickel.light, 8) + dot(690, 262, 9, nickel.base)
  + cartridge(300, 480, -14, 0.9) + cartridge(400, 545, 6, 0.9);

// --- the horizon every poster shares ---
function horizon(s: Scene): string {
  const towers = [[676, 74], [708, 104], [742, 86], [774, 134], [812, 112], [848, 154], [886, 98], [964, 118], [998, 82], [1030, 58]];
  const lights = towers.flatMap(([x, h], t) => Array.from({ length: Math.floor(h / 22) }, (_, i) =>
    (t + i) % 3 ? flat(`M${x + 6 + ((t * 7 + i * 11) % 12)} ${512 - h + 10 + i * 20}h7v9h-7z`, s.lit) : "")).join("");
  return `<rect width="1200" height="675" fill="${s.sky}"/>`
    // Chinook arch: a dark cloud deck with clear, bright sky under its curve.
    + flat("M0 470Q600 20 1200 470V675H0z", s.glow)
    + flat("M0 0h1200v330Q600-60 0 330z", s.cloud) + `<path d="M0 0h1200v240Q600-90 0 240z" fill="url(#dots)"/>`
    + flat("M0 470l70-52 44 26 84-96 62 60 48-34 92 88 58-40 96 72 70-34 110 58h466v90H0z", s.far)
    + flat("M198 348l62 60-22 4-22-20-16 26-28-26zM308 374l42 40-20 2-18-16-14 16-20-20z", "#fbf4e4")
    + towers.map(([x, h]) => flat(`M${x} ${516 - h}h28v${h}h-28z`, s.near)).join("")
    + flat("M932 516V356h-10l-6-20 8-12h10v-44h4v44h10l8 12-6 20h-10v160z", s.near) + flat("M918 334h34v6h-34z", s.lit) + lights
    + flat("M0 506q300-26 620 0t580-8v177H0z", s.ground) + `<path d="M0 560q400-30 1200 0v115H0z" fill="url(#dots)"/>`;
}

const posters: Record<string, { scene: Scene; art: string; lift?: number }> = {
  "black-draco": { art: draco(), scene: { sky: "#7d4aa8", glow: "#f3a64c", cloud: "#2c1748", far: "#5a2f7c", near: "#241239", ground: "#170b27", lit: "#ffd97a" } },
  "rpeeg-rocket-launcher": { art: rpeeg(), scene: { sky: "#d9643a", glow: "#ffd08a", cloud: "#7c2a22", far: "#a8442f", near: "#4a1a1a", ground: "#2e1012", lit: "#ffe7a8" } },
  "winchesstar-300-magnum": { art: winchesstar(), scene: { sky: "#9fc9d6", glow: "#f6ecd0", cloud: "#4f8193", far: "#6d9aa6", near: "#3a6170", ground: "#d2a94e", lit: "#fff3c4" } },
  "carbine-223": { art: carbine(), scene: { sky: "#3f8fa8", glow: "#cfeee6", cloud: "#17465a", far: "#2f7186", near: "#143a4a", ground: "#0d2833", lit: "#ffe08a" } },
  "mini-14-tactical": { art: mini14(black, black, true), scene: { sky: "#6f8f6a", glow: "#e6edbb", cloud: "#2d4a37", far: "#507353", near: "#22392b", ground: "#15261c", lit: "#fff0a0" } },
  "mini-14-tactical-wood": { art: mini14(walnut, nickel, false), scene: { sky: "#e39aa0", glow: "#fde6cf", cloud: "#8d4258", far: "#b8667a", near: "#5a2a40", ground: "#3a1a2c", lit: "#fff0b8" } },
  "mozzburg-300": { art: mozzburg(), scene: { sky: "#e0a03a", glow: "#fff0b4", cloud: "#8a4d16", far: "#b87628", near: "#5b3212", ground: "#38200d", lit: "#fff6cf" } },
  glizzy19: { art: glizzy(), lift: -30, scene: { sky: "#2f4c8c", glow: "#8fd0e8", cloud: "#121f45", far: "#27407a", near: "#0f1a3a", ground: "#0a1128", lit: "#ffe07a" } },
  "baretta-9mm": { art: baretta(), lift: -30, scene: { sky: "#b8455a", glow: "#ffc3a0", cloud: "#4e1730", far: "#8c3048", near: "#3a1025", ground: "#260a19", lit: "#ffe3a0" } },
};

for (const [name, { scene, art, lift = 0 }] of Object.entries(posters)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675">`
    + `<defs><pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="6" cy="6" r="2" fill="${INK}" opacity=".28"/></pattern>`
    // One pale keyline around the whole weapon lifts it off the background, like a die-cut sticker.
    + `<filter id="cut" x="-5%" y="-5%" width="110%" height="115%"><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="fat"/><feFlood flood-color="#fbf4e4"/><feComposite in2="fat" operator="in" result="edge"/><feOffset in="fat" dx="10" dy="14" result="drop"/><feFlood flood-color="${INK}" flood-opacity=".45"/><feComposite in2="drop" operator="in" result="shade"/><feMerge><feMergeNode in="shade"/><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`
    + horizon(scene) + `<g filter="url(#cut)" transform="translate(0 ${lift}) rotate(-4 600 340)">${art}</g></svg>\n`;
  writeFileSync(new URL(`../images/${name}.svg`, import.meta.url), svg);
}
