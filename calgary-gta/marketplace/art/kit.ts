// kit.ts — SVG helpers shared by the weapon and car posters.
export const INK = "#0c0f14";

export const shape = (d: string, fill: string, width = 5) =>
  `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
export const flat = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
export const line = (d: string, color: string, width = 4) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const dot = (x: number, y: number, r: number, fill: string, width = 3) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`;
export const box = (x: number, y: number, w: number, h: number, r = 0) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}z`;

/** A full poster: background, then the art as a die-cut sticker. */
export function poster(background: string, art: string, transform: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675">`
    + `<defs><pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="6" cy="6" r="2" fill="${INK}" opacity=".28"/></pattern>`
    // One pale keyline around the whole weapon lifts it off the background, like a die-cut sticker.
    + `<filter id="cut" x="-5%" y="-5%" width="110%" height="115%"><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="fat"/><feFlood flood-color="#fbf4e4"/><feComposite in2="fat" operator="in" result="edge"/><feOffset in="fat" dx="10" dy="14" result="drop"/><feFlood flood-color="${INK}" flood-opacity=".45"/><feComposite in2="drop" operator="in" result="shade"/><feMerge><feMergeNode in="shade"/><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`
    + `${background}<g filter="url(#cut)" transform="${transform}">${art}</g></svg>\n`;
}
