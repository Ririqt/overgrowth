--!strict
-- What the server tells every device 20 times a second, packed small:
-- Roblox drops messages of this kind when they are over 1,000 bytes.
-- On the way the places become studs, with the middle of the farm at 0, 0.

local Foes = require("./Foes")
local Ground = require("./Ground")
local Numbers = require("./Numbers")
local Run = require("./Run")

local W, H = Numbers.W, Numbers.H
local TURN = math.pi * 2
local STATES = { "up", "fallen", "out" }
local HEAD, FARMER, FOE, BALL = 11, 20, 8, 7 -- bytes for each
local MOST_BALLS = 60

local Wire = {}

export type FarmerView = {
	id: number,
	x: number,
	y: number,
	aim: number,
	hp: number,
	hpMax: number,
	water: number,
	waterMax: number,
	sel: string,
	state: string,
	fire: boolean,
	roll: boolean,
	left: number,
	helped: number,
}
-- hp is a part of full health, 0 to 1
export type FoeView = {
	id: number,
	k: string,
	tier: number,
	x: number,
	y: number,
	hp: number,
	tell: boolean,
	born: boolean,
}
export type BallView = { id: number, x: number, y: number, dir: number }
export type Snapshot = { time: number, farmers: { FarmerView }, foes: { FoeView }, balls: { BallView } }

local function byte(v: number): number
	return math.clamp(v, 0, 255) // 1
end

local function putPlace(b: buffer, at: number, x: number, y: number)
	buffer.writeu16(b, at, math.round(math.clamp(x / W, 0, 1) * 65535))
	buffer.writeu16(b, at + 2, math.round(math.clamp(y / H, 0, 1) * 65535))
end

local function getPlace(b: buffer, at: number): (number, number)
	local x, y = buffer.readu16(b, at) / 65535 * W, buffer.readu16(b, at + 2) / 65535 * H
	return (x - W / 2) / 10, (y - H / 2) / 10
end

local function putTurn(b: buffer, at: number, angle: number)
	buffer.writeu8(b, at, math.round(angle % TURN / TURN * 256) % 256)
end

-- all spores, or the ones closest to farmers when there are too many
local function closest(run: Run.Run): { Foes.Ball }
	local balls = run.foes.balls
	if #balls <= MOST_BALLS then
		return balls
	end
	local far: { [Foes.Ball]: number } = {}
	for _, ball in balls do
		local best = math.huge
		for _, f in run.farmers do
			best = math.min(best, (f.x - ball.x) ^ 2 + (f.y - ball.y) ^ 2)
		end
		far[ball] = best
	end
	local sorted = table.clone(balls)
	table.sort(sorted, function(p, q)
		return far[p] < far[q]
	end)
	return table.move(sorted, 1, MOST_BALLS, 1, {})
end

