--!strict
-- The ground of the farm: healthy grass, mold that spreads, and the rot it leaves behind.

local Numbers = require("./Numbers")

local W, H, TILE, CX, CY = Numbers.W, Numbers.H, Numbers.TILE, Numbers.CX, Numbers.CY
local TICK = 0.2 -- mold is worked out five times a second

local Ground = {}

Ground.GRASS = 0
Ground.MOLD = 1
Ground.ROT = 2

export type Ground = {
	tile: { number }, -- one number for each tile, row by row
	age: { [number]: number }, -- seconds until a moldy tile rots
	molds: number,
	limit: number,
	changed: { [number]: number }, -- tiles that changed since someone emptied this list
	wait: number,
	rng: () -> number,
}

function Ground.new(rng: () -> number): Ground
	return {
		tile = table.create(CX * CY, Ground.GRASS),
		age = {},
		molds = 0,
		limit = 0,
		changed = {},
		wait = 0,
		rng = rng,
	}
end

-- the number of the tile at a place, or nil off the farm
function Ground.at(x: number, y: number): number?
	if not (x >= 0 and y >= 0 and x < W and y < H) then
		return nil
	end
	return y // TILE * CX + x // TILE + 1
end

-- how many tiles can be moldy at once
function Ground.setLimit(g: Ground, wave: number, players: number)
	g.limit = Numbers.scaled(18 + math.min(wave, 9) * 7, Numbers.team(players).mold)
end

-- starts mold on healthy grass; false if that is not possible here
function Ground.infect(g: Ground, x: number, y: number): boolean
	local i = Ground.at(x, y)
	if not i or g.tile[i] ~= Ground.GRASS or g.molds >= g.limit then
		return false
	end
	g.tile[i] = Ground.MOLD
	g.changed[i] = Ground.MOLD
	g.age[i] = 3 + g.rng() * 1.6
	g.molds += 1
	return true
end

-- n spores land somewhere within r
function Ground.spores(g: Ground, x: number, y: number, r: number, n: number)
	for _ = 1, n do
		local a, d = g.rng() * math.pi * 2, math.sqrt(g.rng()) * r
		Ground.infect(g, x + math.cos(a) * d, y + math.sin(a) * d)
	end
end

local SIDES = { { TILE, 0 }, { -TILE, 0 }, { 0, TILE }, { 0, -TILE } }

function Ground.step(g: Ground, dt: number)
	g.wait += dt
	if g.wait < TICK then
		return
	end
	g.wait -= TICK
	if g.molds == 0 then
		return
	end
	for i, v in g.tile do
		if v ~= Ground.MOLD then
			continue
		end
		g.age[i] -= TICK
		if g.age[i] <= 0 then
			g.tile[i] = Ground.ROT
			g.changed[i] = Ground.ROT
			g.age[i] = nil
			g.molds -= 1
		elseif g.rng() < 0.066 then
			local side = SIDES[math.floor(g.rng() * 4) + 1]
			local x, y = ((i - 1) % CX + 0.5) * TILE, ((i - 1) // CX + 0.5) * TILE
			Ground.infect(g, x + side[1], y + side[2])
		end
	end
end

return Ground
