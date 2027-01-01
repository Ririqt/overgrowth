--!strict
-- One run on one farm: waiting for everyone, waves, cards, and the end.

local Cards = require("./Cards")
local Farmers = require("./Farmers")
local Foes = require("./Foes")
local Ground = require("./Ground")
local Numbers = require("./Numbers")

local Run = {}

export type Offer = {
	stage: string, -- "grow" or "boost"
	cards: { string },
	left: number, -- seconds until the first card is taken
}
export type Run = {
	mode: string, -- "wait", "play", "pick" or "over"
	wave: number,
	timer: number, -- seconds on the clock that is running, 0 if none is
	won: boolean,
	time: number, -- seconds since the farm opened
	farmers: { Farmers.Farmer },
	players: number, -- farmers when this wave started; its size follows them
	foes: Foes.Foes,
	ground: Ground.Ground,
	shots: { Farmers.Shot },
	offers: { [number]: Offer },
	queue: { string }, -- enemies that have yet to arrive
	gap: number,
	spawnT: number,
	clearT: number,
	yes: { [number]: boolean }, -- who is ready, or wants to go again
	late: { [number]: boolean }, -- who joined during this wave
	owed: { [number]: { string } }, -- cards still to come, by stage
	oneClock: { [number]: boolean }, -- whose cards all share 25 seconds
	rng: () -> number,
}

function Run.new(rng: () -> number): Run
	return {
		mode = "wait",
		wave = 0,
		timer = 0,
		won = false,
		time = 0,
		farmers = {},
		players = 0,
		foes = Foes.new(rng),
		ground = Ground.new(rng),
		shots = {},
		offers = {},
		queue = {},
		gap = 0,
		spawnT = 0,
		clearT = 0,
		yes = {},
		late = {},
		owed = {},
		oneClock = {},
		rng = rng,
	}
end

local function find(run: Run, id: number): (Farmers.Farmer?, number)
	for i, f in run.farmers do
		if f.id == id then
			return f, i
		end
	end
	return nil, 0
end

local function anyoneUp(run: Run): boolean
	for _, f in run.farmers do
		if f.state == "up" then
			return true
		end
	end
	return false
end

-- an empty farm with fresh grass. What was not grass is listed as changed, so devices hear about it
local function clean(run: Run)
	local old = run.ground
	run.ground = Ground.new(run.rng)
	for i, v in old.tile do
		if v ~= Ground.GRASS or old.changed[i] then
			run.ground.changed[i] = Ground.GRASS
		end
	end
	run.foes = Foes.new(run.rng)
	run.won = false
	run.timer = 0
	for _, list in { run.shots, run.offers, run.queue, run.yes, run.late, run.owed, run.oneClock } :: { any } do
		table.clear(list)
	end
end

