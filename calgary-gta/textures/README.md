# Calgary GTA — Textures

## Side-road asphalt (tileable)
- `side-road-asphalt-diffuse-tileable.png` — 1024×1024, dark asphalt,
  mustard edge lines, 2 centre dashes per tile, wheel tracks.
  Wiring: tileLengthM 24, repeatX = 1, repeatY = roadLengthM / 24.
  Dashes/edge lines live in the diffuse — no decal mesh, no Z-fight.
- `side-road-tiling-proof.png` — 3-tile proof.

## Rules
- `Z-FIGHTING-RULES.md` — micro-offset 2–5mm / depth bias, near clip
  ~0.15m, reversed-Z, projected decals, terrain-cut road fitting,
  visual mesh vs collision shell, clean LOD.
- Texture rule: paving patterns = facades/pathways as-is; natural
  terrain (badlands, beaches, rock) break joints or scale way up.
  Grid = glass, smooth pale blue = ice.
