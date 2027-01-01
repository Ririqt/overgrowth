-- What a farmer wears over their own avatar: a straw hat, a pack of plants, and the plant in their hand.
-- The hat and the plants are models from the web version. Until they have loaded, or when they cannot, they are simple parts.
local Shared = game:GetService("ReplicatedStorage").Shared
local Meshes = require(Shared.Meshes)
local Models = require(Shared.Models)

local Avatars = {}

local models: { [string]: { MeshPart } } = {}

type Piece = { shape: Enum.PartType, size: Vector3, at: CFrame, color: string, material: Enum.Material? }

local BALL, CYLINDER, BLOCK = Enum.PartType.Ball, Enum.PartType.Cylinder, Enum.PartType.Block
local UP = CFrame.Angles(0, 0, math.pi / 2) -- a cylinder lies along X; this stands it up
local AHEAD = CFrame.Angles(0, math.pi / 2, 0) -- and this points it forward

local STRAW, CANE, LEAF = Enum.Material.Sand, Enum.Material.Wood, Enum.Material.Grass

local HAT: { Piece } = {
	{ shape = CYLINDER, size = Vector3.new(0.12, 2.5, 2.5), at = UP, color = "#ecd08c", material = STRAW },
	{ shape = CYLINDER, size = Vector3.new(0.6, 1.3, 1.3), at = CFrame.new(0, 0.3, 0) * UP, color = "#f2da9a", material = STRAW },
	{ shape = CYLINDER, size = Vector3.new(0.18, 1.36, 1.36), at = CFrame.new(0, 0.14, 0) * UP, color = "#7a3b2a", material = STRAW },
}

local PACK: { Piece } = {
	{ shape = CYLINDER, size = Vector3.new(1.5, 1.2, 1.2), at = UP, color = "#8a6a42", material = CANE },
	{ shape = CYLINDER, size = Vector3.new(0.16, 1.34, 1.34), at = CFrame.new(0, 0.72, 0) * UP, color = "#a07d4f", material = CANE },
	{ shape = CYLINDER, size = Vector3.new(0.16, 1.28, 1.28), at = CFrame.new(0, -0.1, 0) * UP, color = "#a07d4f", material = CANE },
	{ shape = BALL, size = Vector3.one * 0.8, at = CFrame.new(0.1, 1, 0.08), color = "#5d8a35", material = LEAF },
	{ shape = BALL, size = Vector3.one * 0.6, at = CFrame.new(-0.3, 0.95, -0.12), color = "#739c3e", material = LEAF },
}

-- plants point along -Z
local PLANTS: { [string]: { Piece } } = {
	pea = {
		{ shape = BALL, size = Vector3.one * 1.1, at = CFrame.new(0, 0.1, -0.5), color = "#6fa23a" },
		{ shape = CYLINDER, size = Vector3.new(0.8, 0.5, 0.5), at = CFrame.new(0, 0.1, -1.2) * AHEAD, color = "#7fb545" },
		{ shape = CYLINDER, size = Vector3.new(0.16, 0.72, 0.72), at = CFrame.new(0, 0.1, -1.6) * AHEAD, color = "#5b8a2f" },
		{ shape = BLOCK, size = Vector3.new(0.5, 0.08, 0.9), at = CFrame.new(0, 0.6, 0.1) * CFrame.Angles(0.5, 0, 0), color = "#4c7a2b", material = LEAF },
		{ shape = CYLINDER, size = Vector3.new(0.9, 0.22, 0.22), at = CFrame.new(0, -0.3, 0) * UP, color = "#4c7a2b" },
	},
	corn = {
		{ shape = CYLINDER, size = Vector3.new(1.5, 0.34, 0.34), at = CFrame.new(0, 0.34, -1) * AHEAD, color = "#e0b53a" },
		{ shape = CYLINDER, size = Vector3.new(1.5, 0.34, 0.34), at = CFrame.new(0.18, 0.04, -1) * AHEAD, color = "#d6a62c" },
		{ shape = CYLINDER, size = Vector3.new(1.5, 0.34, 0.34), at = CFrame.new(-0.18, 0.04, -1) * AHEAD, color = "#ecc552" },
		{ shape = BALL, size = Vector3.one * 0.95, at = CFrame.new(0, 0.12, -0.2), color = "#7c9a3c", material = LEAF },
		{ shape = CYLINDER, size = Vector3.new(0.9, 0.22, 0.22), at = CFrame.new(0, -0.3, 0) * UP, color = "#5d7a2f" },
	},
}

-- puts pieces on a part of the body; they weigh nothing and nothing bumps into them
local function attach(model: Model, p: BasePart, body: BasePart, at: CFrame)
	p.CFrame = body.CFrame * at
	local weld = Instance.new("Weld")
	weld.Part0 = body
	weld.Part1 = p
	weld.C0 = at
	weld.Parent = p
	p.Parent = model
end
local function wear(character: Model, name: string, body: BasePart, at: CFrame, pieces: { Piece }, look: string?)
	local old = character:FindFirstChild(name)
	if old then
		old:Destroy()
	end
	local model = Instance.new("Model")
	model.Name = name
	local real = look and models[look]
	if look and real then
		for i, piece in Models.ALL[look] do
			local p = real[i]:Clone()
			p.Size = Meshes.size(piece)
			attach(model, p, body, at * Meshes.at(piece))
		end
		model.Parent = character
		return
	end
	for _, piece in pieces do
		local p = Instance.new("Part")
		p.Shape = piece.shape
		p.Size = piece.size
		p.Color = Color3.fromHex(piece.color)
		p.Material = piece.material or Enum.Material.SmoothPlastic
		p.Massless = true
		p.CanCollide = false
		p.CanTouch = false
		p.CanQuery = false
		attach(model, p, body, at * piece.at)
	end
	model.Parent = character
end

-- where on the body something goes: avatars have named points for this, and old ones only the part
local function spot(character: Model, point: string, parts: { string }, other: CFrame): (BasePart?, CFrame)
	for _, name in parts do
		local body = character:FindFirstChild(name)
		if body and body:IsA("BasePart") then
			local found = body:FindFirstChild(point)
			if found and found:IsA("Attachment") then
				return body, CFrame.new(found.Position)
			end
			return body, other
		end
	end
	return nil, other
end

-- gets the models. Whoever was dressed before this has to be dressed again
function Avatars.load()
	models = Meshes.load()
end

function Avatars.dress(character: Model)
	local head, top = spot(character, "HatAttachment", { "Head" }, CFrame.new(0, 0.6, 0))
	if head then
		wear(character, "StrawHat", head, top * CFrame.new(0, -0.05, 0), HAT, "hat")
	end
	local back, at = spot(character, "BodyBackAttachment", { "UpperTorso", "Torso" }, CFrame.new(0, 0, 0.5))
	if back then
		wear(character, "PlantPack", back, at * CFrame.new(0, 0, 0.62), PACK)
	end
end

function Avatars.hold(character: Model, plant: string)
	local hand, grip = spot(character, "RightGripAttachment", { "RightHand", "Right Arm" }, CFrame.new(0, -1, 0))
	if hand then
		-- the arm is held out in front, and then forward is where the fingers point
		wear(character, "HeldPlant", hand, grip * CFrame.Angles(-math.pi / 2, 0, 0), PLANTS[plant] or {}, plant)
	end
end

return Avatars
