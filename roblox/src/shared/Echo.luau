--!strict
-- The shots a device draws. They come from the same rules the server uses, run again here for every farmer,
-- so your own shot is there at once. They hurt nobody: what counts is decided by the server.

local Cards = require("./Cards")
local Farmers = require("./Farmers")
local Ground = require("./Ground")
local Numbers = require("./Numbers")
local Place = require("./Place")
local Wire = require("./Wire")

local Echo = {}

export type Mine = { id: number, x: number, y: number, aim: number, fire: boolean, sel: string }
-- places in studs; gone is how much of its flight is over, 0 to 1
export type Shown = { id: number, k: string, x: number, y: number, dir: number, gone: number, way: number }
export type Impact = { x: number, y: number, foe: number, k: string }
export type Echo = {
	farmers: { [number]: Farmers.Farmer },
	taken: { [number]: string }, -- what the farmer's boosts were worked out from
	flying: { Farmers.Shot },
	shots: { Shown },
	ground: Ground.Ground,
	rng: () -> number,
}

function Echo.new(rng: () -> number): Echo
	return { farmers = {}, taken = {}, flying = {}, shots = {}, ground = Ground.new(rng), rng = rng }
end

local function get(e: Echo, id: number): Farmers.Farmer
	local f = e.farmers[id]
	if not f then
		f = Farmers.new(id)
		e.farmers[id] = f
	end
	return f
end

-- works out someone's boosts from the cards they took
function Echo.picks(e: Echo, id: number, picks: { string })
	local all = table.concat(picks, ",")
	if e.farmers[id] and e.taken[id] == all then
		return
	end
	local f = Farmers.new(id)
	for _, pick in picks do
		Cards.take(f, pick)
	end
	e.farmers[id] = f
	e.taken[id] = all
end

function Echo.owns(e: Echo, id: number, plant: string): boolean
	local f = e.farmers[id]
	return f ~= nil and f.own[plant] == true
end

-- true if this farmer can dodge now, and then they do
function Echo.dodge(e: Echo, id: number): boolean
	local f = e.farmers[id]
	return f ~= nil and Farmers.dodge(f)
end

function Echo.clear(e: Echo)
	table.clear(e.flying)
	table.clear(e.shots)
end

-- one frame. views are all farmers as the server sees them, mine is what this player does right now.
-- Returns where shots met an enemy
function Echo.step(e: Echo, views: { Wire.FarmerView }, mine: Mine?, foes: { Wire.FoeView }, dt: number): { Impact }
	local here: { [number]: boolean } = {}
	for _, v in views do
		here[v.id] = true
		local f = get(e, v.id)
		f.state, f.water, f.hp = v.state, v.water, math.max(v.hp, 1)
		if mine and mine.id == v.id then
			f.x, f.y = Place.toRules(mine.x, mine.y)
			f.aim, f.fire, f.sel = mine.aim, mine.fire, mine.sel
		else
			f.x, f.y = Place.toRules(v.x, v.y)
			f.aim, f.fire, f.sel = v.aim, v.fire, v.sel
			f.roll = if v.roll then 0.1 else 0
		end
		for _, shot in Farmers.step(f, e.ground, dt, e.rng) do
			table.insert(e.flying, shot)
		end
	end
	for id in e.farmers do
		if not here[id] then
			e.farmers[id] = nil
			e.taken[id] = nil
		end
	end

	local met: { Impact } = {}
	local kept: { Farmers.Shot } = {}
	table.clear(e.shots)
	for _, s in e.flying do
		local plant = Numbers.PLANTS[s.k]
		local x0, y0 = Place.toStuds(s.x, s.y)
		local first: Wire.FoeView?, best = nil, 2
		local wx, wy = s.vx * dt / 10, s.vy * dt / 10
		local way = math.max(wx * wx + wy * wy, 1e-9)
		for _, f in foes do
			if not f.born then
				local u = math.clamp(((f.x - x0) * wx + (f.y - y0) * wy) / way, 0, 1)
				local r = (Numbers.FOES[f.k].r * Numbers.TIERS[f.tier + 1].size + s.r) / 10
				if u < best and (f.x - x0 - wx * u) ^ 2 + (f.y - y0 - wy * u) ^ 2 < r * r then
					first, best = f, u
				end
			end
		end
		s.life -= dt
		if first then
			table.insert(met, { x = x0 + wx * best, y = y0 + wy * best, foe = first.id, k = s.k })
		elseif s.life > 0 then
			table.insert(kept, s)
			local gone = 1 - s.life / plant.life
			table.insert(e.shots, {
				id = s.id,
				k = s.k,
				x = x0,
				y = y0,
				dir = math.atan2(s.vy, s.vx),
				gone = gone,
				way = gone * plant.life * plant.speed / 10,
			})
			s.x += s.vx * dt
			s.y += s.vy * dt
		end
	end
	e.flying = kept
	return met
end

return Echo
