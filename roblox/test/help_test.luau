local Foes = require("../src/shared/Foes")
local Ground = require("../src/shared/Ground")
local Run = require("../src/shared/Run")

local DT = 1 / 30

return function(check, rand)
	local function steps(run, seconds)
		for _ = 1, math.floor(seconds / DT + 0.5) do
			Run.step(run, DT)
		end
	end
	-- a wave that goes on without enemies getting in the way
	local function quiet(n)
		local run = Run.new(rand(1))
		for id = 1, n do
			Run.join(run, id)
			run.farmers[id].x = 200 + 400 * id
		end
		for id = 1, n do
			Run.ready(run, id)
		end
		run.spawnT = 1e9
		run.queue = { "aphid", "aphid" }
		local far = Foes.spawn(run.foes, "puff", 1990, 1390, 0, 1, 1)
		far.born = 1e9
		for _ = 1, 3 do
			Foes.spawn(run.foes, "puff", 1990, 1390, 0, 1, 1).born = 1e9
		end
		return run, run.farmers[1], run.farmers[2], run.farmers[3]
	end

	local run, a, b = quiet(2)
	a.hp = 0
	steps(run, DT)
	check("at 0 health you fall, and the run goes on", a.state == "fallen" and run.mode == "play", a.state)
	check("25 seconds to be helped", a.left > 24.9 and a.left <= 25, a.left)
	steps(run, 5)
	check("the clock runs", math.abs(a.left - 20) < 0.1, a.left)
	check("water does not come back while fallen", a.hp == 0)

	b.x, b.y = a.x + 60, a.y
	steps(run, 2.9)
	check("not up before 3 seconds", a.state == "fallen" and a.helped > 2.8, a.helped)
	check("the clock stops while being helped", math.abs(a.left - 20) < 0.1, a.left)
	b.x = a.x + 61
	steps(run, 0.1)
	check("stepping away starts the 3 seconds again", a.helped == 0 and a.state == "fallen", a.helped)
	b.x = a.x + 20
	steps(run, 2.9)
	check("not up yet", a.state == "fallen")
	a.s.hpMax = 150
	steps(run, 0.2)
	check("up after 3 seconds with 40% health", a.state == "up" and a.hp == 60, a.hp)
	check("and safe for a moment", a.inv > 0.5 and a.inv <= 0.75, a.inv)

	-- sitting out
	run, a, b = quiet(2)
	a.hp = 0
	steps(run, 25.2)
	check("out after 25 seconds", a.state == "out" and run.mode == "play", a.state)
	b.x, b.y = a.x, a.y
	steps(run, 4)
	check("then nobody can help any more", a.state == "out")
	a.s.hpMax = 150
	run.queue = {}
	table.clear(run.foes.list)
	steps(run, 1.6)
	check("back at half health when the wave is cleared", a.state == "up" and a.hp == 75 and run.mode == "pick", a.hp)
	check("with cards like everyone", run.offers[1] ~= nil)

	-- still fallen when the wave ends
	run, a, b = quiet(2)
	a.hp = 0
	steps(run, 1)
	run.queue = {}
	table.clear(run.foes.list)
	steps(run, 1.6)
	check("fallen at the end of the wave: back at half health too", a.state == "up" and a.hp == 50, a.hp)
	check("no help is left over", a.helped == 0 and a.left == 0, a.left)

	-- two helpers, and helpers who cannot
	local c
	run, a, b, c = quiet(3)
	a.hp = 0
	steps(run, DT)
	b.x, b.y, c.x, c.y = a.x, a.y, a.x, a.y
	steps(run, 2.8)
	check("two helpers are not faster", a.state == "fallen" and a.helped < 2.9, a.helped)
	run, a, b, c = quiet(3)
	b.x, b.y = a.x, a.y
	a.hp, b.hp = 0, 0
	steps(run, 4)
	check("a fallen farmer cannot help", a.state == "fallen" and b.state == "fallen" and a.helped == 0 and b.helped == 0)

	-- losing
	run, a = quiet(1)
	a.hp = 0
	steps(run, DT)
	check("alone, 0 health ends the run", run.mode == "over" and run.won == false, run.mode)
	run, a, b = quiet(2)
	a.hp, b.hp = 0, 0
	steps(run, DT)
	check("everyone falling at once ends the run", run.mode == "over" and run.won == false)
	run, a, b = quiet(2)
	a.hp = 0
	steps(run, 2)
	b.hp = 0
	steps(run, DT)
	check("the last one falling ends the run", run.mode == "over" and run.won == false)

	-- the last farmer falls in the step that kills the last enemy
	run, a = quiet(1)
	run.queue = {}
	run.wave = 3
	run.clearT = 1.49
	table.clear(run.foes.list)
	local last = Foes.spawn(run.foes, "aphid", a.x + 20, a.y, 0, 1, 1)
	last.born, a.hp, a.aim, a.fire = 0, 1, 0, true
	last.hp = 1
	steps(run, DT)
	check("both at once: the enemy is dead", #run.foes.list == 0)
	check("and the run is lost, not won", run.mode == "over" and run.won == false, run.mode)

	-- leaving
	run, a, b = quiet(2)
	a.hp = 0
	steps(run, 1)
	b.x, b.y = a.x, a.y
	steps(run, 1)
	local was = a.left
	Run.leave(run, 2)
	check("if the only one standing leaves, the run is over", run.mode == "over" and run.won == false)
	run, a, b, c = quiet(3)
	a.hp = 0
	steps(run, 1)
	b.x, b.y = a.x, a.y
	steps(run, 1)
	was = a.left
	Run.leave(run, 2)
	steps(run, 1)
	check("if the helper leaves, the clock runs on", a.state == "fallen" and a.left < was - 0.9 and a.helped == 0, a.left)
	Run.leave(run, 1)
	steps(run, 1)
	check("a fallen farmer leaving stops nothing", run.mode == "play" and #run.farmers == 1)

	-- mold
	run, a, b = quiet(2)
	a.hp = 5
	run.ground.tile[Ground.at(a.x, a.y)] = Ground.MOLD
	steps(run, 0.5)
	check("mold can make you fall", a.state == "fallen", a.state)
	Run.again(run, 1)
	check("no new run while this one goes on", run.mode == "play")
end
