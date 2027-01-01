local Glide = require("../src/shared/Glide")

return function(check, rand)
	local function foe(id, x, y, hp)
		return { id = id, k = "aphid", tier = 0, x = x, y = y, hp = hp or 1, tell = false, born = false }
	end
	local function farmer(id, x, aim)
		return { id = id, x = x, y = 0, aim = aim, hp = 100, hpMax = 100, water = 50, waterMax = 100, sel = "pea", state = "up", fire = false, roll = false, left = 0, helped = 0 }
	end
	local function snap(time, foes, farmers, balls)
		return { time = time, foes = foes or {}, farmers = farmers or {}, balls = balls or {} }
	end
	local function near(a, b, by)
		return math.abs(a - b) <= (by or 1e-6)
	end

	local g = Glide.new()
	check("nothing before the first message", Glide.at(g, 5) == nil)

	-- the farm's clock starts at 100, this device's at 7
	for i = 0, 10 do
		Glide.push(g, snap(100 + i * 0.05, { foe(1, i, 0) }), 7 + i * 0.05)
	end
	local now = 7 + 10 * 0.05
	check("shown a tenth of a second late", near(Glide.at(g, now).foes[1].x, 8), Glide.at(g, now).foes[1].x)
	check("in between two messages", near(Glide.at(g, now + 0.025).foes[1].x, 8.5), Glide.at(g, now + 0.025).foes[1].x)
	check("it waits at the newest place when nothing comes", near(Glide.at(g, now + 3).foes[1].x, 10))

	-- a lost message and one that comes too late
	g = Glide.new()
	Glide.push(g, snap(1, { foe(1, 0, 0) }), 1)
	Glide.push(g, snap(1.1, { foe(1, 2, 0) }), 1.1)
	Glide.push(g, snap(1.05, { foe(1, 90, 0) }), 1.11)
	check("a lost message does not show", near(Glide.at(g, 1.15).foes[1].x, 1), Glide.at(g, 1.15).foes[1].x)
	check("an old message is ignored", near(Glide.at(g, 1.2).foes[1].x, 2))

	-- coming and going
	g = Glide.new()
	Glide.push(g, snap(1, { foe(1, 0, 0), foe(2, 5, 0) }), 1)
	Glide.push(g, snap(1.05, { foe(2, 6, 0), foe(3, 7, 0) }), 1.05)
	local seen = Glide.at(g, 1.13)
	check("one that is gone stays until its time", #seen.foes == 2 and seen.foes[1].id == 1)
	seen = Glide.at(g, 1.16)
	check("then it is gone and the new one is there", #seen.foes == 2 and seen.foes[1].id == 2 and seen.foes[2].id == 3)

	-- numbers are used again: a jump is a different enemy, not a very fast one
	g = Glide.new()
	Glide.push(g, snap(1, { foe(1, 0, 0) }), 1)
	Glide.push(g, snap(1.05, { foe(1, 80, 0) }), 1.05)
	check("no sliding across the farm", near(Glide.at(g, 1.13).foes[1].x, 0))

	-- turning the short way round
	g = Glide.new()
	Glide.push(g, snap(1, {}, { farmer(9, 0, 6.2) }), 1)
	Glide.push(g, snap(1.1, {}, { farmer(9, 1, 0.1) }), 1.1)
	local aim = Glide.at(g, 1.15).farmers[1].aim
	check("the short way round", math.cos(aim) > 0.99, aim)
	check("farmers move too", near(Glide.at(g, 1.15).farmers[1].x, 0.5))

	-- uneven arrival: never backward, never more than a little jump
	g = Glide.new()
	local r, last, worst = rand(3), -1, 0
	local queue = {}
	for i = 0, 100 do
		if r() > 0.1 then
			table.insert(queue, { at = i * 0.05 + r() * 0.06, s = snap(i * 0.05, { foe(1, i * 0.05 * 14, 0) }) })
		end
	end
	local back = false
	for frame = 0, 290 do
		local t = frame / 60
		for _, m in queue do
			if m.at <= t and not m.done then
				m.done = true
				Glide.push(g, m.s, t)
			end
		end
		local v = Glide.at(g, t)
		if v and v.foes[1] and frame > 30 then
			if last >= 0 then
				back = back or v.foes[1].x < last - 0.02
				worst = math.max(worst, v.foes[1].x - last)
			end
			last = v.foes[1].x
		end
	end
	check("never backward over a bad line", not back)
	check("never a big jump over a bad line", worst < 1, worst)
end
