# Calgary GTA — Z-Fighting / 3D Glitch Prevention Rules (2026-12-19)
Source: Tanaz's diagram. Quick rule: two surfaces in the same 3D space =
Z-fight inevitable. Separate 2–5mm or use depth bias = fixes 95%.

## Branch 1 — Modeling & asset rules
- Coplanar spacing: decals/signs/surface details offset +2mm to +5mm outward
- Boolean merging & topology cleanup: remove hidden interior faces, fuse overlaps
- Strict grid snapping: modular grid alignment, no unaligned penetration

## Branch 2 — Engine & camera config
- Raise near clip plane (~0.15m) — prevents depth buffer compression
- Reversed-Z & 32-bit floating depth for open-world distances
- Depth bias / polygon offset shaders for decals (road markings on asphalt)

## Branch 3 — Open-world level design
- Screen-space / projected decals instead of flat overlapping mesh geometry
- Terrain cutting & road fitting: roads never sink into terrain; terrain cuts / spline geometry
- Visual mesh vs invisible collision shell: low-poly colliders, no clipping into walls/vehicles

## Branch 4 — Distance & performance (LOD)
- Clean LOD hierarchy: no simultaneous overlapping LOD meshes in transitions
- Backface culling & hidden face removal: strip underground foundations/internal faces
- Culling & occlusion volume guards: distant overlapping meshes don't draw over each other

## Applied to Calgary GTA
- Side-road texture: dashes/edge lines are in the diffuse (no decal mesh = no fight);
  any added markings use polygon offset, never coplanar planes
- Downtown facades: signs offset 2–5mm; grid = glass, paving = facades/pathways
- Hwy 1 / Coquihalla: road spline fitted to terrain, terrain cut under roadbed
- Vehicles: visual mesh + invisible collision shell; LOD swaps non-overlapping
