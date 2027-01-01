local Ground = require("../src/shared/Ground")
local N = require("../src/shared/Numbers")

return function(check, rand)
	local function count(g, kind)
		local n = 0
		for _, v in g.tile do
			if v == kind then
				n += 1
			end
		end
		return n
	end

	local g = Ground.new(rand(1))
	check("the farm starts as grass", count(g, Ground.GRASS) == N.CX * N.CY, count(g, Ground.GRASS))
	Ground.setLimit(g, 1, 1)
	check("mold limit alone", g.limit == 25, g.limit)
	Ground.setLimit(g, 1, 4)
	check("mold limit with four", g.limit == 40, g.limit)
	Ground.setLimit(g, 3, 2)
	check("mold limit in wave 3 with two", g.limit == 47, g.limit)

	check("first tile", Ground.at(0, 0) == 1, Ground.at(0, 0))
	check("last tile", Ground.at(N.W - 1, N.H - 1) == N.CX * N.CY)
	check("off the farm has no tile", Ground.at(-1, 5) == nil and Ground.at(5, -1) == nil and Ground.at(N.W, 5) == nil and Ground.at(5, N.H) == nil)

	-- the limit holds
	local r = rand(2)
	Ground.setLimit(g, 1, 1)
	local most = 0
	for _ = 1, 900 do
		Ground.infect(g, r() * N.W, r() * N.H)
		most = math.max(most, g.molds)
	end
	check("mold reaches the limit and stops there", most == 25, most)
	check("the count matches the ground", count(g, Ground.MOLD) == g.molds)

	check("no mold off the farm", Ground.infect(Ground.new(rand(3)), -50, 20) == false)
	local rotten = Ground.new(rand(3))
	Ground.setLimit(rotten, 1, 1)
	rotten.tile[1] = Ground.ROT
	check("no mold on rot", Ground.infect(rotten, 5, 5) == false)
	check("mold does not start twice on a tile", Ground.infect(rotten, 100, 5) == true and Ground.infect(rotten, 100, 5) == false)

	-- what changed is listed, so only that has to be sent
	local c = Ground.new(rand(4))
	Ground.setLimit(c, 1, 1)
	Ground.infect(c, 100, 100)
	local at = Ground.at(100, 100)
	check("changed lists the new mold", c.changed[at] == Ground.MOLD)
	c.changed = {}
	for _ = 1, 30 * 5 do
		Ground.step(c, 1 / 30)
	end
	check("changed lists the rot", c.changed[at] == Ground.ROT, c.changed[at])
	local right = true
	for i, v in c.changed do
		right = right and c.tile[i] == v
	end
	check("changed has the newest state", right)

	-- a patch turns to rot and dies out, whatever the luck
	for seed = 1, 20 do
		local p = Ground.new(rand(100 + seed))
		Ground.setLimit(p, 1, 1)
		Ground.spores(p, 1000, 700, 60, 6)
		check(`spores start mold, seed {seed}`, p.molds > 0)
		local t = 0
		while t < 90 do
			Ground.step(p, 1 / 30)
			t += 1 / 30
		end
		check(`rot after 90 seconds, seed {seed}`, count(p, Ground.ROT) > 0)
		while t < 210 and p.molds > 0 do
			Ground.step(p, 1 / 30)
			t += 1 / 30
		end
		check(`mold dies out, seed {seed}`, p.molds == 0, p.molds)
	end
end
