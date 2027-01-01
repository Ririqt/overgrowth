local Foes = require("../src/shared/Foes")
local Guard = require("../src/shared/Guard")
local N = require("../src/shared/Numbers")
local Place = require("../src/shared/Place")
local Run = require("../src/shared/Run")
local Wire = require("../src/shared/Wire")

local DT = 1 / 30

return function(check, rand)
	local function started(n)
		local run = Run.new(rand(1))
		for id = 1, n do
			Run.join(run, id)
		end
		for id = 1, n do
			Run.ready(run, id)
		end
		return run
	end
	local function ball(id, x, y)
		return { id = id, x = x, y = y, vx = 0, vy = 265, r = 9, d = 14, life = 1 }
	end
	local function near(a, b, by)
		return math.abs(a - b) <= by
	end

	-- there and back
	local run = started(2)
	local r = rand(2)
	local a = run.farmers[1]
	a.id = 9007199254740991 -- the largest number a player could have
	a.x, a.y, a.aim, a.hp, a.water, a.fire = 18, 1382, 4, 73.2, 41.7, true
	a.own.corn, a.sel, a.s.hpMax = true, "corn", 125
	run.farmers[2].state, run.farmers[2].left, run.farmers[2].helped, run.farmers[2].hp = "fallen", 12.5, 1.5, 0
	for _ = 1, 20 do
		Foes.spawn(run.foes, if r() < 0.5 then "aphid" else "puff", r() * N.W, r() * N.H, math.floor(r() * 3), 1, 1)
	end
	run.foes.list[1].hp = run.foes.list[1].max / 4
	run.foes.list[2].tell, run.foes.list[2].born = 0.3, 0
	run.foes.balls = { ball(65535, 2000, 0) }
	run.time = 1234.5
	local got = Wire.unpack(Wire.pack(run))
	check("time", got.time == 1234.5, got.time)
	check("how many", #got.foes == 20 and #got.balls == 1 and #got.farmers == 2)
	local worst, same = 0, true
	for i, f in run.foes.list do
		local o = got.foes[i]
		local sx, sz = Place.toStuds(f.x, f.y)
		worst = math.max(worst, math.abs(o.x - sx), math.abs(o.y - sz))
		same = same and o.id == f.id and o.k == f.k and o.tier == f.tier
	end
	check("places within .05 studs", worst <= 0.05, worst)
	check("the right enemies", same)
	check("health of an enemy", near(got.foes[1].hp, 0.25, 0.01), got.foes[1].hp)
	check("warning and digging out", got.foes[2].tell == true and got.foes[2].born == false and got.foes[1].born == true and got.foes[1].tell == false)
	check("a spore in the corner", near(got.balls[1].x, 100, 0.05) and near(got.balls[1].y, -72, 0.05) and got.balls[1].id == 65535)
	check("the way a spore flies", near(got.balls[1].dir, math.pi / 2, 0.02), got.balls[1].dir)
	local o = got.farmers[1]
	check("a farmer", o.id == a.id and near(o.x, -98.2, 0.05) and near(o.y, 66.2, 0.05) and near(math.cos(o.aim), math.cos(4), 0.02))
	check("health and water", o.hp == 74 and o.hpMax == 125 and o.water == 41 and o.waterMax == 100, o.hp)
	check("plant and state", o.sel == "corn" and o.fire == true and o.state == "up")
	local z = got.farmers[2]
	check("a fallen farmer", z.state == "fallen" and near(z.left, 12.5, 0.1) and near(z.helped, 1.5, 0.05) and z.hp == 0, z.left)

	-- size
	run = started(4)
	run.foes.list = {}
	for _ = 1, 46 do
		Foes.spawn(run.foes, "aphid", 500, 500, 0, 1, 4)
	end
	for i = 1, 60 do
		table.insert(run.foes.balls, ball(i, 100, 100))
	end
	check("everything at once fits", buffer.len(Wire.pack(run)) <= 900, buffer.len(Wire.pack(run)))
	for _, f in run.farmers do
		f.x, f.y = 1500, 700
	end
	table.insert(run.foes.balls, ball(61, 1510, 700))
	local full = Wire.unpack(Wire.pack(run))
	local kept = false
	for _, b in full.balls do
		kept = kept or b.id == 61
	end
	check("too many spores: the close ones are kept", #full.balls == 60 and kept, #full.balls)
	check("and it still fits", buffer.len(Wire.pack(run)) <= 900)
	check("the farm keeps all its spores", #run.foes.balls == 61)
	check("an empty farm can be sent", #Wire.unpack(Wire.pack(Run.new(r))).farmers == 0)

	-- the ground: all of it for someone new, then only what changed
	local g = run.ground
	g.tile[1], g.tile[N.CX * N.CY], g.tile[700] = 1, 2, 1
	local whole = Wire.unpackGround(Wire.packGround(g))
	local equal = #whole == #g.tile
	for i, v in g.tile do
		equal = equal and whole[i] == v
	end
	check("the whole ground", equal)
	check("the whole ground is small", buffer.len(Wire.packGround(g)) <= 1000, buffer.len(Wire.packGround(g)))
	local some = Wire.unpackTiles(Wire.packTiles({ [3] = 1, [1750] = 2, [900] = 0 }))
	check("changed tiles", some[3] == 1 and some[1750] == 2 and some[900] == 0)
	check("nothing changed", next(Wire.unpackTiles(Wire.packTiles({}))) == nil)

	-- wishes from devices
	run = started(2)
	local gd = Guard.new()
	local f = run.farmers[1]
	local now = 0
	local function wish(kind, value, id)
		now += 0.1
		return Guard.wish(gd, run, id or 1, kind, value, now)
	end
	check("aim", wish("aim", 2) == true and f.aim == 2)
	for name, bad in { nan = 0 / 0, infinite = math.huge, minus = -math.huge, text = "2", list = { 2 }, yes = true } :: { [string]: any } do
		check(`aim as {name} is refused`, wish("aim", bad) == false and f.aim == 2)
	end
	check("aim as nothing is refused", wish("aim", nil) == false)
	check("a huge aim stays an angle", wish("aim", 1e300) == true and f.aim >= 0 and f.aim < 7, f.aim)
	check("fire", wish("fire", true) == true and f.fire == true)
	check("fire as text is refused", wish("fire", "no") == false and f.fire == true)
	check("a plant not owned is refused", wish("plant", "corn") == false and f.sel == "pea")
	check("a plant as a list is refused", wish("plant", {}) == false)
	f.own.corn = true
	check("an owned plant", wish("plant", "corn") == true and f.sel == "corn")
	check("an unknown wish is refused", wish("hp", 9999) == false and wish(nil, nil) == false and wish({}, 1) == false)
	check("a stranger is refused", wish("fire", true, 99) == false)
	check("dodge", wish("dodge") == true and f.roll > 0)
	check("not twice", wish("dodge") == false)
	check("no cards during a wave", wish("card", 1) == false)
	check("no going again during a wave", wish("again") == false)
	f.state, f.roll, f.rollCd = "fallen", 0, 0
	check("a fallen farmer cannot dodge", wish("dodge") == false)
	f.state = "up"

	run.queue = {}
	for _ = 1, 50 do
		Run.step(run, DT)
	end
	check("cards are open", run.mode == "pick", run.mode)
	check("no dodging while cards are open", wish("dodge") == false)
	for name, bad in { zero = 0, far = 4, half = 1.5, text = "1", nan = 0 / 0, list = {} } :: { [string]: any } do
		check(`card {name} is refused`, wish("card", bad, 2) == false)
	end
	check("a card", wish("card", 1, 2) == true and run.farmers[2].own.corn == true)

	local wait = Run.new(r)
	Run.join(wait, 1)
	check("ready", Guard.wish(Guard.new(), wait, 1, "ready", nil, 0) == true and wait.mode == "play")
	check("not ready twice", Guard.wish(Guard.new(), wait, 1, "ready", nil, 0) == false)
	wait.farmers[1].hp = 0
	Run.step(wait, DT)
	check("again", Guard.wish(Guard.new(), wait, 1, "again", nil, 0) == true and wait.mode == "play")

	-- far too many wishes
	run = started(2)
	gd = Guard.new()
	local let = 0
	for i = 1, 500 do
		if Guard.wish(gd, run, 1, "aim", i / 500, 10 + i / 1000) then
			let += 1
		end
	end
	check("no more than 60 wishes a second", let == 60, let)
	check("the others are not slowed down", Guard.wish(gd, run, 2, "aim", 1, 10.5) == true)
	check("a second later it works again", Guard.wish(gd, run, 1, "aim", 1, 11.1) == true)

	-- walking
	run = started(1)
	gd = Guard.new()
	f = run.farmers[1]
	f.x, f.y = 1000, 700
	now = 100
	local x, y = Guard.move(gd, f, 1000, 700, now)
	local held = 0
	local function go(speed, seconds)
		local way = 0
		for _ = 1, math.floor(seconds / DT + 0.5) do
			now += DT
			local nx = x + speed * DT * (if x > 1000 then -1 else 1)
			local gx, gy = Guard.move(gd, f, nx, y, now)
			if gx ~= nx then
				held += 1
			end
			way += math.abs(gx - x)
			x, y = gx, gy
		end
		return way
	end
	go(218, 5)
	check("walking is allowed", held == 0, held)
	f.roll = 0.26
	go(600, 0.26)
	f.roll = 0
	go(218, 2)
	check("a dodge is allowed", held == 0, held)
	f.s.speed = 1.4
	go(218 * 1.4, 5)
	check("Light Boots are allowed", held == 0, held)
	f.s.speed = 1
	local way = go(218 * 3, 10)
	check("three times the speed is held back", held > 50 and way < 218 * 1.3 * 10 + 240, way)
	now += 5
	Guard.move(gd, f, x, y, now)
	local jx, jy = Guard.move(gd, f, x + 300, y, now + DT)
	check("a jump of 300 is put back", jx == x and jy == y, jx)
	jx, jy = Guard.move(gd, f, 0 / 0, y, now + DT)
	check("a place that is not a number is put back", jx == x and jy == y, jx)
	jx, jy = Guard.move(gd, f, x, math.huge, now + DT)
	check("so is an endless one", jx == x and jy == y, jy)
	f.state = "fallen"
	now += 5
	held = 0
	way = go(218, 3)
	check("a fallen farmer does not walk", way <= 20, way)
	f.state = "up"
	Guard.forget(gd, 1)
	jx, jy = Guard.move(gd, f, 5, 5000, now)
	check("nobody stands off the farm", jx == 18 and jy == N.H - 18, jy)
	check("after forgetting, any place on the farm is fine", jx ~= x)
end
