// realistic.ts — realistic side views for the car posters. draw-cars.ts uses these instead of the flat art where a model has one.
// Everything on the car is drawn in millimetres: x runs from the nose, y up from the road. Proportions only, no badges.
type Rim = "alloy" | "steel";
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
  const alloy = c(0, 0, rim, "#0b0d10") + c(0, 0, rim * 0.72, "url(#disc)") + c(0, 0, rim * 0.72, "none", 'stroke="#5b6167" stroke-width="3"')
    + range(30, (i) => c(Math.cos(i * 0.2094) * rim * (i % 2 ? 0.6 : 0.5), Math.sin(i * 0.2094) * rim * (i % 2 ? 0.6 : 0.5), 4, "#24282c"))
    + p(`M${polar(152, rim * 0.78)}A${rim * 0.78} ${rim * 0.78} 0 0 1 ${polar(208, rim * 0.78)}L${polar(204, rim * 0.44)}A${rim * 0.44} ${rim * 0.44} 0 0 0 ${polar(156, rim * 0.44)}z`, "#3b4046", 'stroke="#15181b" stroke-width="3"')
    + range(5, (i) => { // five spokes, each with a lit and a shaded edge
      const a = 90 + i * 72;
      return p(`M${polar(a - 30, rim * 0.26)}Q${polar(a - 9, rim * 0.5)} ${polar(a - 13, rim * 0.95)}L${polar(a + 13, rim * 0.95)}Q${polar(a + 9, rim * 0.5)} ${polar(a + 30, rim * 0.26)}z`, "url(#metal)", 'stroke="#33383d" stroke-width="4"')
        + s(`M${polar(a - 8, rim * 0.42)}L${polar(a - 9, rim * 0.9)}`, "#fff", 5, 'opacity=".65"') + s(`M${polar(a + 9, rim * 0.42)}L${polar(a + 10, rim * 0.9)}`, "#3d4349", 5, 'opacity=".55"');
    })
    + c(0, 0, rim * 0.95, "none", `stroke="url(#metal)" stroke-width="${n1(rim * 0.09)}"`) + c(0, 0, rim * 0.99, "none", 'stroke="#24282c" stroke-width="3"')
    + c(0, 0, rim * 0.29, "url(#metal)") + range(5, (i) => `<g transform="rotate(${i * 72 + 36})">${c(rim * 0.2, 0, 8, "#23272b")}</g>`) + c(0, 0, rim * 0.12, "#4a5057", 'stroke="#d5dade" stroke-width="3"');
  const steel = c(0, 0, rim, "url(#enamel)") + c(0, 0, rim * 0.93, "none", 'stroke="#8d9397" stroke-width="6"') + c(0, 0, rim * 0.86, "url(#dish)")
    + range(8, (i) => `<g transform="rotate(${i * 45 + 22.5})">${p(`M${n1(rim * 0.5)} -${n1(rim * 0.12)}Q${n1(rim * 0.64)} -${n1(rim * 0.2)} ${n1(rim * 0.78)} -${n1(rim * 0.19)}Q${n1(rim * 0.84)} 0 ${n1(rim * 0.78)} ${n1(rim * 0.19)}Q${n1(rim * 0.64)} ${n1(rim * 0.2)} ${n1(rim * 0.5)} ${n1(rim * 0.12)}z`, "#0d0f11", 'stroke="#f4f5f3" stroke-width="5"')}</g>`)
    + c(0, 0, rim * 0.4, "url(#enamel)", 'stroke="#9aa0a3" stroke-width="3"') + range(6, (i) => `<g transform="rotate(${i * 60})">${c(rim * 0.31, 0, 11, "url(#metal)", 'stroke="#2d3135" stroke-width="3"')}</g>`)
    + c(0, 0, rim * 0.19, "url(#metal)", 'stroke="#24282c" stroke-width="5"') + c(0, 0, rim * 0.1, "#2a2e32");
  return `<g transform="translate(${x} ${R})">${tyre}${style === "alloy" ? alloy : steel}</g>`;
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
};
