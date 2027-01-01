--!strict
-- The enemies and their spores, and what shots do to them.

local Farmers = require("./Farmers")
local Ground = require("./Ground")
local Numbers = require("./Numbers")

local W, H, TILE = Numbers.W, Numbers.H, Numbers.TILE
local FARMER_R = 14

local Foes = {}

-- packs scatter this far around the place they arrive at
Foes.SCATTER = 46
-- no enemy arrives within 300 units of a farmer, and a pack can scatter toward one
local CLEAR = 300 + 66

export type Foe = {
	id: number,
	k: string,
	tier: number,
	x: number,
	y: number,
	vx: number,
	vy: number,
	kx: number, -- being knocked back
	ky: number,
	hp: number,
	max: number,
	r: number,
	dmg: number,
	born: number, -- seconds until it has dug itself out
	tell: number, -- seconds left of the warning before a puffball fires
	cd: number, -- seconds until the next warning
	side: number, -- the way a puffball circles
	dead: boolean,
}
export type Ball = { id: number, x: number, y: number, vx: number, vy: number, r: number, d: number, life: number }
-- id is the farmer for "hurt", the spore for "spores" and the enemy for the others
export type Event = { k: string, x: number, y: number, id: number }
export type Foes = {
	list: { Foe },
	balls: { Ball },
	kills: number,
	nextId: number,
	rng: () -> number,
}

function Foes.new(rng: () -> number): Foes
	return { list = {}, balls = {}, kills = 0, nextId = 0, rng = rng }
end

-- numbers start again after 65535, because that is the most a message can hold
local function newId(fs: Foes): number
	fs.nextId = fs.nextId % 65535 + 1
	return fs.nextId
end

local function between(fs: Foes, a: number, b: number): number
	return a + fs.rng() * (b - a)
end

local function distance(ax: number, ay: number, bx: number, by: number): number
	return math.sqrt((ax - bx) ^ 2 + (ay - by) ^ 2)
end

function Foes.spawn(fs: Foes, k: string, x: number, y: number, tier: number, wave: number, players: number): Foe
	local kind, strength = Numbers.FOES[k], Numbers.TIERS[tier + 1]
	local hp = kind.hp * strength.hp * Numbers.waveHp(wave) * Numbers.team(players).hp
	local f: Foe = {
		id = newId(fs),
		k = k,
		tier = tier,
		x = x,
		y = y,
		vx = 0,
		vy = 0,
		kx = 0,
		ky = 0,
		hp = hp,
		max = hp,
		r = kind.r * strength.size,
		dmg = kind.dmg * strength.dmg * (1 + 0.045 * (wave - 1)),
		born = 0.7,
		tell = 0,
		cd = between(fs, 1.2, 2.6),
		side = if fs.rng() < 0.5 then -1 else 1,
		dead = false,
	}
	table.insert(fs.list, f)
	return f
end

local function nearestDistance(farmers: { Farmers.Farmer }, x: number, y: number): number
	local best = math.huge
	for _, f in farmers do
		best = math.min(best, distance(f.x, f.y, x, y))
	end
	return best
end

