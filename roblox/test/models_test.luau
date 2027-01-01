local Models = require("../src/shared/Models")
local N = require("../src/shared/Numbers")

return function(check)
	-- every mesh is used once and has a number, and the other way round
	local used, total = {}, 0
	for name, pieces in Models.ALL do
		check(name .. " has pieces", #pieces > 0)
		for _, p in pieces do
			total += 1
			used[p.mesh] = (used[p.mesh] or 0) + 1
			check(p.mesh .. " has a number", type(N.MESHES[p.mesh]) == "number")
			check(p.mesh .. " has a size and a place", #p.size == 3 and #p.at == 3 and p.size[1] > 0 and p.size[2] > 0 and p.size[3] > 0)
		end
	end
	local numbers = 0
	for name in N.MESHES do
		numbers += 1
		check(name .. " is used once", used[name] == 1, used[name])
	end
	check("nothing is left over", numbers == total, `{numbers} numbers, {total} pieces`)
	local twice = {}
	for name, id in N.MESHES do
		check(name .. " is imported, and no other mesh has its number", id > 0 and twice[id] == nil, id)
		twice[id] = name
	end

	local ids = { AphidBody = 11, AphidLegsA = 12, AphidLegsB = 13, PuffBody = 21, PuffFoot = 22, StrawHat = 31, PeaPopper = 41, CornGatling = 51 }
	local asked, shades = {}, {}
	local got = Models.load(ids, function(id, piece)
		table.insert(asked, id)
		shades[id] = piece.shade or 1
		return "part " .. id
	end)
	check("whoever makes a mesh knows which piece it is", shades[11] == Models.ALL.aphid[1].shade and shades[21] == 1, shades[11])
	check("an aphid has one shade all over", shades[11] < 1 and shades[11] == shades[12] and shades[11] == shades[13])
	check("every mesh is asked for once", #asked == 8, #asked)
	check("the pieces come in order", got.aphid and got.aphid[1] == "part 11" and got.aphid[3] == "part 13")
	check("a plant is one piece", got.pea and #got.pea == 1 and got.pea[1] == "part 41")

	-- one broken piece: that model is left out, and the others are not
	got = Models.load(ids, function(id)
		if id == 13 then
			error("no such mesh")
		end
		return id
	end)
	check("half a model is no model", got.aphid == nil)
	check("the others still load", got.puff ~= nil and got.hat ~= nil and got.corn ~= nil)

	-- not imported yet
	asked = {}
	got = Models.load({ PuffBody = 21, PuffFoot = 0 }, function(id)
		table.insert(asked, id)
		return id
	end)
	check("0 means not imported, and nobody asks for it", next(got) == nil and #asked == 0, #asked)
end
