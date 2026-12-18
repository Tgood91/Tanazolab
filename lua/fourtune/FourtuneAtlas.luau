--!strict
-- FourtuneAtlas.luau — Fourtune island height model, Luau port.
-- Mt. Fuugee summit capped at 3,776 m (Mount Fuji). Nothing taller. Ever.
-- Island doubled x2 in width/length, heights unchanged. Schematic, not surveyed.

export type Peak = { name: string, x: number, y: number, height: number, radius: number }

local FourtuneAtlas = {}

FourtuneAtlas.SUMMIT_M = 3776
FourtuneAtlas.SNOWLINE_M = 2200
FourtuneAtlas.BOUNDS = { minX = -4400, maxX = 4800, minY = -4400, maxY = 14000 }
FourtuneAtlas.GEEPEE_BORDER_Y = 6000
FourtuneAtlas.CHICAGO_BORDER_Y = 11000

-- Cities: Atlanta 1017 south, GeePee mid-east, Chicago 312 north, Mt. Fuugee between.
FourtuneAtlas.CITIES = {
	{ name = "Atlanta", code = 1017, x = 0, y = -2000 },
	{ name = "GeePee", code = 0, x = 2400, y = 5000 },
	{ name = "Chicago", code = 312, x = 0, y = 12000 },
	{ name = "Northline", code = 0, x = -1200, y = 9000 },
}

-- Massif + five foothills step elevation down to the plains.
FourtuneAtlas.PEAKS: { Peak } = {
	{ name = "Mt. Fuugee", x = 0, y = 8000, height = 3776, radius = 2600 },
	{ name = "Wilderness Shoulder", x = -2200, y = 8600, height = 1016, radius = 1400 },
	{ name = "SE Foothill", x = 1800, y = 6800, height = 964, radius = 1300 },
	{ name = "Nose Hill", x = -600, y = 9400, height = 710, radius = 1100 },
	{ name = "East Foothill", x = 2600, y = 8200, height = 708, radius = 1100 },
	{ name = "South Foothill", x = 400, y = 6000, height = 690, radius = 1100 },
}

local function falloff(distance: number, radius: number): number
	if distance >= radius then
		return 0
	end
	local t = 1 - distance / radius
	return t * t * (3 - 2 * t) -- smoothstep
end

function FourtuneAtlas.heightAt(x: number, y: number): number
	local h = 0
	for _, peak in FourtuneAtlas.PEAKS do
		local dx, dy = x - peak.x, y - peak.y
		local d = math.sqrt(dx * dx + dy * dy)
		h = math.max(h, peak.height * falloff(d, peak.radius))
	end
	return math.min(h, FourtuneAtlas.SUMMIT_M) -- hard ceiling
end

function FourtuneAtlas.isSnow(x: number, y: number): boolean
	-- Snow cap sits on the massif only, above 2,200 m.
	return FourtuneAtlas.heightAt(x, y) > FourtuneAtlas.SNOWLINE_M
end

FourtuneAtlas.ROADS = {
	{ name = "Fuugee Pass Highway", kind = "highway", crest = 993, from = "GeePee", via = "SE Foothill", to = "Chicago border" },
	{ name = "Fuugee Traverse", kind = "highway", crest = 1000, from = "High skirt", via = "Nose Hill", to = "Northline" },
	{ name = "Summit Spur", kind = "dirt", crest = 3625, from = "Traverse", via = "Switchbacks", to = "Summit viewpoint" },
	{ name = "Shoulder Road", kind = "dirt", crest = 1016, from = "Traverse", via = "", to = "Wilderness Shoulder" },
	{ name = "South Foothill Road", kind = "dirt", crest = 690, from = "GeePee", via = "", to = "South Foothill" },
	{ name = "East Foothill Road", kind = "dirt", crest = 708, from = "Pass Highway", via = "", to = "East Foothill" },
}

return FourtuneAtlas
