--!nocheck
-- Gets the imported models from Roblox, for the server and for each player's device.
local AssetService = game:GetService("AssetService")

local Models = require("./Models")
local Numbers = require("./Numbers")

local Meshes = {}

local function make(id: number, piece: Models.Piece): MeshPart
	local part = AssetService:CreateMeshPartAsync(Content.fromAssetId(id), { CollisionFidelity = Enum.CollisionFidelity.Box })
	part.Material = Enum.Material.SmoothPlastic
	local shade = piece.shade or 1
	part.Color = Color3.new(shade, shade, shade) -- the colors are in the mesh
	part.Massless = true
	part.CanCollide, part.CanTouch, part.CanQuery = false, false, false
	return part
end

-- the pieces of every model that could be loaded, in the order of Models.ALL. Takes a moment
function Meshes.load(): { [string]: { MeshPart } }
	return Models.load(Numbers.MESHES, function(id, piece)
		local ok, part = pcall(make, id, piece)
		if not ok then -- once more, in case the connection was busy
			task.wait(2)
			part = make(id, piece)
		end
		return part
	end)
end

function Meshes.size(piece: Models.Piece): Vector3
	return Vector3.new(piece.size[1], piece.size[2], piece.size[3])
end

-- Studio's import turns every model halfway round, so this turns it back
local TURN = CFrame.Angles(0, math.pi, 0)

function Meshes.at(piece: Models.Piece): CFrame
	return CFrame.new(piece.at[1], piece.at[2], piece.at[3]) * TURN
end

return Meshes
