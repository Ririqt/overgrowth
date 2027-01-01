--!strict
-- From the units of the rules to studs in the world, and back.
-- Roblox paints its ground in cells of 4 studs, and one tile of the farm is 4 studs as well.
-- So that one tile is exactly one cell, the farm begins at a multiple of 4: at -100, -72.
-- Its middle is therefore at 0, -2 and not at 0, 0.

local Numbers = require("./Numbers")

local LEFT, TOP = 100, 72

local Place = {}

function Place.toStuds(x: number, y: number): (number, number)
	return x / 10 - LEFT, y / 10 - TOP
end

function Place.toRules(x: number, z: number): (number, number)
	return (x + LEFT) * 10, (z + TOP) * 10
end

-- the middle of a tile, in studs
function Place.tile(i: number): (number, number)
	local cx, cy = (i - 1) % Numbers.CX, (i - 1) // Numbers.CX
	return Place.toStuds((cx + 0.5) * Numbers.TILE, (cy + 0.5) * Numbers.TILE)
end

return Place
