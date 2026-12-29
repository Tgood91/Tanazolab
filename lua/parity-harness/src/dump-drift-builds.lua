-- dump-drift-builds.lua — runs the drift build files and prints them as golden JSON.
-- From lua/parity-harness, check:  lua src/dump-drift-builds.lua | diff - golden/drift-builds.json
-- Regenerate only when a build changes on purpose, and say why in the commit.
local cars = "../../calgary-gta/vehicles/"
local files = {
  { "silvia-s15-drift", "SilviaS15Drift" },
  { "180sx-rps13-drift", "Nissan180sxDrift" },
  { "skyline-er34-drift", "SkylineEr34Drift" },
  { "lancer-evo-vi-drift", "LancerEvoViDrift" },
  { "cavalier-z24", "CavalierZ24Builds" },
}

-- The builds hold only strings, numbers, booleans and tables with named keys; anything else is an error.
local function encode(value, indent)
  local kind = type(value)
  if kind == "string" then
    return '"' .. value:gsub('[%c"\\]', function(c)
      return (c == '"' or c == "\\") and "\\" .. c or string.format("\\u%04x", c:byte())
    end) .. '"'
  elseif kind == "number" then
    return string.format("%.14g", value)
  elseif kind == "boolean" then
    return tostring(value)
  end
  assert(kind == "table", "cannot encode a " .. kind)
  local keys, lines = {}, {}
  for key in pairs(value) do
    assert(type(key) == "string", "expected a named key")
    keys[#keys + 1] = key
  end
  table.sort(keys)
  for _, key in ipairs(keys) do
    lines[#lines + 1] = indent .. "  " .. encode(key) .. ": " .. encode(value[key], indent .. "  ")
  end
  return "{\n" .. table.concat(lines, ",\n") .. "\n" .. indent .. "}"
end

local builds = {}
for _, entry in ipairs(files) do
  dofile(cars .. entry[1] .. ".lua")
  for _, build in ipairs(assert(_G[entry[2]], entry[2] .. " is missing")) do
    builds[#builds + 1] = "  " .. encode(build, "  ")
  end
end
print("[\n" .. table.concat(builds, ",\n") .. "\n]")
