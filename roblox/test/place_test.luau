local N = require("../src/shared/Numbers")
local Place = require("../src/shared/Place")

return function(check)
	-- Roblox paints its ground in cells of 4 studs, counted from the middle of the world
	local fits = true
	for cx = 0, N.CX do
		for cy = 0, N.CY do
			local x, z = Place.toStuds(cx * N.TILE, cy * N.TILE)
			fits = fits and x % 4 == 0 and z % 4 == 0
		end
	end
	check("every edge of a tile lies on the grid of the ground", fits)
	local x, z = Place.toStuds(123, 1399)
	local bx, by = Place.toRules(x, z)
	check("there and back", math.abs(bx - 123) < 1e-9 and math.abs(by - 1399) < 1e-9)
	local x0, z0 = Place.toStuds(0, 0)
	local x1, z1 = Place.toStuds(N.W, N.H)
	check("200 by 140 studs", x1 - x0 == 200 and z1 - z0 == 140)
	check("close to the middle of the world", math.abs(x0 + x1) <= 4 and math.abs(z0 + z1) <= 4)
	-- tile 1 is the corner, tile 51 is the first one of the second row
	local tx, tz = Place.tile(1)
	check("the middle of tile 1", tx == x0 + 2 and tz == z0 + 2)
	tx, tz = Place.tile(N.CX + 1)
	check("the middle of the tile below it", tx == x0 + 2 and tz == z0 + 6)
end
