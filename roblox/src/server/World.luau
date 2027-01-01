-- The farm itself: ground, fence, light. The top of the ground is at height 0.
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Numbers = require(ReplicatedStorage.Shared.Numbers)
local Place = require(ReplicatedStorage.Shared.Place)

local World = {}

local WIDE, LONG = Numbers.W / 10, Numbers.H / 10 -- studs
local MX, MZ = Place.toStuds(Numbers.W / 2, Numbers.H / 2)
local MIDDLE = Vector3.new(MX, 0, MZ) -- of the farm
-- a farmer's middle stops 1.8 studs inside the farm, and a body is about 1 stud deep
local WALL = 0.8
-- Roblox draws the ground half a cell higher than the block it was filled with (measured: 2 studs)
local SINK = 2

local function part(parent: Instance, name: string, size: Vector3, at: CFrame, color: string, material: Enum.Material): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.Size = size
	p.CFrame = at
	p.Color = Color3.fromHex(color)
	p.Material = material
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function ground()
	local terrain = workspace.Terrain
	terrain:Clear()
	terrain:SetMaterialColor(Enum.Material.Grass, Color3.fromHex("#93a255"))
	terrain:SetMaterialColor(Enum.Material.LeafyGrass, Color3.fromHex("#7f8b4c"))
	terrain:SetMaterialColor(Enum.Material.Mud, Color3.fromHex("#4a3a2c")) -- rot
	-- the land around the farm, then the farm: one cell of terrain is exactly one tile of the rules
	terrain:FillBlock(CFrame.new(MIDDLE + Vector3.new(0, -6 - SINK, 0)), Vector3.new(520, 12, 460), Enum.Material.LeafyGrass)
	terrain:FillBlock(CFrame.new(MIDDLE + Vector3.new(0, -6 - SINK, 0)), Vector3.new(WIDE, 12, LONG), Enum.Material.Grass)
	-- low hills all around, so the land does not end in a straight line
	for i = 1, 22 do
		local a = i / 22 * math.pi * 2
		local r = 46 + 16 * math.sin(i * 2.4)
		local at = MIDDLE + Vector3.new(math.cos(a) * 225, -r * 0.62 - SINK, math.sin(a) * 195)
		terrain:FillBall(at, r, Enum.Material.LeafyGrass)
		if i % 5 == 0 then
			task.wait()
		end
	end
end

local function walls(parent: Instance)
	local hx, hz = WIDE / 2 - WALL, LONG / 2 - WALL
	for _, side in { 1, -1 } do
		for name, box in
			{
				X = { Vector3.new(4, 60, LONG + 8), CFrame.new(MIDDLE + Vector3.new(side * (hx + 2), 28, 0)) },
				Z = { Vector3.new(WIDE + 8, 60, 4), CFrame.new(MIDDLE + Vector3.new(0, 28, side * (hz + 2))) },
			} :: { [string]: any }
		do
			local wall = part(parent, "Wall" .. name, box[1], box[2], "#ffffff", Enum.Material.SmoothPlastic)
			wall.Transparency = 1
			wall.CanQuery = false
			wall.CastShadow = false
		end
	end
end

local function fence(parent: Instance)
	local luck = Random.new(7)
	local function side(from: Vector3, to: Vector3)
		from += MIDDLE
		to += MIDDLE
		local way = to - from
		local n = math.round(way.Magnitude / 8)
		local turn = CFrame.lookAt(Vector3.zero, way)
		for i = 0, n - 1 do
			local at = from + way * (i / n)
			local lean = CFrame.Angles(luck:NextNumber(-0.06, 0.06), 0, luck:NextNumber(-0.06, 0.06))
			part(parent, "Post", Vector3.new(0.6, 4.4, 0.6), CFrame.new(at + Vector3.new(0, 1.6, 0)) * turn * lean, "#7d654b", Enum.Material.Wood)
			for _, h in { 1.3, 2.7 } do
				local tilt = CFrame.Angles(luck:NextNumber(-0.02, 0.02), 0, 0)
				local middle = at + way.Unit * 4 + Vector3.new(0, h, 0)
				part(parent, "Rail", Vector3.new(0.22, 0.5, 8.3), CFrame.new(middle) * turn * tilt, "#927858", Enum.Material.WoodPlanks)
			end
		end
	end
	local x, z = WIDE / 2 + 1.5, LONG / 2 + 1.5
	side(Vector3.new(-x, 0, -z), Vector3.new(x, 0, -z))
	side(Vector3.new(x, 0, -z), Vector3.new(x, 0, z))
	side(Vector3.new(x, 0, z), Vector3.new(-x, 0, z))
	side(Vector3.new(-x, 0, z), Vector3.new(-x, 0, -z))
end

-- an early morning with a low sun and some mist, like waves 1 and 2 of the web version
local function light()
	Lighting.ClockTime = 8.3
	Lighting.GeographicLatitude = 30
	Lighting.Brightness = 3.2
	Lighting.Ambient = Color3.fromHex("#70757c")
	Lighting.OutdoorAmbient = Color3.fromHex("#b3b9bd")
	Lighting.EnvironmentDiffuseScale = 0.6
	Lighting.EnvironmentSpecularScale = 0.6
	Lighting.GlobalShadows = true
	local air = Instance.new("Atmosphere")
	air.Density = 0.34
	air.Offset = 0.2
	air.Color = Color3.fromHex("#d8d2c4")
	air.Decay = Color3.fromHex("#8a7a66")
	air.Glare = 0.3
	air.Haze = 1.6
	air.Parent = Lighting
end

function World.build()
	local farm = Instance.new("Folder")
	farm.Name = "Farm"
	walls(farm)
	fence(farm)
	farm.Parent = workspace
	light()
	ground()
end

-- from the units of the rules to a place in the world, and back
function World.toWorld(x: number, y: number, height: number): Vector3
	local sx, sz = Place.toStuds(x, y)
	return Vector3.new(sx, height, sz)
end

function World.toRules(at: Vector3): (number, number)
	return Place.toRules(at.X, at.Z)
end

return World
