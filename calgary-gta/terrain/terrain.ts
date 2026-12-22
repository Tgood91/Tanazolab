// terrain.ts v2 — placed heightmap instances, NOT tiled textures.
// Muse picks (veto freely): footprint, heightScale, edgeFade, segments.
export const INSTANCES = {
  peakSnow: { role: "rockies", heightMap: "peak-snow-height.png",
    footprintM: 3200, heightScaleM: 900, edgeFade: 0.18, segments: 128 },
  ridgeGreen: { role: "foothills", heightMap: "ridge-green-height.png",
    footprintM: 2400, heightScaleM: 450, edgeFade: 0.22, segments: 128 },
} as const;
export type InstanceId = keyof typeof INSTANCES;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// 0 at the border, 1 in the interior — melts the heightmap edge into the base
// plane so a non-tileable terrain can sit in the world without a cliff seam.
export function edgeFade(u: number, v: number, fade: number): number {
  const d = Math.min(u, v, 1 - u, 1 - v);
  return smooth(d / fade);
}

// normalizedHeight: 0..1 from the converted PNG heightmap (never the preview jpg)
export function sampleHeight(id: InstanceId, normalizedHeight: number,
                             u: number, v: number, baseElevationM: number): number {
  const inst = INSTANCES[id];
  return baseElevationM + clamp01(normalizedHeight) * inst.heightScaleM
       * edgeFade(u, v, inst.edgeFade);
}

// Colour comes from elevation+slope in the shader, not from the preview render
// (the lime-green preview is a preview material, not albedo).
export function surfaceBand(elevationM: number, slope01: number): string {
  if (slope01 >= 0.65) return "rock";
  if (elevationM >= 2200) return "snow";
  if (elevationM >= 1100) return "foothill";
  return "prairie";
}