function Wire.pack(run: Run.Run): buffer
	local farmers, foes, balls = run.farmers, run.foes.list, closest(run)
	local b = buffer.create(HEAD + #farmers * FARMER + #foes * FOE + #balls * BALL)
	buffer.writef64(b, 0, run.time)
	buffer.writeu8(b, 8, #farmers)
	buffer.writeu8(b, 9, #foes)
	buffer.writeu8(b, 10, #balls)
	local at = HEAD
	for _, f in farmers do
		buffer.writef64(b, at, f.id)
		putPlace(b, at + 8, f.x, f.y)
		putTurn(b, at + 12, f.aim)
		buffer.writeu8(b, at + 13, byte(math.ceil(f.hp))) -- rounded up, so 0 always means fallen
		buffer.writeu8(b, at + 14, byte(f.s.hpMax))
		buffer.writeu8(b, at + 15, byte(f.water))
		buffer.writeu8(b, at + 16, byte(f.s.waterMax))
		local plant = (table.find(Numbers.PLANT_ORDER, f.sel) or 1) - 1
		local state = (table.find(STATES, f.state) or 1) - 1
		buffer.writeu8(b, at + 17, plant + state * 8 + (if f.fire then 32 else 0) + (if f.roll > 0 then 64 else 0))
		buffer.writeu8(b, at + 18, byte(math.round(f.left * 10)))
		buffer.writeu8(b, at + 19, byte(math.round(f.helped * 80)))
		at += FARMER
	end
	for _, f in foes do
		buffer.writeu16(b, at, f.id)
		local kind = (table.find(Numbers.FOE_ORDER, f.k) or 1) - 1
		buffer.writeu8(b, at + 2, kind + f.tier * 16 + (if f.tell > 0 then 64 else 0) + (if f.born > 0 then 128 else 0))
		putPlace(b, at + 3, f.x, f.y)
		buffer.writeu8(b, at + 7, byte(math.ceil(f.hp / f.max * 255)))
		at += FOE
	end
	for _, ball in balls do
		buffer.writeu16(b, at, ball.id)
		putPlace(b, at + 2, ball.x, ball.y)
		putTurn(b, at + 6, math.atan2(ball.vy, ball.vx))
		at += BALL
	end
	return b
end

function Wire.unpack(b: buffer): Snapshot
	local snap: Snapshot = { time = buffer.readf64(b, 0), farmers = {}, foes = {}, balls = {} }
	local at = HEAD
	for _ = 1, buffer.readu8(b, 8) do
		local x, y = getPlace(b, at + 8)
		local bits = buffer.readu8(b, at + 17)
		table.insert(snap.farmers, {
			id = buffer.readf64(b, at),
			x = x,
			y = y,
			aim = buffer.readu8(b, at + 12) / 256 * TURN,
			hp = buffer.readu8(b, at + 13),
			hpMax = buffer.readu8(b, at + 14),
			water = buffer.readu8(b, at + 15),
			waterMax = buffer.readu8(b, at + 16),
			sel = Numbers.PLANT_ORDER[bits % 8 + 1],
			state = STATES[bits // 8 % 4 + 1],
			fire = bits // 32 % 2 == 1,
			roll = bits // 64 % 2 == 1,
			left = buffer.readu8(b, at + 18) / 10,
			helped = buffer.readu8(b, at + 19) / 80,
		})
		at += FARMER
	end
	for _ = 1, buffer.readu8(b, 9) do
		local x, y = getPlace(b, at + 3)
		local bits = buffer.readu8(b, at + 2)
		table.insert(snap.foes, {
			id = buffer.readu16(b, at),
			k = Numbers.FOE_ORDER[bits % 16 + 1],
			tier = bits // 16 % 4,
			x = x,
			y = y,
			hp = buffer.readu8(b, at + 7) / 255,
			tell = bits // 64 % 2 == 1,
			born = bits // 128 == 1,
		})
		at += FOE
	end
	for _ = 1, buffer.readu8(b, 10) do
		local x, y = getPlace(b, at + 2)
		table.insert(snap.balls, {
			id = buffer.readu16(b, at),
			x = x,
			y = y,
			dir = buffer.readu8(b, at + 6) / 256 * TURN,
		})
		at += BALL
	end
	return snap
end

-- the whole ground, four tiles to a byte
function Wire.packGround(g: Ground.Ground): buffer
	local b = buffer.create(math.ceil(#g.tile / 4))
	for i, v in g.tile do
		local at = (i - 1) // 4
		buffer.writeu8(b, at, buffer.readu8(b, at) + v * 4 ^ ((i - 1) % 4))
	end
	return b
end

function Wire.unpackGround(b: buffer): { number }
	local tile = table.create(Numbers.CX * Numbers.CY, 0)
	for i = 1, Numbers.CX * Numbers.CY do
		tile[i] = buffer.readu8(b, (i - 1) // 4) // 4 ^ ((i - 1) % 4) % 4
	end
	return tile
end

-- only the tiles that changed: number of the tile and what it is now
function Wire.packTiles(changed: { [number]: number }): buffer
	local n = 0
	for _ in changed do
		n += 1
	end
	local b, at = buffer.create(n * 3), 0
	for i, v in changed do
		buffer.writeu16(b, at, i)
		buffer.writeu8(b, at + 2, v)
		at += 3
	end
	return b
end

function Wire.unpackTiles(b: buffer): { [number]: number }
	local changed = {}
	for at = 0, buffer.len(b) - 3, 3 do
		changed[buffer.readu16(b, at)] = buffer.readu8(b, at + 2)
	end
	return changed
end

return Wire
