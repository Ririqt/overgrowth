--!strict
-- Turns the 20 messages a second into smooth movement. Everything is shown a tenth of a second late,
-- so there is almost always a message before and one after the moment that is drawn.

local Wire = require("./Wire")

local LATE = 0.1
local JUMP = 15 -- studs; nothing goes this far between two messages, so it must be something else
local KEEP = 1 -- seconds

local Glide = {}

Glide.LATE = LATE

export type Glide = {
	list: { Wire.Snapshot }, -- oldest first
	behind: number?, -- this device's clock minus the farm's, with the quickest messages
}

function Glide.new(): Glide
	return { list = {}, behind = nil }
end

function Glide.push(g: Glide, snap: Wire.Snapshot, now: number)
	local newest = g.list[#g.list]
	if newest and snap.time <= newest.time then
		return
	end
	local behind = now - snap.time
	local old = g.behind
	if not old or behind < old or behind > old + 1 then
		g.behind = behind
	else
		g.behind = old + (behind - old) * 0.02 -- clocks do not run exactly alike
	end
	table.insert(g.list, snap)
	while #g.list > 2 and g.list[2].time < snap.time - KEEP do
		table.remove(g.list, 1)
	end
end

local function mix(a: number, b: number, u: number): number
	return a + (b - a) * u
end

local function turn(a: number, b: number, u: number): number
	return a + ((b - a + math.pi) % (math.pi * 2) - math.pi) * u
end

-- the things of one message, moved part of the way to where the next message has them
local function between(from: { any }, to: { any }, u: number, angle: string?): { any }
	local after: { [number]: any } = {}
	for _, v in to do
		after[v.id] = v
	end
	local out = table.create(#from)
	for i, v in from do
		local w = after[v.id]
		out[i] = v
		if w and math.abs(w.x - v.x) + math.abs(w.y - v.y) < JUMP then
			local now = table.clone(v)
			now.x, now.y = mix(v.x, w.x, u), mix(v.y, w.y, u)
			if angle then
				now[angle] = turn(v[angle], w[angle], u)
			end
			out[i] = now
		end
	end
	return out
end

-- what the farm looks like at this moment, or nil before the first message
function Glide.at(g: Glide, now: number): Wire.Snapshot?
	local n = #g.list
	if n == 0 then
		return nil
	end
	local time = now - (g.behind :: number) - LATE
	local i = n
	while i > 1 and g.list[i].time > time do
		i -= 1
	end
	local a, b = g.list[i], g.list[i + 1]
	if not b or time <= a.time then
		return a
	end
	local u = (time - a.time) / (b.time - a.time)
	return {
		time = time,
		farmers = between(a.farmers, b.farmers, u, "aim"),
		foes = between(a.foes, b.foes, u),
		balls = between(a.balls, b.balls, u),
	}
end

return Glide
