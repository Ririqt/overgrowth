local Farmers = require("../src/shared/Farmers")
local Foes = require("../src/shared/Foes")
local Ground = require("../src/shared/Ground")
local N = require("../src/shared/Numbers")

local DT = 1 / 30

return function(check, rand)
	local function field()
		local g = Ground.new(rand(1))
		Ground.setLimit(g, 1, 1)
		return g
	end
	local function farmer(id, x, y)
		local f = Farmers.new(id)
		f.x, f.y = x, y
		return f
	end
	local function shot(x, y, vx, d, by)
		return { id = 1, by = by or 1, k = "pea", x = x, y = y, vx = vx, vy = 0, r = 7, d = d, life = 0.85 }
	end
	-- an enemy that has already dug itself out of the ground
	local function ready(fs, k, x, y, tier)
		local f = Foes.spawn(fs, k, x, y, tier or 0, 1, 1)
		f.born = 0
		return f
	end
	local function run(fs, farmers, shots, g, seconds)
		local all = {}
		for _ = 1, math.floor(seconds / DT + 0.5) do
			for _, e in Foes.step(fs, farmers, shots, g, DT) do
				table.insert(all, e)
			end
		end
		return all
	end
	local function has(events, k)
		for _, e in events do
			if e.k == k then
				return e
			end
		end
		return nil
	end
	local function dist(a, b)
		return math.sqrt((a.x - b.x) ^ 2 + (a.y - b.y) ^ 2)
	end

	-- health
	local fs = Foes.new(rand(1))
	check("aphid health alone in wave 1", Foes.spawn(fs, "aphid", 100, 100, 0, 1, 1).hp == 16)
	local four = Foes.spawn(fs, "aphid", 100, 100, 0, 1, 4)
	check("aphid health with four", math.abs(four.hp - 20.8) < 1e-9 and four.max == four.hp, four.hp)
	check("enemies have their own numbers", fs.list[1].id ~= fs.list[2].id)
	local big = Foes.spawn(fs, "puff", 100, 100, 2, 3, 1)
	check("the strongest kind is bigger and hits harder", math.abs(big.r - 17 * 1.42) < 1e-9 and math.abs(big.dmg - 10 * 1.5 * 1.09) < 1e-9, big.dmg)

	-- who they go for
	fs = Foes.new(rand(2))
	local a = ready(fs, "aphid", 1000, 700)
	local near, far = farmer(1, 1200, 700), farmer(2, 400, 700)
	run(fs, { near, far }, {}, field(), 0.5)
	check("goes for the nearest farmer", a.x > 1010, a.x)
	near.state = "fallen"
	a.x, a.vx = 1000, 0
	run(fs, { near, far }, {}, field(), 0.5)
	check("ignores a fallen one", a.x < 990, a.x)
	far.state = "out"
	local p = ready(fs, "puff", 700, 300)
	p.cd = 0
	local x, px = a.x, p.x
	local quiet = run(fs, { near, far }, {}, field(), 2)
	check("with nobody up they stand still", a.x == x and p.x == px, a.x - x)
	check("and do nothing", #quiet == 0 and #fs.balls == 0, #quiet)
	run(fs, {}, {}, field(), 0.5)
	check("an empty farm is no error", true)

	-- digging out
	fs = Foes.new(rand(3))
	local new = Foes.spawn(fs, "aphid", 1000, 700, 0, 1, 1)
	local on = farmer(1, 1000, 700)
	local through = { shot(980, 700, 640, 10) }
	run(fs, { on }, through, field(), 0.1)
	check("nothing happens while it digs out", on.hp == 100 and new.hp == 16)

	-- shots
	fs = Foes.new(rand(4))
	local first, second = ready(fs, "puff", 1000, 700), ready(fs, "puff", 1100, 700)
	first.cd, second.cd = 99, 99
	local mate = farmer(2, 960, 700)
	local shots = { shot(930, 700, 640, 10, 1) }
	local events = run(fs, { mate, farmer(1, 900, 700) }, shots, field(), 0.3)
	check("a shot hurts the first enemy only", first.hp == 32 and second.hp == 42, first.hp)
	check("the shot is gone after that", #shots == 0, #shots)
	check("a hit is reported", has(events, "hit") and has(events, "hit").id == first.id)
	check("a shot never hurts a farmer", mate.hp == 100)
	shots = { shot(100, 100, 640, 10) }
	run(fs, {}, shots, field(), 1)
	check("a shot that misses ends", #shots == 0)
	shots = { shot(930, 700, 640, 999) }
	events = run(fs, { mate }, shots, field(), 0.3)
	check("a kill is counted and reported", fs.kills == 1 and has(events, "kill") ~= nil, fs.kills)
	check("dead enemies leave the list", table.find(fs.list, first) == nil and #fs.list == 1)

	-- a shot moves 21 units in one step, and must not skip what it passes
	fs = Foes.new(rand(11))
	local close, behind = ready(fs, "aphid", 1020, 700), ready(fs, "aphid", 1052, 700)
	Foes.step(fs, {}, { shot(1026, 700, 640, 10) }, field(), DT)
	check("a shot hits an enemy that is touching you", close.hp == 6, close.hp)
	check("and the nearer one of two", behind.hp == 16, behind.hp)

	-- touching
	fs = Foes.new(rand(5))
	ready(fs, "aphid", 1030, 700)
	local t = farmer(1, 1000, 700)
	events = run(fs, { t }, {}, field(), 0.3)
	check("touching an aphid hurts", t.hp == 92, t.hp)
	check("being hurt is reported with the farmer's number", has(events, "hurt") and has(events, "hurt").id == 1)

	-- puffballs
	fs = Foes.new(rand(6))
	local puff = ready(fs, "puff", 1100, 700)
	puff.cd = 99
	local target = farmer(1, 1000, 700)
	local closest = 999
	run(fs, { target }, {}, field(), 2)
	for _ = 1, 20 do
		run(fs, { target }, {}, field(), 0.1)
		closest = math.min(closest, dist(puff, target))
	end
	check("a puffball keeps its distance", closest > 200, closest)
	puff.cd = 0
	run(fs, { target }, {}, field(), 0.1)
	check("it warns before it fires", puff.tell > 0 and #fs.balls == 0, puff.tell)
	run(fs, { target }, {}, field(), 0.35)
	check("still only a warning after .45 seconds", #fs.balls == 0)
	run(fs, { target }, {}, field(), 0.15)
	check("then one spore flies", #fs.balls == 1, #fs.balls)
	local g = field()
	events = run(fs, { target }, {}, g, 1.9)
	check("a spore that lands starts mold", g.molds > 0 and has(events, "spores") ~= nil, g.molds)
	check("the spore is gone", #fs.balls == 0, #fs.balls)
	check("the spore hurt the farmer who stood there", target.hp == 86, target.hp)
	fs = Foes.new(rand(7))
	local strong = ready(fs, "puff", 1300, 700, 2)
	strong.cd = 0
	run(fs, { target }, {}, field(), 0.7)
	check("the strongest puffball fires five spores", #fs.balls == 5, #fs.balls)

	-- popping
	fs = Foes.new(rand(8))
	local swollen, beside, away = ready(fs, "puff", 1000, 700), ready(fs, "puff", 1100, 700), ready(fs, "puff", 1000, 900)
	swollen.tell, beside.cd, away.cd = 0.4, 99, 99
	local by = farmer(1, 700, 700)
	by.s.dmg = 2
	events = run(fs, { by }, { shot(960, 700, 640, 25, 1) }, field(), 0.1)
	check("a swollen puffball takes more damage and pops", has(events, "pop") and fs.kills >= 1)
	check("the pop hurts what is close, with the shooter's boost", beside.dead == true, beside.hp)
	check("but not what is far", away.hp == 42, away.hp)
	check("and never the farmer", by.hp == 100)

	-- where they arrive
	local function places(name, farmers)
		local own = Foes.new(rand(9))
		local low, inside = 1e9, true
		for _ = 1, 1000 do
			local X, Y = Foes.place(own, farmers)
			inside = inside and X >= 20 and Y >= 20 and X <= N.W - 20 and Y <= N.H - 20
			for _, f in farmers do
				low = math.min(low, dist({ x = X, y = Y }, f))
			end
		end
		check(`arriving on the farm, {name}`, inside)
		check(`arriving 300 away or more, {name}`, low >= 300, low)
	end
	places("alone", { farmer(1, 1000, 700) })
	places("four spread out", { farmer(1, 500, 350), farmer(2, 1500, 350), farmer(3, 500, 1050), farmer(4, 1500, 1050) })
	places("one in each corner", { farmer(1, 18, 18), farmer(2, 1982, 18), farmer(3, 18, 1382), farmer(4, 1982, 1382) })
	local down = farmer(1, 500, 700)
	down.state = "fallen"
	places("one fallen", { down, farmer(2, 1000, 700) })

	-- they do not stand inside each other
	fs = Foes.new(rand(10))
	local u, v = ready(fs, "aphid", 1000, 700), ready(fs, "aphid", 1004, 700)
	run(fs, { farmer(1, 200, 700) }, {}, field(), 1)
	check("enemies push each other apart", dist(u, v) > 15, dist(u, v))
end
