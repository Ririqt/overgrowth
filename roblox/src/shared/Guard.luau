--!strict
-- Checks everything a device asks for. A device is never trusted:
-- it says what its player wants, and this decides whether that is possible.

local Farmers = require("./Farmers")
local Numbers = require("./Numbers")
local Run = require("./Run")

local MOST_WISHES = 60 -- in one second, from one player
local EDGE = 18
local SLACK = 20 -- units of movement allowed on top, once
local EASE = 1.3 -- and this much faster than possible, for uneven connections
local SAVED = 0.75 -- seconds of movement that can arrive late

local Guard = {}

export type Guard = {
	wishes: { [number]: { from: number, n: number } },
	places: { [number]: { x: number, y: number, t: number, room: number } },
}

function Guard.new(): Guard
	return { wishes = {}, places = {} }
end

-- for a farmer who left, or whom the server itself has put somewhere else
function Guard.forget(gd: Guard, id: number)
	gd.wishes[id] = nil
	gd.places[id] = nil
end

local function finite(v: any): boolean
	return type(v) == "number" and v == v and math.abs(v) < math.huge
end

-- does what a player asks for, if that is possible; false if not
function Guard.wish(gd: Guard, run: Run.Run, id: number, kind: any, value: any, now: number): boolean
	local f: Farmers.Farmer? = nil
	for _, o in run.farmers do
		if o.id == id then
			f = o
		end
	end
	if not f then
		return false
	end
	local count = gd.wishes[id]
	if not count or now - count.from >= 1 then
		count = { from = now, n = 0 }
		gd.wishes[id] = count
	end
	count.n += 1
	if count.n > MOST_WISHES then
		return false
	end

	if kind == "aim" then
		if not finite(value) then
			return false
		end
		f.aim = value % (math.pi * 2)
		return true
	elseif kind == "fire" then
		if type(value) ~= "boolean" then
			return false
		end
		f.fire = value
		return true
	elseif kind == "plant" then
		return type(value) == "string" and Farmers.select(f, value)
	elseif kind == "dodge" then
		return run.mode == "play" and Farmers.dodge(f)
	elseif kind == "card" then
		return finite(value) and Run.choose(run, id, value)
	elseif kind == "ready" then
		if run.mode ~= "wait" then
			return false
		end
		Run.ready(run, id)
		return true
	elseif kind == "again" then
		if run.mode ~= "over" then
			return false
		end
		Run.again(run, id)
		return true
	end
	return false
end

-- where a farmer really is, when their device says x, y: there, or the last good place if that is too far.
-- The distance they can go fills up with time, so many small steps get no farther than one large one
function Guard.move(gd: Guard, f: Farmers.Farmer, x: number, y: number, now: number): (number, number)
	local last = gd.places[f.id]
	if not finite(x) or not finite(y) then
		if last then
			return last.x, last.y
		end
		return f.x, f.y
	end
	x = math.clamp(x, EDGE, Numbers.W - EDGE)
	y = math.clamp(y, EDGE, Numbers.H - EDGE)
	if not last then
		gd.places[f.id] = { x = x, y = y, t = now, room = SLACK }
		return x, y
	end
	local speed = Numbers.WALK * f.s.speed
	if f.state == "fallen" then
		speed = 0
	elseif f.roll > 0 then
		speed = math.max(speed, Numbers.DODGE_SPEED)
	end
	speed *= EASE
	last.room = math.min(last.room + speed * math.max(0, now - last.t), SLACK + speed * SAVED)
	last.t = now
	local way = math.sqrt((x - last.x) ^ 2 + (y - last.y) ^ 2)
	if way > last.room then
		return last.x, last.y
	end
	last.room -= way
	last.x, last.y = x, y
	return x, y
end

return Guard
