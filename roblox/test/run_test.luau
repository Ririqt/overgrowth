local Cards = require("../src/shared/Cards")
local Farmers = require("../src/shared/Farmers")
local Ground = require("../src/shared/Ground")
local N = require("../src/shared/Numbers")
local Run = require("../src/shared/Run")

local DT = 1 / 30

return function(check, rand)
	local function steps(run, seconds, each)
		for _ = 1, math.floor(seconds / DT + 0.5) do
			Run.step(run, DT)
			if each then
				each()
			end
		end
	end
	local function team(n, seed)
		local run = Run.new(rand(seed or 1))
		for id = 1, n do
			Run.join(run, id)
		end
		return run
	end
	local function started(n, seed)
		local run = team(n, seed)
		for id = 1, n do
			Run.ready(run, id)
		end
		return run
	end
	local function tough(run)
		for _, f in run.farmers do
			f.s.hpMax, f.hp = 1e9, 1e9
		end
	end
	local function get(run, id)
		for _, f in run.farmers do
			if f.id == id then
				return f
			end
		end
		return nil
	end
	-- ends the wave at once
	local function clear(run)
		tough(run)
		run.queue = {}
		table.clear(run.foes.list)
		steps(run, 1.6)
	end
	local function pickAll(run)
		for _ = 1, 20 do
			for _, f in run.farmers do
				Run.choose(run, f.id, 1)
			end
		end
	end

	-- starting
	local run = team(1)
	check("waiting at first", run.mode == "wait")
	steps(run, 30)
	check("nothing starts while nobody is ready", run.mode == "wait" and run.timer == 0)
	Run.ready(run, 1)
	check("alone, being ready starts it at once", run.mode == "play" and run.wave == 1, run.mode)
	run = team(2)
	Run.ready(run, 1)
	check("with two, one is not enough", run.mode == "wait" and run.timer == 20, run.timer)
	steps(run, 19.9)
	check("still waiting after 19.9 seconds", run.mode == "wait")
	steps(run, 0.2)
	check("it starts after 20", run.mode == "play" and #run.farmers == 2)
	check("both ready starts at once", started(2).mode == "play")
	run = team(2)
	Run.ready(run, 1)
	Run.leave(run, 2)
	check("it starts when the one not ready leaves", run.mode == "play")
	run = team(2)
	Run.ready(run, 1)
	steps(run, 5)
	Run.leave(run, 1)
	check("the clock stops when the only ready one leaves", run.mode == "wait" and run.timer == 0, run.timer)
	Run.ready(run, 99)
	check("a stranger cannot be ready", run.mode == "wait" and run.timer == 0)
	Run.join(run, 2)
	check("joining twice counts once", #run.farmers == 1)

	-- the size of a wave
	local function arrivals(run, seconds)
		local seen, n = {}, 0
		steps(run, seconds, function()
			tough(run)
			for _, f in run.foes.list do
				if not seen[f.id] then
					seen[f.id] = true
					n += 1
				end
			end
		end)
		return n
	end
	run = started(2)
	check("wave 1 with two: 18 groups of aphids", Run.left(run) == 54, Run.left(run))
	local early = arrivals(run, 15)
	check("spread over the 30 seconds", early >= 24 and early <= 30, early)
	-- nobody shoots here, so the farm is full before the last ones come
	arrivals(run, 15)
	check("no more than 46 at once, and the rest wait", #run.foes.list == 45 and Run.left(run) == 54, #run.foes.list)
	table.clear(run.foes.list)
	arrivals(run, 10)
	check("they come once there is room", #run.queue == 0 and #run.foes.list == 9, #run.foes.list)
	run = started(1)
	arrivals(run, 30)
	check("wave 1 alone: 7 groups", #run.queue == 0 and #run.foes.list == 21, #run.foes.list)
	run = started(1)
	local most, least = 0, 999
	for _ = 1, 35 do
		local left = Run.left(run) + run.foes.kills
		most, least = math.max(most, left), math.min(least, left)
		steps(run, 1)
	end
	check("a pack that is still to come counts in full", most == 21 and least == 21, `{least} to {most}`)
	run = started(4)
	Run.startWave(run, 3)
	local most = 0
	steps(run, 60, function()
		tough(run)
		most = math.max(most, #run.foes.list)
	end)
	check("never more than 46 enemies out", most <= 46 and most >= 44, most)
	check("the rest waits its turn", #run.queue > 0)

	-- cards
	run = started(2)
	clear(run)
	check("cards after the wave", run.mode == "pick", run.mode)
	check("the first card is Corn Gatling", run.offers[1].stage == "grow" and table.concat(run.offers[1].cards) == "corn")
	check("everyone gets cards", run.offers[2] ~= nil and run.offers[1] ~= run.offers[2])
	check("a number outside the cards does nothing", Run.choose(run, 1, 2) == false and Run.choose(run, 1, 0) == false and Run.choose(run, 1, 1.5) == false)
	check("taking Corn", Run.choose(run, 1, 1) == true and get(run, 1).own.corn == true and get(run, 1).sel == "corn")
	check("then three different boosts", run.offers[1].stage == "boost" and #run.offers[1].cards == 3, #run.offers[1].cards)
	local cards = run.offers[1].cards
	check("no card twice", cards[1] ~= cards[2] and cards[2] ~= cards[3] and cards[1] ~= cards[3])
	check("nobody waits for the next wave alone", Run.choose(run, 1, 1) and run.mode == "pick" and run.offers[1] == nil)
	check("no second helping", Run.choose(run, 1, 1) == false)
	Run.choose(run, 2, 1)
	Run.choose(run, 2, 1)
	check("the next wave comes when all have picked", run.mode == "play" and run.wave == 2, run.wave)
	check("what the others took is known", #get(run, 1).picks == 2 and get(run, 1).picks[1] == "corn")
	check("cards only between waves", Run.choose(run, 1, 1) == false)
	clear(run)
	check("who has Corn skips to the boosts", run.offers[1].stage == "boost" and #run.offers[1].cards == 3)

	-- away from the keyboard
	run = started(2)
	clear(run)
	pickAll(run)
	check("both picked", run.mode == "play")
	run = started(2)
	clear(run)
	Run.choose(run, 1, 1)
	Run.choose(run, 1, 1)
	steps(run, 24.8)
	check("25 seconds to pick", run.mode == "pick" and not get(run, 2).own.corn)
	steps(run, 0.3)
	check("then the first card is taken", get(run, 2).own.corn == true and run.offers[2].stage == "boost")
	local first = run.offers[2].cards[1]
	steps(run, 25.1)
	check("and the first boost, and the run goes on", get(run, 2).picks[2] == first and run.mode == "play" and run.wave == 2)

	-- what the boosts do
	local f = Farmers.new(1)
	f.hp, f.water = 50, 10
	Cards.take(f, "bark")
	check("Thick Bark", f.s.hpMax == 125 and f.hp == 90, f.hp)
	Cards.take(f, "roots")
	check("Deep Roots", f.s.waterMax == 130 and f.water == 130 and f.s.regen == 1.25)
	Cards.take(f, "boots")
	check("Light Boots", math.abs(f.s.speed - 1.1) < 1e-9 and math.abs(f.s.rollCd - 0.95 * 0.82) < 1e-9)
	check("one farmer's boost is not everyone's", Farmers.new(2).s.hpMax == 100 and N.START.hpMax == 100)
	f = Farmers.new(1)
	local r, five = rand(3), false
	for _ = 1, 20 do
		local offer = Cards.offer(f, "boost", r)
		for _, id in offer do
			local n = 0
			for _, p in f.picks do
				n += if p == id then 1 else 0
			end
			five = five or n >= 4
		end
		Cards.take(f, offer[1])
	end
	check("no boost is offered a fifth time", not five and #f.picks == 20, #f.picks)
	check("nothing left to offer", #Cards.offer(f, "boost", r) == 0)

	-- winning, and again
	run = started(2)
	clear(run)
	pickAll(run)
	clear(run)
	pickAll(run)
	check("wave 3", run.mode == "play" and run.wave == 3, run.wave)
	Ground.infect(run.ground, 100, 100)
	run.ground.changed = {}
	clear(run)
	check("clearing wave 3 wins", run.mode == "over" and run.won == true, run.mode)
	steps(run, 60)
	check("it waits for someone to go again", run.mode == "over" and run.timer == 0)
	Run.again(run, 1)
	check("one of two is not enough", run.mode == "over" and run.timer == 20)
	local held = run.farmers[1]
	Run.again(run, 2)
	local clean = true
	for _, v in run.ground.tile do
		clean = clean and v == Ground.GRASS
	end
	check("both start a clean run", run.mode == "play" and run.wave == 1 and clean and run.foes.kills == 0 and run.won == false)
	check("the old rot is listed as grass again", run.ground.changed[Ground.at(100, 100)] == Ground.GRASS)
	check("plants and boosts are gone", run.farmers[1] == held and held.own.corn == nil and held.hp == 100 and held.s.hpMax == 100 and #held.picks == 0)
	run = started(2)
	Run.startWave(run, 3)
	clear(run)
	Run.again(run, 1)
	steps(run, 20.1)
	check("or 20 seconds after the first", run.mode == "play" and run.wave == 1)

	-- joining late
	run = started(1)
	Run.join(run, 2)
	check("who joins during a wave watches", get(run, 2).state == "out")
	check("the wave keeps its size", run.players == 1)
	clear(run)
	check("one wave cleared: in, without cards", get(run, 2).state == "up" and run.offers[2] == nil and run.offers[1] ~= nil)
	pickAll(run)
	check("the next wave is for two", run.players == 2, run.players)
	Run.join(run, 3)
	clear(run)
	check("two waves cleared: one of each", get(run, 3).state == "up" and run.offers[3].stage == "grow")
	Run.choose(run, 3, 1)
	check("first to grow, then a boost", run.offers[3].stage == "boost")
	Run.choose(run, 3, 1)
	check("and no more", run.offers[3] == nil)
	run = started(1)
	run.wave = 6
	Run.join(run, 2)
	get(run, 2).own.corn = true
	clear(run)
	check("three boosts after six waves, on one clock", run.mode == "pick", run.mode)
	Run.choose(run, 1, 1)
	Run.choose(run, 1, 1)
	steps(run, 25.5)
	check("all taken after 25 seconds", #get(run, 2).picks == 3 and run.mode == "play", #get(run, 2).picks)
	run = started(1)
	clear(run)
	Run.join(run, 2)
	check("who joins while cards are open plays the next wave", get(run, 2).state == "up")

	-- leaving
	run = started(2)
	clear(run)
	Run.choose(run, 1, 1)
	Run.choose(run, 1, 1)
	Run.leave(run, 2)
	check("leaving with cards open lets the others go on", run.mode == "play" and run.wave == 2)
	Run.leave(run, 1)
	check("the last one leaving empties the farm", run.mode == "wait" and #run.farmers == 0 and #run.foes.list == 0)
	steps(run, 2)
	Run.join(run, 5)
	Run.ready(run, 5)
	check("the next one starts fresh", run.mode == "play" and run.wave == 1)
	Run.leave(run, 77)
	check("a stranger leaving changes nothing", #run.farmers == 1)

	-- losing
	get(run, 5).hp = 0
	steps(run, 0.1)
	check("alone, no health ends the run", run.mode == "over" and run.won == false)
end