function Run.startWave(run: Run, wave: number)
	run.wave = wave
	run.mode = "play"
	run.timer = 0
	run.players = #run.farmers
	run.clearT = 0
	run.spawnT = 1.4
	table.clear(run.offers)
	table.clear(run.owed)
	table.clear(run.oneClock)
	table.clear(run.late)
	Ground.setLimit(run.ground, wave, run.players)

	local size = Numbers.WAVES[math.min(wave, #Numbers.WAVES)]
	local queue: { string } = {}
	for _, k in Numbers.FOE_ORDER do
		for _ = 1, Numbers.scaled(size.foes[k] or 0, Numbers.team(run.players).foes) do
			table.insert(queue, k)
		end
	end
	for i = #queue, 2, -1 do
		local j = math.min(i, math.floor(run.rng() * i) + 1)
		queue[i], queue[j] = queue[j], queue[i]
	end
	run.queue = queue
	run.gap = size.over / #queue
end

-- everyone starts over, where they stand
local function startRun(run: Run)
	clean(run)
	for _, f in run.farmers do
		local x, y, aim = f.x, f.y, f.aim
		for key, value in Farmers.new(f.id) :: any do
			(f :: any)[key] = value
		end
		f.x, f.y, f.aim = x, y, aim
	end
	Run.startWave(run, 1)
end

-- gives a farmer their next cards, if they still have some coming
local function deal(run: Run, f: Farmers.Farmer)
	local before = run.offers[f.id]
	run.offers[f.id] = nil
	local owed = run.owed[f.id]
	while owed and #owed > 0 do
		local stage = table.remove(owed, 1) :: string
		local cards = Cards.offer(f, stage, run.rng)
		if #cards > 0 then
			local left = if before and run.oneClock[f.id] then before.left else Numbers.CARD_TIME
			run.offers[f.id] = { stage = stage, cards = cards, left = left }
			return
		end
	end
end

local function owe(run: Run, f: Farmers.Farmer, joinedLate: boolean)
	local owed: { string } = {}
	if joinedLate then
		-- one of each for every two waves the others have cleared
		local n = run.wave // 2
		for _, stage in { "grow", "boost" } do
			for _ = 1, n do
				table.insert(owed, stage)
			end
		end
		run.oneClock[f.id] = true
	else
		owed = { "grow", "boost" }
	end
	run.owed[f.id] = owed
	deal(run, f)
end

-- moves on as soon as nobody has to be waited for
local function settle(run: Run)
	if run.mode == "wait" or run.mode == "over" then
		local all, any = #run.farmers > 0, false
		for _, f in run.farmers do
			if run.yes[f.id] then
				any = true
			else
				all = false
			end
		end
		if all then
			startRun(run)
		elseif not any then
			run.timer = 0
		elseif run.timer <= 0 then
			run.timer = Numbers.READY_TIME
		end
	elseif run.mode == "pick" then
		if next(run.offers) == nil then
			Run.startWave(run, run.wave + 1)
			return
		end
		run.timer = 0
		for _, offer in run.offers do
			run.timer = math.max(run.timer, offer.left)
		end
	end
end

local function finish(run: Run, won: boolean)
	run.mode = "over"
	run.won = won
	run.timer = 0
	table.clear(run.yes)
	table.clear(run.shots)
end

local function waveCleared(run: Run)
	table.clear(run.shots)
	table.clear(run.foes.balls)
	for _, f in run.farmers do
		f.fire = false
		if f.state ~= "up" then
			Farmers.stand(f, if run.late[f.id] then 1 else Numbers.BACK_HEALTH)
		end
	end
	if run.wave == Numbers.LAST then
		finish(run, true)
		return
	end
	run.mode = "pick"
	for _, f in run.farmers do
		owe(run, f, run.late[f.id] == true)
	end
	settle(run)
end

function Run.join(run: Run, id: number)
	if find(run, id) then
		return
	end
	local f = Farmers.new(id)
	table.insert(run.farmers, f)
	if run.mode == "play" then
		f.state = "out"
		run.late[id] = true
	elseif run.mode == "pick" then
		owe(run, f, true)
	end
end

function Run.leave(run: Run, id: number)
	local f, i = find(run, id)
	if not f then
		return
	end
	table.remove(run.farmers, i)
	run.offers[id] = nil
	run.owed[id] = nil
	run.oneClock[id] = nil
	run.yes[id] = nil
	run.late[id] = nil
	if #run.farmers == 0 then
		clean(run)
		run.mode = "wait"
		run.wave = 0
		return
	end
	if run.mode == "play" and not anyoneUp(run) then
		finish(run, false)
	else
		settle(run)
	end
end

function Run.ready(run: Run, id: number)
	if run.mode == "wait" and find(run, id) then
		run.yes[id] = true
		settle(run)
	end
end

function Run.again(run: Run, id: number)
	if run.mode == "over" and find(run, id) then
		run.yes[id] = true
		settle(run)
	end
end

-- takes card number n; false if that is not possible
function Run.choose(run: Run, id: number, n: number): boolean
	local f, offer = find(run, id), run.offers[id]
	if run.mode ~= "pick" or not f or not offer then
		return false
	end
	local card = offer.cards[n]
	if not card then
		return false
	end
	Cards.take(f, card)
	deal(run, f)
	settle(run)
	return true
end

-- how many enemies this wave still has, on the farm and on their way
function Run.left(run: Run): number
	local n = #run.foes.list
	for _, k in run.queue do
		n += Numbers.FOES[k].pack
	end
	return n
end

local function arrive(run: Run)
	local k = run.queue[#run.queue]
	local pack = Numbers.FOES[k].pack
	if #run.foes.list + pack > Numbers.MAX_OUT then
		return
	end
	table.remove(run.queue)
	run.spawnT = run.gap
	local x, y = Foes.place(run.foes, run.farmers)
	for _ = 1, pack do
		local dx, dy = 0, 0
		if pack > 1 then
			dx, dy = (run.rng() * 2 - 1) * Foes.SCATTER, (run.rng() * 2 - 1) * Foes.SCATTER
		end
		local fx, fy = math.clamp(x + dx, 20, Numbers.W - 20), math.clamp(y + dy, 20, Numbers.H - 20)
		Foes.spawn(run.foes, k, fx, fy, 0, run.wave, run.players)
	end
end

local function play(run: Run, dt: number): { Foes.Event }
	for _, f in run.farmers do
		for _, shot in Farmers.step(f, run.ground, dt, run.rng) do
			table.insert(run.shots, shot)
		end
	end
	Ground.step(run.ground, dt)
	local events = Foes.step(run.foes, run.farmers, run.shots, run.ground, dt)

	Farmers.help(run.farmers, dt)
	for _, f in run.farmers do
		if f.state == "up" and f.hp <= 0 then
			Farmers.fall(f)
		end
	end
	-- this comes before the end of the wave: falling together with the last enemy is a loss
	if not anyoneUp(run) then
		finish(run, false)
		return events
	end

	if #run.queue > 0 then
		run.spawnT -= dt
		if #run.foes.list < 3 and run.spawnT > 1.2 then
			run.spawnT = 1.2
		end
		if run.spawnT <= 0 then
			arrive(run)
		end
	elseif #run.foes.list == 0 then
		run.clearT += dt
		if run.clearT > 1.5 then
			waveCleared(run)
		end
	end
	return events
end

function Run.step(run: Run, dt: number): { Foes.Event }
	run.time += dt
	if run.mode == "play" then
		return play(run, dt)
	elseif run.mode == "pick" then
		for _, f in run.farmers do
			local offer = run.offers[f.id]
			if offer then
				offer.left -= dt
				if offer.left <= 0 then
					Run.choose(run, f.id, 1)
				end
			end
		end
		if run.mode == "pick" then
			settle(run)
		end
	elseif run.timer > 0 then
		run.timer -= dt
		if run.timer <= 0 then
			startRun(run)
		end
	end
	return {}
end

return Run