-- a place for the next enemies: around a farmer who is up, and not close to any farmer
function Foes.place(fs: Foes, farmers: { Farmers.Farmer }): (number, number)
	local up: { Farmers.Farmer } = {}
	for _, f in farmers do
		if f.state == "up" then
			table.insert(up, f)
		end
	end
	if #up > 0 then
		local f = up[math.min(#up, math.floor(fs.rng() * #up) + 1)]
		for _ = 1, 40 do
			local a, d = fs.rng() * math.pi * 2, between(fs, 470, 690)
			local x, y = f.x + math.cos(a) * d, f.y + math.sin(a) * d
			if x >= 40 and y >= 40 and x <= W - 40 and y <= H - 40 and nearestDistance(farmers, x, y) >= CLEAR then
				return x, y
			end
		end
	end
	-- no luck: the tile that is farthest from everyone. Not simply a corner, because farmers can stand in all four
	local bestX, bestY, best = W / 2, H / 2, -1
	for x = TILE * 1.5, W - TILE * 1.5, TILE do
		for y = TILE * 1.5, H - TILE * 1.5, TILE do
			local d = nearestDistance(farmers, x, y)
			if d > best then
				bestX, bestY, best = x, y, d
			end
		end
	end
	return bestX, bestY
end

local function live(f: Foe): boolean
	return not f.dead and f.born <= 0
end

-- power is the damage boost of the farmer behind this, for the pop of a puffball
local function hurt(fs: Foes, f: Foe, d: number, kx: number, ky: number, power: number, events: { Event })
	if not live(f) then
		return
	end
	local swollen = f.k == "puff" and f.tell > 0
	if swollen then
		d *= 1.8 -- a puffball that is about to fire is stretched thin
	end
	f.hp -= d
	local give = if f.r > 28 then 0.3 elseif f.r > 20 then 0.6 else 1
	f.kx += kx * give
	f.ky += ky * give
	if f.hp > 0 then
		return
	end
	f.dead = true
	fs.kills += 1
	table.insert(events, { k = "kill", x = f.x, y = f.y, id = f.id })
	if not swollen then
		return
	end
	table.insert(events, { k = "pop", x = f.x, y = f.y, id = f.id })
	local reach = 118
	for _, o in fs.list do
		local q = distance(o.x, o.y, f.x, f.y)
		if q < reach + o.r then
			local w = if q > 0 then q else 1
			local part = if q < reach * 0.6 then 1 else 0.65
			hurt(fs, o, 34 * power * part, (o.x - f.x) / w * 260, (o.y - f.y) / w * 260, power, events)
		end
	end
end

local function hurtFarmer(f: Farmers.Farmer, d: number, events: { Event }): boolean
	if not Farmers.hit(f, d) then
		return false
	end
	table.insert(events, { k = "hurt", x = f.x, y = f.y, id = f.id })
	return true
end

local function moveFoe(fs: Foes, i: number, farmers: { Farmers.Farmer }, dt: number, events: { Event })
	local f = fs.list[i]
	if f.born > 0 then
		f.born -= dt
		return
	end
	local goal: Farmers.Farmer? = nil
	local d = math.huge
	for _, o in farmers do
		if o.state == "up" then
			local q = distance(o.x, o.y, f.x, f.y)
			if q < d then
				goal, d = o, q
			end
		end
	end
	if not goal then
		f.vx, f.vy, f.kx, f.ky = 0, 0, 0, 0
		return
	end

	local kind = Numbers.FOES[f.k]
	local speed, l = kind.speed, math.max(d, 1)
	local dx, dy = (goal.x - f.x) / l, (goal.y - f.y) / l
	if kind.move == "shoot" then
		if f.tell > 0 then
			speed = 0
			f.tell -= dt
			if f.tell <= 0 then
				local a = math.atan2(goal.y - f.y, goal.x - f.x)
				for j = -f.tier, f.tier do
					local b = a + j * 0.24
					local c, s = math.cos(b), math.sin(b)
					table.insert(fs.balls, {
						id = newId(fs),
						x = f.x + c * 18,
						y = f.y + s * 18,
						vx = c * 265,
						vy = s * 265,
						r = 9,
						d = 14,
						life = 1.75,
					})
				end
			end
		else
			f.cd -= dt
			if f.cd <= 0 and d < 520 then
				f.tell = 0.5
				f.cd = between(fs, 2.1, 3)
			end
		end
		if d < 235 then
			dx, dy = -dx, -dy
		elseif d < 345 then
			dx, dy = -dy * f.side, dx * f.side
			speed *= 0.6
		end
	end
	local e = 1 - math.exp(-dt * 5)
	f.vx += (dx * speed - f.vx) * e
	f.vy += (dy * speed - f.vy) * e

	-- keep them from standing inside each other
	for j = i + 1, #fs.list do
		local o = fs.list[j]
		local ax, ay, room = f.x - o.x, f.y - o.y, (f.r + o.r) * 0.86
		local q = ax * ax + ay * ay
		if q < room * room and q > 0.01 then
			local gap = math.sqrt(q)
			local push, share = (room - gap) / gap * 0.44, o.r / (f.r + o.r)
			f.x += ax * push * share
			f.y += ay * push * share
			o.x -= ax * push * (1 - share)
			o.y -= ay * push * (1 - share)
		end
	end
	f.x = math.clamp(f.x + (f.vx + f.kx) * dt, f.r * 0.6, W - f.r * 0.6)
	f.y = math.clamp(f.y + (f.vy + f.ky) * dt, f.r * 0.6, H - f.r * 0.6)
	local calm = math.exp(-dt * 7)
	f.kx *= calm
	f.ky *= calm

	for _, o in farmers do
		if distance(o.x, o.y, f.x, f.y) < f.r + FARMER_R - 3 then
			hurtFarmer(o, f.dmg, events)
		end
	end
end

-- the first enemy a shot meets on its way through this step, and how far along that is, 0 to 1.
-- Shots are fast enough to jump over an enemy between two steps, so the whole way counts
local function firstHit(fs: Foes, b: Farmers.Shot, dt: number): (Foe?, number)
	local wx, wy = b.vx * dt, b.vy * dt
	local way = math.max(wx * wx + wy * wy, 1e-9)
	local first: Foe?, best = nil, 1
	for _, f in fs.list do
		if live(f) then
			local u = math.clamp(((f.x - b.x) * wx + (f.y - b.y) * wy) / way, 0, 1)
			if distance(f.x, f.y, b.x + wx * u, b.y + wy * u) < f.r + b.r and (not first or u < best) then
				first, best = f, u
			end
		end
	end
	return first, if first then best else 1
end

-- takes out everything that is over, in place, because others hold on to the same list
local function sweep<T>(list: { T }, over: (T) -> boolean)
	local n = 0
	for i = 1, #list do
		local v = list[i]
		if not over(v) then
			n += 1
			list[n] = v
		end
	end
	for i = #list, n + 1, -1 do
		list[i] = nil
	end
end

function Foes.step(
	fs: Foes,
	farmers: { Farmers.Farmer },
	shots: { Farmers.Shot },
	g: Ground.Ground,
	dt: number
): { Event }
	local events: { Event } = {}
	for i = 1, #fs.list do
		moveFoe(fs, i, farmers, dt, events)
	end

	for _, b in shots do
		local f, along = firstHit(fs, b, dt)
		b.x += b.vx * dt * along
		b.y += b.vy * dt * along
		b.life -= dt
		if f then
			local power = 1
			for _, o in farmers do
				if o.id == b.by then
					power = o.s.dmg
				end
			end
			table.insert(events, { k = "hit", x = b.x, y = b.y, id = f.id })
			hurt(fs, f, b.d, b.vx * 0.13, b.vy * 0.13, power, events)
			b.life = 0
		end
	end
	sweep(shots, function(b)
		return b.life <= 0
	end)

	for _, b in fs.balls do
		b.x += b.vx * dt
		b.y += b.vy * dt
		b.life -= dt
		for _, o in farmers do
			if distance(o.x, o.y, b.x, b.y) < FARMER_R + b.r - 2 and hurtFarmer(o, b.d, events) then
				b.life = 0
				break
			end
		end
		if b.life <= 0 then
			Ground.spores(g, b.x, b.y, 46, 4)
			table.insert(events, { k = "spores", x = b.x, y = b.y, id = b.id })
		end
	end
	sweep(fs.balls, function(b)
		return b.life <= 0
	end)
	sweep(fs.list, function(f)
		return f.dead
	end)
	return events
end

return Foes
