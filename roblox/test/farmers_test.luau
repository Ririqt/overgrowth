local Farmers = require("../src/shared/Farmers")
local Ground = require("../src/shared/Ground")
local N = require("../src/shared/Numbers")

local DT = 1 / 30

return function(check, rand)
	local function field()
		local g = Ground.new(rand(1))
		Ground.setLimit(g, 1, 1)
		return g
	end
	-- steps a farmer for some seconds and returns every shot
	local function run(f, g, seconds, rng)
		local all = {}
		for _ = 1, math.floor(seconds / DT + 0.5) do
			for _, s in Farmers.step(f, g, DT, rng or rand(5)) do
				table.insert(all, s)
			end
		end
		return all
	end
	local function near(a, b, by)
		return math.abs(a - b) <= by
	end

	local f = Farmers.new(7)
	check("a new farmer has only the Pea Popper", f.sel == "pea" and f.own.pea == true and f.own.corn == nil)
	check("a new farmer stands", f.state == "up" and f.hp == 100 and f.water == 100)

	-- shooting
	f.fire = true
	local shots = run(f, field(), 1)
	check("Pea Popper fires 5 or 6 shots a second", #shots == 5 or #shots == 6, #shots)
	check("a pea does 10 damage", shots[1].d == 10 and shots[1].k == "pea")
	check("peas cost no water", f.water == 100, f.water)
	check("a shot knows who fired it", shots[1].by == 7)
	check("shots have their own numbers", shots[1].id ~= shots[2].id)
	check("a shot flies along the aim", shots[1].vx > 600 and math.abs(shots[1].vy) < 30 and shots[1].x > f.x)
	f.fire = false
	check("no shots without firing", #run(f, field(), 0.5) == 0)

	local c = Farmers.new(1)
	c.own.corn = true
	check("switching to an owned plant", Farmers.select(c, "corn") == true and c.sel == "corn")
	c.fire, c.water = true, 90
	local g = field()
	for i = 1, #g.tile do
		g.tile[i] = Ground.ROT
	end
	local kernels = run(c, g, 1)
	check("Corn fires about 13 shots a second", #kernels >= 13 and #kernels <= 14, #kernels)
	check("Corn costs 1.3 water a shot", near(c.water, 90 - 1.3 * #kernels + 5.5, 0.01), c.water)
	check("a kernel does 7.8 damage", kernels[1].d == 7.8)

	-- boosts change the shots
	local b = Farmers.new(1)
	b.s.dmg, b.s.rate, b.fire = 1.4, 2, true
	local strong = run(b, field(), 1)
	check("damage and speed boosts count", near(strong[1].d, 14, 1e-9) and #strong >= 10 and #strong <= 11, #strong)

	-- water
	local w = Farmers.new(1)
	w.water = 0
	run(w, field(), 1)
	check("water comes back at 13 a second on grass", near(w.water, 13, 0.01), w.water)
	w.water = 0
	run(w, g, 1)
	check("water comes back at 5.5 a second elsewhere", near(w.water, 5.5, 0.01), w.water)
	w.water = 99
	run(w, field(), 1)
	check("water stops at its limit", w.water == 100)

	-- with no water, Corn drinks health, down to 20
	local d = Farmers.new(1)
	d.own.corn, d.sel, d.fire, d.water = true, "corn", true, 0
	d.s.regen = 0
	local early = run(d, g, 0.2)
	check("nothing comes out for the first quarter second", #early == 0 and d.hp == 100, d.hp)
	local sap = run(d, g, 1)
	check("then health is spent", #sap > 5 and d.hp < 100, d.hp)
	run(d, g, 20)
	check("but never below 20", d.hp == 20, d.hp)

	-- mold
	local m = Farmers.new(1)
	local moldy = field()
	moldy.tile[Ground.at(m.x, m.y)] = Ground.MOLD
	run(m, moldy, 1)
	check("mold hurts", m.hp == 90, m.hp)

	-- hits
	local h = Farmers.new(1)
	check("a hit hurts", Farmers.hit(h, 30) == true and h.hp == 70, h.hp)
	check("the next hit right after does nothing", Farmers.hit(h, 30) == false and h.hp == 70)
	run(h, field(), 0.7)
	check("still safe after .7 seconds", Farmers.hit(h, 30) == false)
	run(h, field(), 0.1)
	check("not safe any more after .8 seconds", Farmers.hit(h, 30) == true and h.hp == 40, h.hp)
	run(h, field(), 1)
	Farmers.hit(h, 500)
	check("health never goes below 0", h.hp == 0, h.hp)
	check("no second hit at 0 health", Farmers.hit(h, 10) == false)

	-- dodging
	local r = Farmers.new(1)
	check("a dodge starts", Farmers.dodge(r) == true)
	check("nothing hits during a dodge", Farmers.hit(r, 30) == false and r.hp == 100)
	r.fire = true
	check("no shots during a dodge", #run(r, field(), 0.2) == 0)
	check("no second dodge yet", Farmers.dodge(r) == false)
	run(r, field(), 0.7)
	check("still none after .9 seconds", Farmers.dodge(r) == false)
	run(r, field(), 0.1)
	check("a new dodge after 1 second", Farmers.dodge(r) == true)

	check("a plant you do not own cannot be chosen", Farmers.select(Farmers.new(1), "corn") == false)
	check("a plant that does not exist cannot be chosen", Farmers.select(Farmers.new(1), "dmg") == false)

	-- fallen farmers and watchers are out of it
	for _, state in { "fallen", "out" } do
		local x = Farmers.new(1)
		x.state, x.hp, x.fire, x.water = state, 0, true, 50
		check(`{state}: no shots`, #run(x, moldy, 1) == 0)
		check(`{state}: no damage`, Farmers.hit(x, 10) == false and x.hp == 0)
		check(`{state}: no dodge`, Farmers.dodge(x) == false)
	end

	local one, two = Farmers.new(1), Farmers.new(2)
	one.fire, two.fire = true, true
	local a, z = run(one, field(), 0.3), run(two, field(), 0.3)
	check("two farmers' shots carry their own number", a[1].by == 1 and z[1].by == 2)
	check("farmers do not share their boosts", one.s ~= two.s and one.own ~= two.own)
end
