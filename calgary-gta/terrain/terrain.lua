-- terrain.lua v2 — placed heightmap instances, NOT tiled textures.
-- Muse picks (veto freely): footprint, heightScale, edgeFade, segments.
local Terrain = {}

Terrain.INSTANCES = {
  peakSnow = { role = "rockies", heightMap = "peak-snow-height.png",
    footprintM = 3200, heightScaleM = 900, edgeFade = 0.18, segments = 128 },
  ridgeGreen = { role = "foothills", heightMap = "ridge-green-height.png",
    footprintM = 2400, heightScaleM = 450, edgeFade = 0.22, segments = 128 },
}

local function clamp01(x) return math.min(1, math.max(0, x)) end
local function smooth(x)
  local t = clamp01(x)
  return t * t * (3 - 2 * t)
end

function Terrain.edgeFade(u, v, fade)
  local d = math.min(u, v, 1 - u, 1 - v)
  return smooth(d / fade)
end

function Terrain.sampleHeight(id, normalizedHeight, u, v, baseElevationM)
  local inst = Terrain.INSTANCES[id]
  return baseElevationM + clamp01(normalizedHeight) * inst.heightScaleM
       * Terrain.edgeFade(u, v, inst.edgeFade)
end

function Terrain.surfaceBand(elevationM, slope01)
  if slope01 >= 0.65 then return "rock" end
  if elevationM >= 2200 then return "snow" end
  if elevationM >= 1100 then return "foothill" end
  return "prairie"
end

return Terrain
