// realistic.ts — realistic side views for the car posters. draw-cars.ts uses these instead of the flat art where a model has one.
// Everything on the car is drawn in millimetres: x runs from the nose, y up from the road. Proportions only, no badges.
type Rim = "alloy" | "dark" | "multi" | "steel";
export type Profile = {
  length: number; scale: number; axles: [number, number]; tyre: number; rim: number; rimStyle: Rim; arch: number; sill: number;
  /** Paint from the roof down to the sill, as [height in mm, colour]: what the side of the car reflects. */
  paint: [number, string][];
  panels: string[]; glass: string[]; crease: string; gaps: string[];
  behind: string; cabin: string; details: string;
};

const p = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const s = (d: string, color: string, width: number, more = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const c = (x: number, y: number, r: number, fill: string, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const range = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join("");
const n1 = (v: number) => v.toFixed(1);

function wheel(x: number, R: number, rim: number, style: Rim): string {
  const polar = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return `${n1(Math.cos(a) * r)} ${n1(Math.sin(a) * r)}`; };
  const tyre = c(0, 0, R, "url(#rubber)") + range(72, (i) => s(`M${polar(i * 5, R - 3)}L${polar(i * 5 + 1.6, R - 20)}`, "#050607", 5))
    + c(0, 0, R - 30, "none", 'stroke="#3d4146" stroke-width="3" opacity=".8"') + c(0, 0, rim + 24, "none", 'stroke="#34383d" stroke-width="5"')
    + s(`M${polar(50, R - 48)}A${R - 48} ${R - 48} 0 0 1 ${polar(130, R - 48)}`, "#8b939b", 14, 'opacity=".3" filter="url(#soft)"');
  const metal = style === "dark" ? "url(#gunmetal)" : "url(#metal)", spokes = style === "multi" ? 10 : 5, thin = spokes / 5; // thin: how much narrower each spoke is
  const alloy = c(0, 0, rim, "#0b0d10") + c(0, 0, rim * 0.72, "url(#disc)") + c(0, 0, rim * 0.72, "none", 'stroke="#5b6167" stroke-width="3"')
    + range(30, (i) => c(Math.cos(i * 0.2094) * rim * (i % 2 ? 0.6 : 0.5), Math.sin(i * 0.2094) * rim * (i % 2 ? 0.6 : 0.5), 4, "#24282c"))
    + p(`M${polar(152, rim * 0.78)}A${rim * 0.78} ${rim * 0.78} 0 0 1 ${polar(208, rim * 0.78)}L${polar(204, rim * 0.44)}A${rim * 0.44} ${rim * 0.44} 0 0 0 ${polar(156, rim * 0.44)}z`, "#3b4046", 'stroke="#15181b" stroke-width="3"')
    + range(spokes, (i) => { // each spoke has a lit and a shaded edge
      const a = 90 + (i * 360) / spokes, at = (deg: number, r: number) => polar(a + deg / thin, rim * r);
      return p(`M${at(-30, 0.26)}Q${at(-9, 0.5)} ${at(-13, 0.95)}L${at(13, 0.95)}Q${at(9, 0.5)} ${at(30, 0.26)}z`, metal, 'stroke="#33383d" stroke-width="4"')
        + s(`M${at(-8, 0.42)}L${at(-9, 0.9)}`, "#fff", 5 / thin, `opacity="${style === "dark" ? 0.35 : 0.65}"`) + s(`M${at(9, 0.42)}L${at(10, 0.9)}`, "#3d4349", 5 / thin, 'opacity=".55"');
    })
    + c(0, 0, rim * 0.95, "none", `stroke="${metal}" stroke-width="${n1(rim * 0.09)}"`) + c(0, 0, rim * 0.99, "none", 'stroke="#24282c" stroke-width="3"')
    + c(0, 0, rim * 0.29, metal) + range(5, (i) => `<g transform="rotate(${i * 72 + 36})">${c(rim * 0.2, 0, 8, "#23272b")}</g>`) + c(0, 0, rim * 0.12, "#4a5057", 'stroke="#d5dade" stroke-width="3"');
  const steel = c(0, 0, rim, "url(#enamel)") + c(0, 0, rim * 0.93, "none", 'stroke="#8d9397" stroke-width="6"') + c(0, 0, rim * 0.86, "url(#dish)")
    + range(8, (i) => `<g transform="rotate(${i * 45 + 22.5})">${p(`M${n1(rim * 0.5)} -${n1(rim * 0.12)}Q${n1(rim * 0.64)} -${n1(rim * 0.2)} ${n1(rim * 0.78)} -${n1(rim * 0.19)}Q${n1(rim * 0.84)} 0 ${n1(rim * 0.78)} ${n1(rim * 0.19)}Q${n1(rim * 0.64)} ${n1(rim * 0.2)} ${n1(rim * 0.5)} ${n1(rim * 0.12)}z`, "#0d0f11", 'stroke="#f4f5f3" stroke-width="5"')}</g>`)
    + c(0, 0, rim * 0.4, "url(#enamel)", 'stroke="#9aa0a3" stroke-width="3"') + range(6, (i) => `<g transform="rotate(${i * 60})">${c(rim * 0.31, 0, 11, "url(#metal)", 'stroke="#2d3135" stroke-width="3"')}</g>`)
    + c(0, 0, rim * 0.19, "url(#metal)", 'stroke="#24282c" stroke-width="5"') + c(0, 0, rim * 0.1, "#2a2e32");
  return `<g transform="translate(${x} ${R})">${tyre}${style === "steel" ? steel : alloy}</g>`;
}

const stops = (list: [number | string, string, number?][]) => list.map(([at, color, alpha = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${alpha}"/>`).join("");

/** The whole poster. `mountains` and `sign` come from draw-cars.ts, so the place and heightmaps match the other posters. */
export function realisticPoster(car: Profile, scene: { sky: string; haze: string; sun: number; mountains: string; sign: string }): string {
  const top = car.paint[0][0], bottom = car.paint[car.paint.length - 1][0], road = 572, x0 = 600 - (car.length / 2) * car.scale;
  const body = car.panels.join("");
  const arches = car.axles.map((x) => { // a clean wheel opening, dark inside, with the edge catching light
    const a = car.arch, foot = car.sill;
    return { x, d: `M${x - a} ${foot}V${car.tyre}A${a} ${a} 0 0 0 ${x + a} ${car.tyre}V${foot}z`, lip: `M${x - a} ${foot}V${car.tyre}A${a} ${a} 0 0 0 ${x + a} ${car.tyre}V${foot}` };
  });
  const defs = `<linearGradient id="sky" x2="0" y2="1">${stops([[0, scene.sky], [0.62, scene.haze], [1, "#f3e6d2"]])}</linearGradient>`
    + `<radialGradient id="sun" cx="${scene.sun}" cy=".6" r=".55">${stops([[0, "#fff4d8", 0.95], [0.35, "#ffe3b0", 0.4], [1, "#ffe3b0", 0]])}</radialGradient>`
    + `<linearGradient id="asphalt" x2="0" y2="1">${stops([[0, "#7d7a77"], [0.16, "#5c5b5b"], [0.55, "#454648"], [1, "#2b2c2f"]])}</linearGradient>`
    + `<linearGradient id="paint" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bottom}">${stops(car.paint.map(([y, color]) => [((top - y) / (top - bottom)).toFixed(3), color]))}</linearGradient>`
    + `<linearGradient id="ends" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${car.length}" y2="0">${stops([[0, "#11151a", 0.5], [0.05, "#11151a", 0.12], [0.13, "#11151a", 0], [0.86, "#11151a", 0], [0.95, "#11151a", 0.2], [1, "#11151a", 0.6]])}</linearGradient>`
    + `<linearGradient id="glass" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${top * 0.66}">${stops([[0, "#c9dbe4", 0.62], [0.35, "#6d8595", 0.42], [0.75, "#1b252d", 0.5], [1, "#0c1115", 0.72]])}</linearGradient>`
    + `<linearGradient id="metal" x1=".2" y1="1" x2=".8" y2="0">${stops([[0, "#fbfcfc"], [0.4, "#bcc3c8"], [0.7, "#858d94"], [1, "#565d64"]])}</linearGradient>`
    + `<linearGradient id="gunmetal" x1=".2" y1="1" x2=".8" y2="0">${stops([[0, "#a4acb3"], [0.4, "#656d75"], [1, "#2c3137"]])}</linearGradient>`
    + `<linearGradient id="chrome" x1="0" y1="1" x2="0" y2="0">${stops([[0, "#eef4f7"], [0.4, "#c3cdd3"], [0.52, "#4a5157"], [0.7, "#8f969b"], [1, "#2c3034"]])}</linearGradient>`
    + `<linearGradient id="enamel" x1="0" y1="1" x2="0" y2="0">${stops([[0, "#ffffff"], [0.6, "#d8dbd9"], [1, "#9da2a3"]])}</linearGradient>`
    + `<radialGradient id="dish">${stops([[0, "#dfe2e0"], [0.55, "#f1f2ef"], [0.85, "#b9bebe"], [1, "#81878a"]])}</radialGradient>`
    + `<radialGradient id="rubber">${stops([[0, "#0d0e10"], [0.68, "#15171a"], [0.84, "#2b2e32"], [0.93, "#1c1e21"], [1, "#0a0b0c"]])}</radialGradient>`
    + `<radialGradient id="disc">${stops([[0, "#3a3f44"], [0.45, "#8d949a"], [0.7, "#b5bbc0"], [1, "#70777d"]])}</radialGradient>`
    + `<linearGradient id="lens" x1="0" y1="1" x2=".6" y2="0">${stops([[0, "#ffffff"], [0.45, "#c8d3da"], [1, "#6f7c86"]])}</linearGradient>`
    + `<linearGradient id="tail" x1="0" y1="1" x2="0" y2="0">${stops([[0, "#ff6a55"], [0.35, "#c21a1c"], [1, "#5b0a0e"]])}</linearGradient>`
    + `<filter id="soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="14"/></filter>`
    + `<filter id="wide" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="36"/></filter>`
    + `<filter id="far"><feGaussianBlur stdDeviation="2.2"/></filter><filter id="ground" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="9 4"/></filter>`
    + `<filter id="grit" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55 .9" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  2.2 0 0 0 -.95"/></filter>`
    + `<clipPath id="body">${body.replace(/ ?fill="[^"]*"/g, "")}</clipPath><clipPath id="panes">${car.glass.map((d) => `<path d="${d}"/>`).join("")}</clipPath>`;

  const background = `<rect width="1200" height="675" fill="url(#sky)"/><g filter="url(#far)">${scene.mountains}</g><rect width="1200" height="520" fill="url(#sun)"/>`
    + `<rect y="496" width="1200" height="179" fill="url(#asphalt)"/><rect y="496" width="1200" height="179" filter="url(#grit)" opacity=".5"/>`
    + `<path d="M0 494h1200v6H0z" fill="#b7aa94" opacity=".7"/><path d="M0 505h1200v3H0z" fill="#e6dfcd" opacity=".55"/>`
    + range(6, (i) => p(`M${i * 230 - 60} 640h138l-14 13h-142z`, "#d8b45a", 'opacity=".85"')) + scene.sign;
  const shadow = `<ellipse cx="600" cy="${road + 5}" rx="${n1((car.length / 2) * car.scale + 6)}" ry="12" fill="#08090b" opacity=".72" filter="url(#ground)"/>`
    + car.axles.map((x) => `<ellipse cx="${n1(x0 + x * car.scale)}" cy="${road + 2}" rx="${n1(car.tyre * car.scale * 0.72)}" ry="4.5" fill="#030405" opacity=".9" filter="url(#ground)"/>`).join("");
  const vehicle = car.behind + body
    + `<g clip-path="url(#body)">${s(car.crease, "#ffffff", 34, 'opacity=".75" filter="url(#soft)"')}${s(car.crease, "#ffffff", 6, 'opacity=".6"')}`
    + `<g transform="translate(0 -70)">${s(car.crease, "#0d1218", 60, 'opacity=".28" filter="url(#wide)"')}</g>`
    + arches.map((a) => s(a.lip, "#0c1014", 60, 'opacity=".35" filter="url(#wide)"')).join("")
    + `<rect x="-100" y="0" width="${car.length + 200}" height="${top + 50}" fill="url(#ends)"/></g>`
    + arches.map((a) => p(a.d, "#07080a") + s(a.lip, "#f4f7f8", 7, 'opacity=".55"') + s(a.lip, "#0a0c0e", 5, 'opacity=".8" transform="translate(0 -5)"')).join("")
    // Cabin first, then tinted glass with the sky in it.
    + car.glass.map((d) => p(d, "#12171b")).join("") + `<g clip-path="url(#panes)">${car.cabin}</g>`
    + car.glass.map((d) => p(d, "url(#glass)") + s(d, "#090b0d", 14) + s(d, "#c9d0d4", 3, 'opacity=".5"')).join("")
    + car.gaps.map((d) => s(d, "#0b0e11", 8, 'opacity=".85"') + s(d, "#ffffff", 3, 'opacity=".4" transform="translate(7 -3)"')).join("")
    + car.details + car.axles.map((x) => wheel(x, car.tyre, car.rim, car.rimStyle)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675"><defs>${defs}</defs>${background}${shadow}`
    + `<g transform="translate(${n1(x0)} ${road}) scale(${car.scale} -${car.scale})">${vehicle}</g></svg>\n`;
}

const paint = (d: string) => p(d, "url(#paint)");
const seat = (x: number, y: number, h: number, color: string) =>
  p(`M${x} ${y}L${x + 70} ${y + h * 0.62}Q${x + 85} ${y + h * 0.7} ${x + 150} ${y + h * 0.7}Q${x + 215} ${y + h * 0.66} ${x + 215} ${y}z`, color) + p(`M${x + 85} ${y + h * 0.72}h95q18 0 16 ${h * 0.12}t-22 ${h * 0.15}h-70q-20 0 -22 -${h * 0.15}t3 -${h * 0.12}z`, color);

/** Gloss paint in one colour: sky on the roof and shoulder, the horizon at `mid`, then the road's reflection down to the sill. */
const gloss = ([light, base, deep, dark]: string[], [roof, belt, mid, sill]: number[]): Profile["paint"] =>
  [[roof, light], [roof - 90, base], [belt + 60, base], [belt, light], [belt - 110, base], [mid + 50, deep], [mid - 30, base], [(mid + sill) / 2, deep], [sill, dark]];
const mirror = (x: number, y: number, fill = "url(#paint)") =>
  p(`M${x} ${y}C${x - 10} ${y + 65} ${x + 40} ${y + 105} ${x + 140} ${y + 100}C${x + 188} ${y + 96} ${x + 198} ${y + 58} ${x + 184} ${y + 12}C${x + 140} ${y - 10} ${x + 60} ${y - 14} ${x} ${y}z`, fill, 'stroke="#14181b" stroke-width="6"')
  + s(`M${x + 34} ${y + 76}C${x + 80} ${y + 90} ${x + 120} ${y + 88} ${x + 160} ${y + 76}`, "#fff", 8, 'opacity=".6"');
const pipe = (x: number, y: number) => p(`M${x} ${y}h150q12 0 12 25t-12 25h-150z`, "url(#chrome)", 'stroke="#22272b" stroke-width="4"');
const skirt = (from: number, to: number, y: number, fill: string) => p(`M${from} ${y}H${to}L${to + 8} ${y + 48}H${from - 8}z`, fill) + s(`M${from - 6} ${y + 48}H${to + 6}`, "#fff", 5, 'opacity=".35"') + p(`M${from - 10} ${y - 34}h${to - from + 20}v36h-${to - from + 20}z`, "#0f1214");

export const profiles: Record<string, Profile> = {
  "mercedes-r170": {
    length: 4010, scale: 0.232, axles: [790, 3190], tyre: 312, rim: 222, rimStyle: "alloy", arch: 352, sill: 216,
    paint: [[1285, "#f4f7f8"], [1190, "#c4ccd2"], [960, "#eef2f4"], [880, "#dfe5e8"], [790, "#aab4bb"], [640, "#87929a"], [570, "#737d85"], [490, "#959390"], [400, "#878583"], [290, "#5c5d5f"], [200, "#2f3235"]],
    panels: [paint("M70 215C25 260 6 340 6 430C6 540 34 610 120 655C360 752 830 860 1330 905C1520 1008 1740 1150 1925 1222C2100 1285 2340 1292 2490 1246C2690 1178 2850 1060 3000 962C3300 950 3690 936 3900 912C3968 884 3986 800 3992 700C4012 600 4014 440 3984 330C3962 252 3900 215 3820 212z")],
    glass: ["M1590 930C1720 1022 1850 1112 1975 1170C2090 1216 2260 1222 2395 1204L2455 944z", "M2478 1192C2590 1158 2690 1078 2790 972L2520 950z"],
    crease: "M130 668C480 790 900 835 1400 862C2200 895 3000 905 3930 868",
    gaps: ["M1430 880C1408 760 1412 560 1452 322L2520 322C2590 420 2630 560 2618 930", "M210 700C230 640 330 560 432 520", "M3010 958C3120 900 3500 890 3900 905", "M3560 480C3700 470 3860 470 3990 478"],
    behind: "",
    cabin: seat(2030, 880, 300, "#2c2f33") + s("M2300 930C2310 1090 2330 1130 2390 1130", "#aeb6bb", 26) + s("M1820 940L1900 1035", "#0a0c0e", 24) + p("M1600 900h260l-60 90z", "#1c2024"),
    details: // lamps, sill, strip, handle, mirror, tail pipes
      p("M92 600C120 655 220 712 372 742C392 690 372 622 300 588C220 560 120 560 92 600z", "url(#lens)", 'stroke="#1b1f23" stroke-width="9"')
      + c(178, 622, 38, "#e9f0f4", 'stroke="#59636b" stroke-width="7"') + c(285, 655, 42, "#f7fbfd", 'stroke="#59636b" stroke-width="7"') + c(272, 668, 13, "#fff")
      + s("M112 615C180 672 270 706 362 724", "#fff", 7, 'opacity=".85"') + p("M400 566h70q14 0 14 14t-14 14h-70z", "#e08a2a")
      + p("M14 330C60 352 230 352 330 330L300 262C200 250 80 250 36 268z", "#0c0e10") + s("M20 392C140 408 290 408 420 396", "#30363b", 8, 'opacity=".7"')
      + p("M1150 236L2830 236L2840 282C2300 300 1700 300 1140 282z", "#6b7278") + s("M1150 284C1700 302 2300 302 2836 284", "#eef2f4", 6, 'opacity=".7"') + p("M1130 200h1720v38h-1720z", "#111417")
      + p("M1190 470L2790 482L2786 520L1186 508z", "#9ca6ad", 'stroke="#3a4147" stroke-width="4"') + s("M1192 505L2784 517", "#fff", 5, 'opacity=".7"')
      + p("M2330 740h180q22 0 22 24t-22 24h-180q-22 0 -22 -24t22 -24z", "#d4dbdf", 'stroke="#363d43" stroke-width="6"') + s("M2325 778h185", "#fff", 5)
      + p("M1610 915C1600 985 1650 1030 1760 1024C1810 1020 1822 980 1806 930C1760 906 1670 900 1610 915z", "url(#metal)", 'stroke="#20252a" stroke-width="6"') + s("M1640 1000C1690 1014 1740 1012 1786 1000", "#fff", 8, 'opacity=".8"')
      + p("M3730 640C3740 760 3790 850 3930 874C3974 820 3984 730 3984 640z", "url(#tail)", 'stroke="#22090b" stroke-width="7"') + p("M3745 700h238v34h-232z", "#e9a13a", 'opacity=".85"') + s("M3790 820C3830 846 3880 856 3925 858", "#ffd2c8", 7, 'opacity=".8"')
      + s("M3560 925C3700 940 3850 940 3950 920", "#8b949b", 20) + s("M3560 936C3700 950 3850 950 3945 930", "#fff", 5)
      + p("M3870 175h160q12 0 12 26t-12 26h-160z", "url(#chrome)", 'stroke="#22272b" stroke-width="4"') + c(3480, 700, 62, "none", 'stroke="#2b3136" stroke-width="5" opacity=".6"')
      + s("M2060 1243C2200 1264 2350 1262 2470 1226", "#fff", 9, 'opacity=".8"') + s("M1340 912C1530 1016 1745 1155 1928 1218", "#14181b", 22),
  },
  "toyota-hilux": {
    length: 4700, scale: 0.2, axles: [760, 3600], tyre: 378, rim: 212, rimStyle: "steel", arch: 452, sill: 372,
    paint: [[1785, "#ffffff"], [1700, "#e3e8ea"], [1240, "#ffffff"], [1140, "#f7f8f6"], [1040, "#dfe3e3"], [900, "#c4cacc"], [820, "#b0b6b8"], [740, "#c4bfb6"], [660, "#b5afa6"], [560, "#8b8780"], [480, "#55555a"]],
    panels: [
      paint("M36 560L22 1010C22 1062 38 1086 82 1096C430 1136 880 1164 1200 1184L1612 1700C1645 1744 1690 1764 1750 1770C1950 1786 2150 1786 2300 1770C2352 1762 2378 1736 2386 1690L2440 1176L2440 500L1180 500z"),
      paint("M2482 520V1150C2482 1166 2490 1174 2506 1174H4600C4624 1174 4634 1160 4634 1138V600C4634 545 4620 520 4585 520z"),
    ],
    glass: ["M1345 1212L1652 1648C1672 1676 1692 1688 1722 1688H2262C2290 1688 2302 1674 2304 1648L2336 1212z"],
    crease: "M40 1052C500 1072 1400 1090 2440 1096L4630 1100",
    gaps: ["M1262 1190L1244 640Q1244 560 1300 548H2290Q2340 556 2344 620L2350 1200", "M60 1092C500 1118 900 1132 1232 1144", "M1262 1190L1640 1722Q1660 1742 1700 1744H2290Q2330 1738 2336 1700L2350 1200", "M2520 1118H4610", "M4470 1170V530"],
    behind: // chassis rail, prop shaft, rear springs and mud flaps under the body
      p("M300 430H4560V520H300z", "#131517") + p("M1300 380H3300V404H1300z", "#24272a") + p("M1650 330h460v110h-460z", "#1b1d20")
      + s("M3020 470Q3600 330 4190 470", "#26292c", 34) + s("M3040 490Q3600 372 4170 490", "#3a3e42", 10) + p("M4080 260h34v300h-34z", "#0c0d0f") + p("M1226 280h30v260h-30z", "#0c0d0f") + s("M4180 420C4320 400 4400 380 4520 384", "#5a5550", 34)
      + p("M2440 540h42v560h-42z", "#0d0f11"),
    cabin: seat(1950, 1130, 420, "#4b4038") + s("M1560 1230L1690 1390", "#0b0d0f", 30) + p("M1360 1190h330l-90 110z", "#23262a") + p("M2250 1210h60v440h-50z", "#8d979d", 'opacity=".5"'),
    details:
      p("M30 700C24 820 20 930 24 1010H132C140 920 140 800 132 700z", "#15181b") + p("M34 776h104q16 0 16 16v158q0 16 -16 16h-108z", "url(#lens)", 'stroke="url(#metal)" stroke-width="12"') + s("M60 800v140M92 798v146", "#fff", 6, 'opacity=".7"')
      + p("M168 790h96q12 0 12 12v136q0 12 -12 12h-96z", "#e58b27", 'stroke="#5b3a12" stroke-width="6"') + s("M184 918h72M184 890h72M184 862h72M184 834h72", "#ffd08a", 6, 'opacity=".8"')
      + p("M-62 560Q-74 560 -74 576V668Q-74 686 -56 686H262Q290 684 290 660V590Q288 562 262 560z", "url(#chrome)", 'stroke="#1a1d20" stroke-width="6"') + p("M-66 606h352v26h-352z", "#121416")
      + p("M4600 540h120q16 0 16 16v74q0 16 -16 16h-120z", "url(#chrome)", 'stroke="#1a1d20" stroke-width="6"')
      // Side decal, with the wheel openings and door gaps left clear.
      + [["#b3261e", 0], ["#de6a1f", -44], ["#eab03a", -88]].map(([color, dy]) => p(`M1290 ${776 + Number(dy)}H2330v32H1290zM2500 ${776 + Number(dy)}H3060l20 32H2500zM4120 ${776 + Number(dy)}H4460v32H4100z`, String(color), 'opacity=".9"')).join("")
      + p("M1530 1206h30v286l-30 -44z", "#0c0e10") + p("M2130 984h150q16 0 16 24t-16 24h-150q-16 0 -16 -24t16 -24z", "#17191c", 'stroke="#8b9296" stroke-width="5"') + s("M2136 1022h140", "#dfe4e6", 5, 'opacity=".7"')
      + p("M1372 1230h40v46h-40z", "#14171a") + p("M1392 1262Q1376 1262 1376 1282V1432Q1376 1452 1396 1452H1500Q1522 1450 1522 1428V1284Q1520 1262 1500 1262z", "#1b1e21", 'stroke="#060708" stroke-width="6"') + s("M1398 1436h98", "#8f989d", 8, 'opacity=".7"')
      + p("M4548 660h66q12 0 12 12v232q0 12 -12 12h-66q-12 0 -12 -12v-232q0 -12 12 -12z", "url(#tail)", 'stroke="#1f0a0b" stroke-width="7"') + p("M4542 756h78v46h-78z", "#f1ede2", 'opacity=".9"') + p("M4542 838h78v34h-78z", "#e9942e", 'opacity=".9"')
      + s("M2500 1176H4620", "#23272a", 20) + s("M2500 1186H4620", "#e9eeee", 5, 'opacity=".8"') + range(5, (i) => p(`M${2620 + i * 440} 1118h52v18h-52z`, "#33383c"))
      + [760, 3600].map((x) => s(`M${x - 474} 330V378A474 474 0 0 0 ${x + 474} 378V330`, "#1a1c1f", 48) + s(`M${x - 340} 712A480 480 0 0 0 ${x + 330} 722`, "#9aa1a5", 8, 'opacity=".55"')).join("")
      + s("M1740 1756C1950 1770 2150 1770 2300 1756", "#fff", 10, 'opacity=".9"') + s("M1206 1190L1616 1704", "#15181b", 26) + c(2780, 900, 58, "none", 'stroke="#4a5054" stroke-width="6" opacity=".7"'),
  },
  "rx7-fd3s": {
    length: 4285, scale: 0.22, axles: [915, 3340], tyre: 314, rim: 224, rimStyle: "alloy", arch: 350, sill: 206,
    paint: gloss(["#ff8f80", "#c81f26", "#8f1219", "#2a0709"], [1235, 830, 560, 200]),
    panels: [paint("M80 200C30 235 8 300 10 380C12 470 60 540 170 590C420 730 700 806 940 812C1120 814 1260 820 1400 836C1600 925 1800 1080 1990 1168C2130 1226 2330 1238 2500 1208C2820 1150 3180 1020 3560 930C3800 918 4000 906 4160 885C4240 860 4275 780 4282 690C4290 560 4280 420 4250 320C4220 240 4150 205 4060 200z")],
    glass: ["M1650 862C1770 948 1900 1046 2020 1106C2140 1154 2300 1164 2440 1150L2505 884z", "M2530 1136C2700 1102 2880 1024 3010 930C2900 900 2700 890 2592 888z"],
    crease: "M190 560C520 706 860 766 1260 772C2000 780 2700 830 3300 852C3700 862 4000 850 4200 806",
    gaps: ["M1450 830C1412 690 1420 480 1476 300H2500C2620 410 2660 600 2588 886", "M240 612C420 640 560 700 640 770", "M560 556C420 486 240 440 40 428", "M3030 1052C3200 960 3420 910 3640 902", "M3700 470C3880 456 4080 456 4260 470"],
    behind: "",
    cabin: seat(2040, 810, 300, "#25282c") + s("M1850 880L1930 960", "#0a0c0e", 24) + p("M1650 850h250l-60 80z", "#1a1e22"),
    details: s("M330 646C430 706 560 752 690 768L720 744C590 716 450 670 370 624z", "#3a0508", 7, 'opacity=".8"') // closed pop-up lamp
      + p("M58 470C110 520 190 548 300 566L322 520C230 500 130 470 66 430z", "url(#lens)", 'stroke="#1b1f23" stroke-width="7"') + p("M216 520l106 26-10 26-96-24z", "#e58b27")
      + p("M22 300C100 340 260 346 372 326L344 246C230 232 110 236 52 262z", "#0b0d0f") + skirt(1290, 2965, 240, "#7d1016")
      + mirror(1640, 880) + p("M2520 700h20q40 60 34 150h-20q0 -90 -34 -150z", "#17191c", 'stroke="#5b0c11" stroke-width="5"')
      + p("M3850 660C3850 760 3900 812 4000 822L4246 806C4276 760 4284 700 4284 640L3900 632Q3852 632 3850 660z", "#1a0c0e", 'stroke="#0c0708" stroke-width="6"')
      + c(3975, 726, 66, "url(#tail)", 'stroke="#40090c" stroke-width="6"') + c(4140, 722, 62, "url(#tail)", 'stroke="#40090c" stroke-width="6"') + s("M3900 800C4000 812 4140 808 4240 792", "#fff", 7, 'opacity=".45"')
      + p("M3640 915L3700 1000H3780L3750 908z", "#7d1016") + p("M3620 990C3780 1030 4020 1060 4270 1062L4290 1026C4080 1018 3840 992 3650 960z", "url(#paint)", 'stroke="#2a0709" stroke-width="7"') + p("M4120 890L4140 1040H4200L4190 880z", "#7d1016") + s("M3660 994C3840 1026 4060 1046 4260 1050", "#fff", 7, 'opacity=".6"')
      + pipe(4120, 176) + c(3540, 700, 60, "none", 'stroke="#4a070b" stroke-width="5" opacity=".7"')
      + s("M2060 1176C2180 1208 2340 1212 2490 1190", "#fff", 9, 'opacity=".7"') + s("M1412 846C1605 934 1806 1088 1990 1164", "#101316", 20),
  },
  "bmw-e30-m50": {
    length: 4325, scale: 0.22, axles: [745, 3315], tyre: 305, rim: 206, rimStyle: "multi", arch: 344, sill: 226,
    paint: gloss(["#a9bfe8", "#2f4a8c", "#1c2f5f", "#0a1022"], [1375, 850, 560, 220]),
    panels: [paint("M96 230L70 520L50 660C50 730 70 762 120 772C520 836 940 882 1370 906L1800 1300C1850 1342 1900 1358 1970 1364C2250 1384 2560 1380 2760 1356C2830 1344 2870 1320 2920 1276L3290 978C3620 976 3940 966 4180 950C4226 944 4240 926 4244 890L4262 540L4236 230z")],
    glass: ["M1520 936L1868 1258C1892 1280 1920 1288 1960 1290L2424 1302L2436 956z", "M2478 958L2466 1302C2600 1304 2700 1296 2760 1278C2800 1262 2830 1240 2860 1212L3056 1038L3000 966z"],
    crease: "M70 716C600 790 1400 826 2400 836C3200 842 3800 836 4236 822",
    gaps: ["M1420 910L1398 640Q1390 330 1420 300H2360Q2420 320 2440 420L2452 950", "M110 700C520 760 900 800 1370 838", "M3300 940C3600 932 3950 924 4220 906", "M560 832V640"],
    behind: "",
    cabin: seat(1960, 880, 360, "#2b2723") + seat(2560, 860, 260, "#26221f") + s("M1720 950L1810 1060", "#0a0c0e", 24) + p("M1520 930h270l-60 100z", "#1c2024"),
    details: p("M36 560H92V742H60Q40 742 38 720z", "#0e1012") + p("M88 594C46 600 34 630 34 652C34 676 48 704 88 710z", "url(#lens)", 'stroke="#14171a" stroke-width="8"')
      // Bumpers, rub strip and window trim: the period black rubber and chrome.
      + p("M20 318Q-4 326 -4 356V488Q-4 512 24 514H392L402 420L380 318z", "url(#paint)", 'stroke="#0a0f1e" stroke-width="6"') + p("M-8 420h406v44h-406z", "#131518") + s("M-6 468h402", "url(#chrome)", 10) + p("M250 478h110v28h-110z", "#e58b27")
      + p("M40 236H400L380 314H24z", "#101317") + p("M3680 318H4290Q4326 326 4326 356V488Q4326 512 4296 514H3668L3660 420z", "url(#paint)", 'stroke="#0a0f1e" stroke-width="6"') + p("M3662 420h668v44h-668z", "#131518") + s("M3664 468h664", "url(#chrome)", 10)
      + p("M1106 500H2960V546H1100z", "#131518") + s("M1106 548H2956", "#cfd6db", 5, 'opacity=".6"') + skirt(1110, 2950, 256, "#162449")
      + s("M1506 930L2440 946L2996 956L3074 1040", "#c8d0d5", 9, 'opacity=".85"') + mirror(1510, 950, "#1b1e22")
      + p("M2170 730h180q14 0 14 24t-14 24h-180q-14 0 -14 -24t14 -24z", "#15171a", 'stroke="#7f8b9d" stroke-width="5"')
      + p("M4122 590H4252L4240 850H4122Q4110 850 4110 836V604Q4110 590 4122 590z", "url(#tail)", 'stroke="#1f0a0b" stroke-width="7"') + p("M4112 760h132l-4 60h-128z", "#e9942e", 'opacity=".9"')
      + p("M3860 948C3980 975 4120 990 4250 992L4252 962L4180 944z", "url(#paint)", 'stroke="#0a0f1e" stroke-width="6"')
      + pipe(4140, 190)
      + s("M1900 1338C2200 1364 2560 1362 2780 1334", "#fff", 9, 'opacity=".7"') + s("M1382 914L1808 1304", "#101316", 22) + s("M2936 1262L3286 984", "#101316", 16),
  },
  "nissan-280sx": {
    length: 4420, scale: 0.216, axles: [960, 3280], tyre: 312, rim: 200, rimStyle: "alloy", arch: 348, sill: 226,
    paint: gloss(["#f0c998", "#94602f", "#5e3a19", "#1f1208"], [1290, 830, 550, 220]),
    panels: [paint("M110 230L60 420L70 590C80 650 110 676 170 694C640 806 1160 872 1690 894C1880 1010 2030 1130 2170 1212C2260 1268 2380 1288 2500 1282C2760 1262 3180 1110 3700 944C3900 926 4080 924 4230 930C4270 928 4284 900 4288 860L4340 520L4290 230z")],
    glass: ["M1880 926C2010 1020 2120 1104 2210 1156C2290 1200 2380 1214 2470 1212L2530 940z", "M2580 1202C2780 1170 2980 1084 3170 968L2636 944z"],
    crease: "M90 630C700 740 1500 796 2400 806C3200 812 3800 812 4280 800",
    gaps: ["M1730 890L1700 620Q1694 330 1730 300H2470C2590 360 2640 480 2590 940", "M190 680C660 780 1180 840 1660 850", "M3180 1100C3400 1010 3600 940 3780 916", "M70 560C600 570 1200 574 1690 574M2620 574H4320"],
    behind: "",
    cabin: seat(2200, 850, 320, "#4a3421") + s("M2060 930L2140 1030", "#0a0c0e", 24) + p("M1880 915h260l-60 90z", "#241b13"),
    details: p("M150 560C150 640 190 690 260 712L452 750C470 690 456 610 420 560z", "#1d130a", 'stroke="#2a1809" stroke-width="6"') + p("M330 570C390 580 420 640 412 700L372 716C318 690 300 620 330 570z", "url(#lens)", 'stroke="#d5dade" stroke-width="8"') // lamp set back in its scoop
      + p("M20 330Q-6 338 -6 366V498Q-6 520 22 522H470L480 430L462 330z", "url(#chrome)", 'stroke="#1a1d20" stroke-width="6"') + p("M-10 404h486v44h-486z", "#141619") + p("M500 588h90v36h-90z", "#e58b27", 'stroke="#3a2410" stroke-width="4"')
      + p("M90 236H480L462 322H60z", "#14110e") + p("M3760 330H4390Q4424 338 4424 366V498Q4424 520 4394 522H3740L3730 430z", "url(#chrome)", 'stroke="#1a1d20" stroke-width="6"') + p("M3734 404h694v44h-694z", "#141619")
      + p("M1326 426H2914V466H1322z", "#141619") + s("M1326 470H2912", "#e6ebee", 6, 'opacity=".7"') + skirt(1330, 2900, 256, "#4a2d13")
      + s("M1866 920L2536 936L3190 966C2990 1090 2790 1184 2580 1216C2440 1236 2290 1220 2200 1164z", "#d9dfe2", 9, 'opacity=".85"') + mirror(1850, 946)
      + p("M2290 700h170q14 0 14 22t-14 22h-170q-14 0 -14 -22t14 -22z", "url(#chrome)", 'stroke="#2a1a0c" stroke-width="5"')
      + range(4, (i) => p(`M${1330 + i * 62} 650l24 90h26l-24 -90z`, "#1a120a")) + s("M2690 1010L2760 1140M2760 1012L2830 1118M2830 1008L2890 1090", "#15181b", 14)
      + p("M4190 590H4326L4296 830H4190Q4176 830 4176 814V606Q4176 590 4190 590z", "url(#tail)", 'stroke="#1f0a0b" stroke-width="7"') + p("M4178 690h134l-8 54h-126z", "#e9942e", 'opacity=".9"') + p("M3900 600h90v36h-90z", "#b3201f", 'stroke="#3a1010" stroke-width="4"')
      + pipe(4200, 196) + c(3700, 720, 60, "none", 'stroke="#38220f" stroke-width="5" opacity=".7"')
      + s("M2240 1236C2340 1264 2460 1264 2580 1244", "#fff", 9, 'opacity=".7"') + s("M1702 902C1890 1018 2036 1134 2176 1210", "#101316", 22),
  },
  "mazda-rx8-13b-msp": {
    length: 4435, scale: 0.216, axles: [835, 3535], tyre: 328, rim: 246, rimStyle: "dark", arch: 366, sill: 212,
    paint: gloss(["#ff9284", "#cc2229", "#92141b", "#2a0709"], [1340, 900, 580, 206]),
    panels: [paint("M90 206C36 240 10 320 12 410C16 520 60 600 170 660C330 772 560 850 830 862C1010 866 1180 880 1340 924C1540 1040 1740 1180 1930 1262C2080 1326 2280 1344 2480 1330C2820 1296 3140 1150 3420 1012C3680 1004 3960 1010 4200 1014C4300 1000 4370 940 4400 850C4440 720 4444 500 4410 360C4384 250 4320 210 4230 206z")],
    glass: ["M1620 954C1740 1040 1870 1132 1980 1186C2100 1244 2260 1262 2400 1258L2424 984z", "M2466 1256C2640 1240 2790 1196 2920 1124L2900 1002L2478 986z", "M2954 1106C3040 1060 3110 1024 3160 1000L2936 996z"],
    crease: "M200 640C420 780 680 822 960 812C1500 806 2300 850 3000 880C3500 900 4000 912 4350 870",
    gaps: ["M1450 920C1400 760 1404 480 1446 306H2400Q2440 500 2446 984", "M2446 306H2880C2960 470 3010 560 3060 640C3080 760 3010 900 2930 1000", "M330 756C560 800 820 806 1100 836C1200 848 1280 870 1350 906", "M3440 996C3700 970 3960 976 4220 984", "M3930 520C4080 506 4260 506 4420 520"],
    behind: "",
    cabin: seat(2010, 910, 330, "#24272b") + seat(2590, 900, 260, "#1f2226") + s("M1820 980L1900 1080", "#0a0c0e", 24) + p("M1620 945h270l-60 90z", "#1a1e22"),
    details: p("M108 560C150 640 270 716 500 772C520 716 480 650 390 610C290 566 160 540 108 560z", "url(#lens)", 'stroke="#16191c" stroke-width="9"') + c(220, 618, 36, "#e9f0f4", 'stroke="#454e55" stroke-width="8"') + c(340, 662, 44, "#f7fbfd", 'stroke="#454e55" stroke-width="8"') + c(328, 676, 13, "#fff") + p("M414 664l72 58-6 36-80-30z", "#e58b27")
      + p("M20 310C90 356 260 366 380 340L352 248C230 232 110 236 56 262z", "#0b0d0f") + c(330, 440, 34, "url(#lens)", 'stroke="#14171a" stroke-width="10"')
      + p("M1230 640L1376 662L1364 734L1240 716z", "#0d0f11", 'stroke="#5b0c11" stroke-width="5"') + s("M1244 680L1366 698", "#8f979d", 8)
      + skirt(1228, 3140, 246, "#80121a") + s("M1500 420C2000 390 2500 392 2960 440", "#fff", 10, 'opacity=".22"') + mirror(1610, 966)
      + p("M2190 800h180q18 0 18 24t-18 24h-180q-18 0 -18 -24t18 -24z", "url(#paint)", 'stroke="#4a070b" stroke-width="6"') + s("M2190 838h176", "#fff", 5, 'opacity=".7"')
      + p("M4050 740C4070 860 4150 930 4300 930C4370 890 4402 820 4412 720L4110 690Q4048 694 4050 740z", "#d9dfe2", 'stroke="#22090b" stroke-width="7"') + c(4170, 810, 66, "url(#tail)", 'stroke="#5b0a0e" stroke-width="6"') + c(4308, 800, 58, "url(#tail)", 'stroke="#5b0a0e" stroke-width="6"') + s("M4110 880C4170 914 4230 920 4290 916", "#fff", 7, 'opacity=".8"')
      + p("M3880 1006C4030 1050 4200 1078 4360 1080L4378 1040C4310 1020 4250 1010 4200 1006z", "url(#paint)", 'stroke="#2a0709" stroke-width="7"') + s("M3960 1034C4090 1060 4220 1070 4345 1070", "#fff", 6, 'opacity=".6"')
      + pipe(4270, 176) + c(3760, 760, 62, "none", 'stroke="#4a070b" stroke-width="5" opacity=".7"')
      + s("M2020 1272C2160 1314 2320 1320 2480 1308", "#fff", 9, 'opacity=".7"') + s("M1354 934C1550 1050 1750 1188 1930 1256", "#101316", 22),
  },
};
