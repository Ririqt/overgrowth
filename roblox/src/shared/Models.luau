--!strict
-- The models from the web version: which meshes each one is made of, how big they are and where they go.
-- Sizes and places are in studs, measured by roblox/export.html. Models look along -Z.
-- The asset numbers are in Numbers.MESHES. Until a model is there, simple shapes take its place.

export type Piece = {
	mesh: string,
	size: { number },
	at: { number }, -- the middle of the mesh, seen from the middle of the model
	swing: number?, -- legs swing while walking: 1 and -1 go opposite ways
	shade: number?, -- below 1 is darker, because the farm's sun makes some colors pale
}

local Models = {}

Models.ALL = {
	aphid = {
		{ mesh = "AphidBody", size = { 2.4, 3.088, 4.12 }, at = { 0, 1.904, -0.1 }, shade = 0.84 },
		{ mesh = "AphidLegsA", size = { 4.133, 1.592, 1.789 }, at = { 0, 0.768, 0.015 }, swing = 1, shade = 0.84 },
		{ mesh = "AphidLegsB", size = { 4.133, 1.592, 1.789 }, at = { 0, 0.768, 0.015 }, swing = -1, shade = 0.84 },
	},
	puff = {
		{ mesh = "PuffBody", size = { 3.734, 3.55, 3.698 }, at = { 0.016, 2.255, 0.03 } },
		{ mesh = "PuffFoot", size = { 2.089, 0.96, 2.014 }, at = { 0, 0.4, -0.091 } },
	},
	hat = { { mesh = "StrawHat", size = { 2.903, 0.768, 3.046 }, at = { 0.014, 0.176, 0 }, shade = 0.84 } },
	-- plants: the middle is where the hand holds them
	pea = { { mesh = "PeaPopper", size = { 2.62, 2.279, 3.286 }, at = { 0, 0.69, 0.035 } } },
	corn = { { mesh = "CornGatling", size = { 1.794, 2.133, 3.356 }, at = { 0, 0.618, 0 } } },
} :: { [string]: { Piece } }

-- makes each mesh once, by its asset number. A model that is not imported or does not load completely is left out
function Models.load<T>(numbers: { [string]: number }, make: (id: number, piece: Piece) -> T): { [string]: { T } }
	local made: { [string]: { T } } = {}
	for name, pieces in Models.ALL do
		local all = true
		for _, p in pieces do
			if (numbers[p.mesh] or 0) == 0 then
				all = false
			end
		end
		local parts: { T } = {}
		for _, p in pieces do
			if all then
				local ok, part = pcall(make, numbers[p.mesh], p)
				if ok then
					table.insert(parts, part)
				else
					all = false
				end
			end
		end
		if all then
			made[name] = parts
		end
	end
	return made
end

return Models
