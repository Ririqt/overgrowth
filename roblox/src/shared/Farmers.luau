--!strict
-- The farmers: health, water, shooting, dodging.
-- Where a farmer stands and aims is set from outside; nothing here moves them.

local Ground = require("./Ground")
local Numbers = require("./Numbers")

local Farmers = {}

export type Stats = {
	dmg: number,
	rate: number,
	hpMax: number,
	waterMax: number,
	regen: number,
	speed: number,
	rollCd: number,
}
export type Farmer = {
	id: number,
	x: number,
	y: number,
	aim: number, -- radians
	fire: boolean,
	hp: number,
	water: number,
	sel: string, -- the plant in hand
	own: { [string]: boolean },
	state: string, -- "up", "fallen" or "out"
	helped: number, -- seconds someone has been helping
	left: number, -- seconds left to be helped up
	inv: number, -- seconds nothing can hurt them
	roll: number, -- seconds left of a dodge
	rollCd: number, -- seconds until the next dodge
	cd: number, -- seconds until the next shot
	dry: number, -- seconds of firing without water
	moldT: number, -- seconds in mold since it last hurt
	picks: { string },
	s: Stats,
}
export type Shot = {
	id: number,
	by: number, -- the farmer who fired it
	k: string,
	x: number,
	y: number,
	vx: number,
	vy: number,
	r: number,
	d: number,
	life: number,
}

local shotId = 0

function Farmers.new(id: number): Farmer
	return {
		id = id,
		x = Numbers.W / 2,
		y = Numbers.H / 2,
		aim = 0,
		fire = false,
		hp = Numbers.START.hpMax,
		water = Numbers.START.waterMax,
		sel = "pea",
		own = { pea = true },
		state = "up",
		helped = 0,
		left = 0,
		inv = 0,
		roll = 0,
		rollCd = 0,
		cd = 0,
		dry = 0,
		moldT = 0,
		picks = {},
		s = table.clone(Numbers.START),
	}
end

local function shoot(f: Farmer, rng: () -> number): Shot?
	local plant = Numbers.PLANTS[f.sel]
	local sap = f.water < plant.cost
	if sap then
		-- with no water left, holding fire for a quarter of a second spends health instead
		if f.dry <= 0.25 or f.hp <= 20 then
			f.cd = 0.25
			return nil
		end
		f.hp = math.max(20, f.hp - math.ceil(plant.cost * 0.45))
	else
		f.water -= plant.cost
	end
	-- carry over the leftover time, so fast plants keep their real rate at any step length
	f.cd = math.max(f.cd, -0.034) + plant.cd / f.s.rate
	local a = f.aim + (rng() * 2 - 1) * plant.spread
	shotId += 1
	return {
		id = shotId,
		by = f.id,
		k = f.sel,
		x = f.x + math.cos(f.aim) * 26,
		y = f.y + math.sin(f.aim) * 26,
		vx = math.cos(a) * plant.speed,
		vy = math.sin(a) * plant.speed,
		r = plant.r,
		d = plant.dmg * f.s.dmg,
		life = plant.life,
	}
end

-- one step for one farmer; returns the shots they fired
function Farmers.step(f: Farmer, g: Ground.Ground, dt: number, rng: () -> number): { Shot }
	local shots: { Shot } = {}
	if f.state ~= "up" then
		return shots
	end
	f.cd -= dt
	f.inv -= dt
	f.rollCd -= dt
	if f.roll > 0 then
		f.roll -= dt
		if f.roll <= 0 then
			f.inv = math.max(f.inv, 0.1)
		end
	end
	f.dry = if f.fire and f.water < Numbers.PLANTS[f.sel].cost then f.dry + dt else 0

	local here = Ground.at(f.x, f.y)
	local ground = if here then g.tile[here] else Ground.ROT
	f.water = math.min(f.s.waterMax, f.water + (if ground == Ground.GRASS then 13 else 5.5) * f.s.regen * dt)
	if ground == Ground.MOLD and f.roll <= 0 then
		f.moldT += dt
		if f.moldT > 0.35 then
			f.moldT = 0
			f.hp = math.max(0, f.hp - 5)
		end
	else
		f.moldT = math.max(0, f.moldT - dt)
	end

	if f.fire and f.roll <= 0 and f.hp > 0 then
		for _ = 1, 3 do
			if f.cd > 0 then
				break
			end
			local shot = shoot(f, rng)
			if shot then
				table.insert(shots, shot)
			end
		end
	end
	return shots
end

-- false if the farmer is safe right now
function Farmers.hit(f: Farmer, damage: number): boolean
	if f.state ~= "up" or f.hp <= 0 or f.inv > 0 or f.roll > 0 then
		return false
	end
	f.hp = math.max(0, f.hp - damage)
	f.inv = Numbers.SAFE_TIME
	return true
end

function Farmers.dodge(f: Farmer): boolean
	if f.state ~= "up" or f.roll > 0 or f.rollCd > 0 then
		return false
	end
	f.roll = Numbers.DODGE_TIME
	f.rollCd = f.s.rollCd
	return true
end

function Farmers.select(f: Farmer, plant: string): boolean
	if not f.own[plant] or not Numbers.PLANTS[plant] then
		return false
	end
	f.sel = plant
	return true
end

-- at 0 health with someone else still up: wait for help
function Farmers.fall(f: Farmer)
	f.state = "fallen"
	f.hp = 0
	f.fire = false
	f.roll = 0
	f.helped = 0
	f.left = Numbers.FALLEN_TIME
end

-- back on their feet with a part of their health, and safe for a moment
function Farmers.stand(f: Farmer, part: number)
	f.state = "up"
	f.hp = f.s.hpMax * part
	f.inv = Numbers.SAFE_TIME
	f.helped = 0
	f.left = 0
end

-- teammates standing close help the fallen ones up; returns who got up
function Farmers.help(farmers: { Farmer }, dt: number): { number }
	local risen: { Farmer } = {}
	for _, f in farmers do
		if f.state ~= "fallen" then
			continue
		end
		local helper = false
		for _, o in farmers do
			if o.state == "up" and math.sqrt((o.x - f.x) ^ 2 + (o.y - f.y) ^ 2) <= Numbers.HELP_RANGE then
				helper = true
			end
		end
		if helper then
			f.helped += dt
			if f.helped >= Numbers.HELP_TIME then
				table.insert(risen, f)
			end
		else
			f.helped = 0
			f.left -= dt
			if f.left <= 0 then
				f.state = "out"
				f.left = 0
			end
		end
	end
	local ids: { number } = {}
	for _, f in risen do
		Farmers.stand(f, Numbers.HELPED_HEALTH)
		table.insert(ids, f.id)
	end
	return ids
end

return Farmers
