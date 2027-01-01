-- Automatic players play whole runs: luau -O2 --codegen roblox/test/bot.luau -a <players> <runs> <number of the first run>
-- node roblox/test/balance.js does that for all team sizes at once and compares them.
-- They aim at the nearest enemy, back away from it, help each other up and pick cards at random.
local Guard = require("../src/shared/Guard")
local N = require("../src/shared/Numbers")
local Run = require("../src/shared/Run")
local Wire = require("../src/shared/Wire")

local players, runs, first = ...
players, runs, first = tonumber(players) or 1, tonumber(runs) or 20, tonumber(first) or 1
local DT = 1 / 30

local function rand(seed: number): () -> number
	local s = seed * 7919 % 2147483647 + 1
	return function()
		s = s * 16807 % 2147483647
		return (s - 1) / 2147483646
	end
end

local wins, falls, helped, health, seconds, biggest, held, longest = 0, 0, 0, 0, 0, 0, 0, 0
local lostIn = { 0, 0, 0 }
for game = first, first + runs - 1 do
	local rng = rand(game * 31 + players)
	local run, gd, now = Run.new(rng), Guard.new(), 0
	for id = 1, players do
		Run.join(run, id)
		run.farmers[id].x += id * 60 - 150
	end
	for id = 1, players do
		Guard.wish(gd, run, id, "ready", nil, now)
	end
	local was: { [number]: string } = {}
	while run.mode ~= "over" and now < 1200 do
		now += DT
		for _, f in run.farmers do
			if was[f.id] ~= f.state then
				falls += if f.state == "fallen" then 1 else 0
				helped += if f.state == "up" and was[f.id] == "fallen" and run.mode == "play" then 1 else 0
				was[f.id] = f.state
			end
			if run.mode == "pick" and run.offers[f.id] then
				Guard.wish(gd, run, f.id, "card", math.floor(rng() * #run.offers[f.id].cards) + 1, now)
				continue
			end
			if f.state ~= "up" or run.mode ~= "play" then
				continue
			end
			local foe, d = nil, math.huge
			for _, o in run.foes.list do
				local q = math.sqrt((o.x - f.x) ^ 2 + (o.y - f.y) ^ 2)
				if q < d then
					foe, d = o, q
				end
			end
			local mx, my = N.W / 2 - f.x, N.H / 2 - f.y
			if math.abs(mx) + math.abs(my) < 300 then
				mx, my = 0, 0
			end
			if foe then
				-- people do not aim perfectly
				Guard.wish(gd, run, f.id, "aim", math.atan2(foe.y - f.y, foe.x - f.x) + (rng() - 0.5) * 0.2, now)
				if d < 170 then
					mx, my = mx * 0.3 + (f.x - foe.x) * 3, my * 0.3 + (f.y - foe.y) * 3
				end
				if d < 45 then
					Guard.wish(gd, run, f.id, "dodge", nil, now)
				end
			end
			for _, o in run.farmers do
				if o.state == "fallen" then
					mx, my = o.x - f.x, o.y - f.y
				end
			end
			-- shots start in front of a farmer, so an enemy right on top of them cannot be hit. People step aside
			if d < 8 then
				local a = now * 2 + f.id * 1.6
				mx, my = math.cos(a) * 50, math.sin(a) * 50
			end
			Guard.wish(gd, run, f.id, "fire", foe ~= nil and d < 520, now)
			Guard.wish(gd, run, f.id, "plant", if f.own.corn and f.water > 10 then "corn" else "pea", now)
			local l = math.sqrt(mx * mx + my * my)
			if l > 1 then
				local v = (if f.roll > 0 then N.DODGE_SPEED else N.WALK * f.s.speed) * DT
				local x = math.clamp(f.x + mx / l * v, 18, N.W - 18)
				local y = math.clamp(f.y + my / l * v, 18, N.H - 18)
				f.x, f.y = Guard.move(gd, f, x, y, now)
				held += if f.x ~= x or f.y ~= y then 1 else 0
			end
		end
		local t = os.clock()
		Run.step(run, DT)
		local message = Wire.pack(run)
		longest = math.max(longest, os.clock() - t)
		biggest = math.max(biggest, buffer.len(message))
		local seen = Wire.unpack(message)
		assert(#seen.farmers == #run.farmers and #run.foes.list <= N.MAX_OUT and run.ground.molds <= 64, "something is out of bounds")
		for _, f in run.farmers do
			assert(f.hp == f.hp and f.hp >= 0 and f.hp <= f.s.hpMax and f.water >= 0 and f.water <= f.s.waterMax, "health or water is wrong")
		end
	end
	assert(run.mode == "over", "a run never ended")
	seconds += run.time
	if run.won then
		wins += 1
		for _, f in run.farmers do
			health += f.hp / f.s.hpMax / players
		end
	else
		lostIn[run.wave] += 1
	end
end
-- plain sums, so that several of these can be added up
print(
	string.format(
		"players=%d runs=%d wins=%d lost1=%d lost2=%d lost3=%d health=%.4f falls=%d helped=%d seconds=%.0f biggest=%d held=%d longest=%.1f",
		players, runs, wins, lostIn[1], lostIn[2], lostIn[3], health, falls, helped, seconds, biggest, held, longest * 1000
	)
)
