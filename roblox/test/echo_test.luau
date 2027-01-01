local Echo = require("../src/shared/Echo")
local N = require("../src/shared/Numbers")
local Place = require("../src/shared/Place")

local DT = 1 / 60

return function(check, rand)
	local function view(id, more)
		local v = { id = id, x = 0, y = 0, aim = 0, hp = 100, hpMax = 100, water = 100, waterMax = 100, sel = "pea", state = "up", fire = false, roll = false, left = 0, helped = 0 }
		for key, value in more or {} do
			v[key] = value
		end
		return v
	end
	local function mine(more)
		local m = { id = 1, x = 0, y = 0, aim = 0, fire = true, sel = "pea" }
		for key, value in more or {} do
			m[key] = value
		end
		return m
	end
	local function count(e, seconds, views, me, foes)
		local ids, n = {}, 0
		for _ = 1, math.floor(seconds / DT + 0.5) do
			Echo.step(e, views, me, foes or {}, DT)
			for _, s in e.shots do
				if not ids[s.id] then
					ids[s.id] = true
					n += 1
				end
			end
		end
		return n
	end

	-- your own shot is there in the same frame, before the farm has heard of it
	local e = Echo.new(rand(1))
	Echo.step(e, { view(1) }, mine(), {}, DT)
	check("your own shot shows at once", #e.shots == 1, #e.shots)
	local s = e.shots[1]
	check("it starts in front of you, in studs", s and s.x > 2 and s.x < 4.5 and math.abs(s.y) < 0.5, s and s.x)
	check("and flies where you aim", s and s.dir and math.cos(s.dir) > 0.99)

	local peas = count(Echo.new(rand(1)), 2, { view(1) }, mine())
	check("as many as the rules allow", math.abs(peas - 2 / N.PLANTS.pea.cd) <= 1.5, peas)
	e = Echo.new(rand(1))
	Echo.picks(e, 1, { "corn", "sap", "sap" })
	local corn = count(e, 1, { view(1, { sel = "corn" }) }, mine({ sel = "corn" }))
	check("boosts count", math.abs(corn - 1.3 / N.PLANTS.corn.cd) <= 1.5, corn)
	check("knows what you own", Echo.owns(e, 1, "corn") and Echo.owns(e, 1, "pea") and not Echo.owns(Echo.new(rand(1)), 1, "corn"))
	check("no water, no corn", count(Echo.new(rand(1)), 0.2, { view(1, { sel = "corn", water = 0 }) }, mine({ sel = "corn" })) == 0)

	-- teammates
	e = Echo.new(rand(1))
	check("a teammate's shots come from what they do", count(e, 1, { view(1), view(2, { fire = true, x = 20 }) }, mine({ fire = false })) >= 4)
	check("a teammate who does nothing shoots nothing", count(Echo.new(rand(1)), 1, { view(1), view(2) }, mine({ fire = false })) == 0)
	for _, state in { "fallen", "out" } do
		check(`nobody shoots while {state}`, count(Echo.new(rand(1)), 1, { view(1, { state = state }) }, mine()) == 0)
	end

	-- shots end
	e = Echo.new(rand(1))
	local foes = { { id = 5, k = "puff", tier = 0, x = 12, y = 0, hp = 1, tell = false, born = false } }
	local far, hits = 0, 0
	for _ = 1, 60 do
		hits += #Echo.step(e, { view(1) }, mine(), foes, DT)
		for _, shot in e.shots do
			far = math.max(far, shot.x)
		end
	end
	check("they stop at an enemy", far < 12.5 and hits >= 3, `{far} {hits}`)
	foes[1].born = true
	far = 0
	for _ = 1, 60 do
		Echo.step(e, { view(1) }, mine(), foes, DT)
		for _, shot in e.shots do
			far = math.max(far, shot.x)
		end
	end
	check("but not at one that is still digging itself out", far > 20, far)
	for _ = 1, 90 do
		Echo.step(e, { view(1) }, mine({ fire = false }), {}, DT)
	end
	check("and none stays in the air", #e.shots == 0, #e.shots)
	Echo.step(e, { view(1) }, mine(), {}, DT)
	Echo.clear(e)
	check("the end of a wave takes them all", #e.shots == 0)

	-- dodging
	e = Echo.new(rand(1))
	Echo.step(e, { view(1) }, mine({ fire = false }), {}, DT)
	check("a dodge", Echo.dodge(e, 1) == true)
	check("not two at once", Echo.dodge(e, 1) == false)
	check("no shots while dodging", count(e, N.DODGE_TIME - 0.05, { view(1) }, mine()) == 0)
	for _ = 1, 60 do
		Echo.step(e, { view(1) }, mine({ fire = false }), {}, DT)
	end
	check("again after a second", Echo.dodge(e, 1) == true)
	check("nobody you do not know", Echo.dodge(e, 99) == false)

	-- leaving
	Echo.step(e, { view(1) }, mine(), {}, DT)
	Echo.step(e, { view(2, { fire = true }) }, nil, {}, DT)
	check("someone who left is forgotten", e.farmers[1] == nil and e.farmers[2] ~= nil)
	local x = Place.toStuds(0, 0)
	check("places are in studs", x == -100)
end
