-- Draws what is not an avatar: enemies, spores, shots, mold and little bursts.
-- Parts are made once and used again. Whatever is not needed waits under the ground.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage.Shared
local Meshes = require(Shared.Meshes)
local Models = require(Shared.Models)
local Numbers = require(Shared.Numbers)
local Place = require(Shared.Place)

local AWAY = CFrame.new(0, -200, 0)
local BORN = 0.7 -- seconds an enemy needs to dig itself out
local BALL, BLOCK, CYLINDER = Enum.PartType.Ball, Enum.PartType.Block, Enum.PartType.Cylinder
local UP = CFrame.Angles(0, 0, math.pi / 2)
local SMOOTH, NEON = Enum.Material.SmoothPlastic, Enum.Material.Neon
local WHITE = Color3.new(1, 1, 1)

local View = {}

local folder = Instance.new("Folder")
folder.Name = "View"

local moving: { BasePart }, where: { CFrame } = {}, {}
local function move(p: BasePart, at: CFrame)
	table.insert(moving, p)
	table.insert(where, at)
end

local function part(shape: Enum.PartType, size: Vector3, color: string, material: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Shape = shape
	p.Size = size
	p.Color = Color3.fromHex(color)
	p.Material = material or SMOOTH
	p.Anchored = true
	p.CanCollide, p.CanTouch, p.CanQuery = false, false, false
	p.CFrame = AWAY
	p.Parent = folder
	return p
end

-- ---- enemies, looking along -Z. These simple shapes are only seen until the models have loaded, or when they cannot

type Piece = { any } -- shape, size, place, color, material, and for models how the piece swings while walking
local function eyes(y: number, z: number, gap: number, size: number): { Piece }
	local list: { Piece } = {}
	for _, s in { -1, 1 } do
		table.insert(list, { BALL, Vector3.one * size, CFrame.new(s * gap, y, z), "#fcfaf5" })
		table.insert(list, { BALL, Vector3.one * size * 0.62, CFrame.new(s * gap * 0.92, y, z - size * 0.28), "#2a1024" })
	end
	return list
end
local function join(a: { Piece }, b: { Piece }): { Piece }
	return table.move(b, 1, #b, #a + 1, a)
end

local FOES: { [string]: { Piece } } = {
	aphid = join({
		{ BALL, Vector3.one * 2.3, CFrame.new(0, 1.35, 0.75), "#f2708f" },
		{ BALL, Vector3.one * 1.9, CFrame.new(0, 1.25, -0.2), "#f88aa4" },
		{ BALL, Vector3.one * 1.5, CFrame.new(0, 1.35, -1.15), "#ff9db4" },
		{ BLOCK, Vector3.new(2.9, 0.16, 0.16), CFrame.new(0, 0.45, -0.55), "#5a2338" },
		{ BLOCK, Vector3.new(3.1, 0.16, 0.16), CFrame.new(0, 0.45, 0.3), "#5a2338" },
		{ BLOCK, Vector3.new(2.9, 0.16, 0.16), CFrame.new(0, 0.45, 1.1), "#5a2338" },
		{ CYLINDER, Vector3.new(1, 0.13, 0.13), CFrame.new(-0.4, 2.3, -1.4) * CFrame.Angles(0.5, 0, 0.3) * UP, "#5a2338" },
		{ CYLINDER, Vector3.new(1, 0.13, 0.13), CFrame.new(0.4, 2.3, -1.4) * CFrame.Angles(0.5, 0, -0.3) * UP, "#5a2338" },
	}, eyes(1.6, -1.65, 0.38, 0.6)),
	puff = join({
		{ BALL, Vector3.one * 3.7, CFrame.new(0, 2.3, 0), "#f4e7d4" },
		{ BALL, Vector3.one * 1.1, CFrame.new(1.15, 3.35, 0.2), "#a66ad6" },
		{ BALL, Vector3.one * 0.9, CFrame.new(-1.05, 3.55, 0.3), "#a66ad6" },
		{ BALL, Vector3.one * 1.2, CFrame.new(-1.5, 2.1, 0.55), "#a66ad6" },
		{ BALL, Vector3.one * 0.95, CFrame.new(1.45, 1.5, 0.75), "#a66ad6" },
		{ BALL, Vector3.one * 1, CFrame.new(0.2, 2.9, 1.45), "#a66ad6" },
		{ BALL, Vector3.one * 0.9, CFrame.new(0, 1.65, -1.6), "#6d3aa0" },
		{ CYLINDER, Vector3.new(0.9, 1.5, 1.5), CFrame.new(0, 0.4, 0) * UP, "#e0c9a6" },
	}, eyes(2.75, -1.5, 0.62, 0.9)),
}

-- the models that have loaded, and their pieces
local loaded: { [string]: { MeshPart } } = {}
local shapes: { [string]: { Piece } } = {}

type Foe = {
	k: string,
	model: boolean,
	parts: { BasePart },
	pieces: { Piece },
	colors: { Color3 },
	size: number,
	bar: BillboardGui,
	fill: Frame,
	since: number,
	flash: number, -- until this time it is white
	lit: boolean,
	turn: number,
	seen: number,
	x: number,
	y: number,
}
local foes: { [number]: Foe } = {}
local spare: { [string]: { Foe } } = { aphid = {}, puff = {} }

local function newFoe(k: string): Foe
	local model = loaded[k]
	local pieces, parts, colors = if model then shapes[k] else FOES[k], {}, {}
	for i, piece in pieces do
		if model then
			parts[i] = model[i]:Clone()
			parts[i].Parent = folder
		else
			parts[i] = part(piece[1], piece[2], piece[4], piece[5])
		end
		colors[i] = parts[i].Color
	end
	local bar = Instance.new("BillboardGui")
	bar.Size = UDim2.fromScale(3.2, 0.42)
	bar.StudsOffsetWorldSpace = Vector3.new(0, if k == "puff" then 2.7 else 2.2, 0)
	bar.MaxDistance = 140
	bar.Adornee = parts[1]
	bar.Enabled = false
	local back = Instance.new("Frame")
	back.Size = UDim2.fromScale(1, 1)
	back.BackgroundColor3 = Color3.fromHex("#163620")
	back.BorderSizePixel = 0
	back.Parent = bar
	local fill = Instance.new("Frame")
	fill.Position = UDim2.fromScale(0.03, 0.2)
	fill.BorderSizePixel = 0
	fill.Parent = back
	bar.Parent = folder
	return {
		k = k, model = model ~= nil, parts = parts, pieces = pieces, colors = colors, size = 1, bar = bar, fill = fill,
		since = 0, flash = 0, lit = false, turn = 0, seen = 0, x = 0, y = 0,
	}
end

local function park(f: Foe)
	for _, p in f.parts do
		move(p, AWAY)
	end
	f.bar.Enabled = false
	table.insert(spare[f.k], f)
end

local frame = 0
local function drawFoes(views: { any }, farmers: { any }, now: number, dt: number)
	for _, v in views do
		local f = foes[v.id]
		if f and f.k ~= v.k then -- the number belongs to someone else now
			park(f)
			f = nil :: any
		end
		if not f then
			f = table.remove(spare[v.k]) or newFoe(v.k)
			f.since, f.flash, f.size = now, 0, 0
			foes[v.id] = f
		end
		f.seen, f.x, f.y = frame, v.x, v.y

		-- they look at the farmer they are after
		local best = math.huge
		local toward = f.turn
		for _, o in farmers do
			local d = (o.x - v.x) ^ 2 + (o.y - v.y) ^ 2
			if o.state == "up" and d < best then
				best, toward = d, math.atan2(-(o.x - v.x), -(o.y - v.y))
			end
		end
		f.turn += ((toward - f.turn + math.pi) % (math.pi * 2) - math.pi) * (1 - math.exp(-dt * 10))

		local size = Numbers.TIERS[v.tier + 1].size
		if v.tell then
			size *= 1.16 + 0.07 * math.sin(now * 30)
		end
		if math.abs(size - f.size) > 0.02 then
			f.size = size
			for i, piece in f.pieces do
				f.parts[i].Size = piece[2] * size
			end
		end
		local lit = now < f.flash
		if lit ~= f.lit then
			f.lit = lit
			for i, p in f.parts do
				if f.model then -- its colors are in the mesh, so it lights up instead
					p.Material = if lit then NEON else SMOOTH
				else
					p.Color = if lit then WHITE else f.colors[i]
				end
			end
		end
		local hop = if v.born then -3.4 * (1 - math.min(1, (now - f.since) / BORN)) elseif v.k == "aphid" then math.abs(math.sin(now * 13 + v.id)) * 0.35 else 0.15 + math.sin(now * 3 + v.id) * 0.15
		local base = CFrame.new(v.x, hop, v.y) * CFrame.Angles(0, f.turn, 0)
		for i, piece in f.pieces do
			local at: CFrame = piece[3]
			local stand = if piece[6] then base * CFrame.Angles(0, math.sin(now * 13 + v.id) * 0.3 * piece[6], 0) else base
			move(f.parts[i], stand * CFrame.new(at.Position * size) * at.Rotation)
		end
		f.bar.Enabled = v.hp < 0.995 and not v.born
		if f.bar.Enabled then
			f.fill.Size = UDim2.fromScale(0.94 * v.hp, 0.6)
			f.fill.BackgroundColor3 = Color3.fromHex(if v.hp > 0.5 then "#7ed957" elseif v.hp > 0.25 then "#ffb02e" else "#ff5468")
		end
	end
	for id, f in foes do
		if f.seen ~= frame then
			park(f)
			foes[id] = nil
		end
	end
end

-- ---- things there are many of, all alike

type Pool = { parts: { Part }, used: number, make: () -> Part }
local function pool(make: () -> Part): Pool
	return { parts = {}, used = 0, make = make }
end
local function place(p: Pool, at: CFrame): Part
	p.used += 1
	local it = p.parts[p.used]
	if not it then
		it = p.make()
		p.parts[p.used] = it
	end
	move(it, at)
	return it
end
-- puts away what was used in the last frame and not in this one
local last: { [Pool]: number } = {}
local function finish(p: Pool)
	for i = p.used + 1, last[p] or 0 do
		move(p.parts[i], AWAY)
	end
	last[p] = p.used
	p.used = 0
end

local peas = pool(function()
	return part(BALL, Vector3.one * 1.05, "#8fe04b")
end)
local kernels = pool(function()
	return part(BLOCK, Vector3.new(0.4, 0.4, 0.95), "#ffcf3f")
end)
local spores = pool(function()
	return part(BALL, Vector3.one * 1.7, "#b46ce6", NEON)
end)
local bits = pool(function()
	return part(BALL, Vector3.one * 0.5, "#ffffff")
end)
local rings = pool(function()
	local p = part(BALL, Vector3.one, "#c98af4", NEON)
	p.Transparency = 0.6
	return p
end)

local function drawShots(shots: { any })
	for _, s in shots do
		-- out of the plant in the right hand, then over to the line the shot really takes, and down to the enemies
		local near = 1 - math.min(1, s.way / 14)
		local dx, dz = math.cos(s.dir), math.sin(s.dir)
		local at = CFrame.lookAlong(Vector3.new(s.x - dz * 1.4 * near, 1.4 + 2.5 * near, s.y + dx * 1.4 * near), Vector3.new(dx, 0, dz))
		place(if s.k == "corn" then kernels else peas, at)
	end
	finish(peas)
	finish(kernels)
end

type Bit = { at: Vector3, v: Vector3, left: number, size: number, color: Color3 }
local flying: { Bit } = {}
local waves: { { at: Vector3, age: number, size: number } } = {}
local luck = Random.new()

local function burst(x: number, y: number, z: number, color: string, n: number, speed: number, size: number)
	for _ = 1, n do
		if #flying < 90 then
			local a = luck:NextNumber(0, math.pi * 2)
			table.insert(flying, {
				at = Vector3.new(x, y, z),
				v = Vector3.new(math.cos(a) * speed, luck:NextNumber(0.5, 1.4) * speed, math.sin(a) * speed) * luck:NextNumber(0.5, 1),
				left = luck:NextNumber(0.3, 0.55),
				size = size * luck:NextNumber(0.6, 1.1),
				color = Color3.fromHex(color),
			})
		end
	end
end

local function drawBits(dt: number)
	for i = #flying, 1, -1 do
		local b = flying[i]
		b.left -= dt
		if b.left <= 0 then
			flying[i] = flying[#flying]
			flying[#flying] = nil
		else
			b.v -= Vector3.new(0, 42 * dt, 0)
			b.at += b.v * dt
			local p = place(bits, CFrame.new(b.at))
			p.Color = b.color
			p.Size = Vector3.one * b.size * math.min(1, b.left * 5)
		end
	end
	finish(bits)
	for i = #waves, 1, -1 do
		local w = waves[i]
		w.age += dt * 3.2
		if w.age >= 1 then
			table.remove(waves, i)
		else
			local p = place(rings, CFrame.new(w.at))
			p.Size = Vector3.one * math.max(0.1, w.size * (1 - (1 - w.age) ^ 2))
			p.Transparency = 0.45 + 0.55 * w.age
		end
	end
	finish(rings)
end

-- something the server told about. Places are in the units of the rules
local KILL = { aphid = "#f2708f", puff = "#f4e7d4" }
function View.event(e: any, me: number)
	local x, z = Place.toStuds(e.x, e.y)
	if e.k == "kill" then
		local f = foes[e.id]
		burst(x, 1.6, z, if f then KILL[f.k] else "#f2708f", 9, 11, 0.75)
	elseif e.k == "pop" then
		table.insert(waves, { at = Vector3.new(x, 1.5, z), age = 0, size = 23.6 })
		burst(x, 1.8, z, "#a66ad6", 14, 17, 0.8)
	elseif e.k == "spores" then
		burst(x, 0.8, z, "#b46ce6", 7, 8, 0.6)
	elseif e.k == "hurt" and e.id ~= me then
		burst(x, 3, z, "#ff5468", 5, 8, 0.5)
	end
end

-- where your and your friends' shots met an enemy
function View.impacts(list: { any }, now: number)
	for _, m in list do
		local f = foes[m.foe]
		if f then
			f.flash = now + 0.06
		end
		burst(m.x, 1.5, m.y, if m.k == "corn" then "#ffe27a" else "#b8f07c", 2, 7, 0.4)
	end
end

-- ---- the ground

-- Rot is painted on the ground. One painted tile of mold would hardly show, and mold hurts,
-- so it gets a purple patch with mushrooms on top instead
local PAINT = { [0] = Enum.Material.Grass, [1] = Enum.Material.Grass, [2] = Enum.Material.Mud }
local PER_FRAME = 40
local shown: { [number]: number } = {} -- what each tile looks like now; grass if it is not here
local todo: { [number]: number } = {}
local clumps: { [number]: { Part } } = {}
local spareClumps: { { Part } } = {}

local function clump(i: number, x: number, z: number)
	local c = table.remove(spareClumps)
	if not c then
		c = {}
		for _ = 1, 2 do
			table.insert(c, part(CYLINDER, Vector3.new(1, 0.3, 0.3), "#ead9f5"))
			table.insert(c, part(CYLINDER, Vector3.new(0.34, 1, 1), "#b46ce6"))
		end
		table.insert(c, part(CYLINDER, Vector3.new(0.1, 1, 1), "#75489c"))
	end
	local r = Random.new(i)
	local wide = r:NextNumber(4.7, 5.8)
	c[5].Size = Vector3.new(0.1, wide, wide)
	move(c[5], CFrame.new(x, r:NextNumber(0, 0.04), z) * UP)
	for n = 1, 2 do
		local size, tall = r:NextNumber(0.8, 1.5), r:NextNumber(0.6, 1.4)
		local at = CFrame.new(x + r:NextNumber(-1.5, 1.5), 0, z + r:NextNumber(-1.5, 1.5)) * CFrame.Angles(r:NextNumber(-0.2, 0.2), 0, r:NextNumber(-0.2, 0.2))
		c[n * 2 - 1].Size = Vector3.new(tall, 0.3, 0.3)
		c[n * 2].Size = Vector3.new(0.34, size, size)
		move(c[n * 2 - 1], at * CFrame.new(0, tall / 2 - 0.1, 0) * UP)
		move(c[n * 2], at * CFrame.new(0, tall, 0) * UP)
	end
	clumps[i] = c
end

local function paint()
	local n = 0
	for i, v in todo do
		todo[i] = nil
		local was = shown[i] or 0
		if was ~= v then
			local x, z = Place.tile(i)
			if PAINT[was] ~= PAINT[v] then
				local cell = Region3.new(Vector3.new(x - 2, -4, z - 2), Vector3.new(x + 2, 0, z + 2))
				workspace.Terrain:ReplaceMaterial(cell, 4, PAINT[was], PAINT[v])
			end
			shown[i] = if v == 0 then nil else v
			if v == 1 then
				clump(i, x, z)
			elseif clumps[i] then
				for _, p in clumps[i] do
					move(p, AWAY)
				end
				table.insert(spareClumps, clumps[i])
				clumps[i] = nil
			end
			n += 1
			if n >= PER_FRAME then
				return
			end
		end
	end
end

function View.ground(changed: { [number]: number })
	for i, v in changed do
		todo[i] = v
	end
end

-- ---- avatars: the plant points where its farmer looks, and whoever is out is a ghost

local ghosts: { [Model]: boolean } = {}
local function drawAvatars()
	for _, player in Players:GetPlayers() do
		local character = player.Character
		if character then
			local out = character:GetAttribute("State") == "out"
			if out or ghosts[character] then
				ghosts[character] = if out then true else nil
				for _, p in character:GetDescendants() do
					if p:IsA("BasePart") then
						p.LocalTransparencyModifier = if out then 0.7 else 0
					end
				end
			end
		end
	end
	for character in ghosts do
		if not character.Parent then
			ghosts[character] = nil
		end
	end
end

-- after Roblox's animations and before the picture: the right arm holds the plant up
function View.arms()
	for _, player in Players:GetPlayers() do
		local character = player.Character
		if character and character:GetAttribute("State") == "up" then
			local upper, lower = character:FindFirstChild("RightUpperArm"), character:FindFirstChild("RightLowerArm")
			local shoulder: any = upper and upper:FindFirstChild("RightShoulder")
			local elbow: any = lower and lower:FindFirstChild("RightElbow")
			if shoulder and elbow then
				shoulder.Transform = CFrame.Angles(math.pi * 0.42, 0, 0)
				elbow.Transform = CFrame.Angles(math.pi * 0.08, 0, 0)
			end
		end
	end
end

-- ---- one frame

function View.draw(seen: any, shots: { any }, now: number, dt: number)
	frame += 1
	if seen then
		drawFoes(seen.foes, seen.farmers, now, dt)
		for _, b in seen.balls do
			place(spores, CFrame.new(b.x, 1.9 + 0.2 * math.sin(now * 9 + b.id), b.y))
		end
	end
	finish(spores)
	drawShots(shots)
	drawBits(dt)
	paint()
	drawAvatars()
	if #moving > 0 then
		workspace:BulkMoveTo(moving, where, Enum.BulkMoveMode.FireCFrameChanged)
		table.clear(moving)
		table.clear(where)
	end
end

-- from now on enemies are models. The simple ones are taken apart, and the next frame makes them anew
local function dress(all: { [string]: { MeshPart } })
	for k in FOES do
		if all[k] then
			loaded[k], shapes[k] = all[k], {}
			for i, piece in Models.ALL[k] do
				shapes[k][i] = { nil, Meshes.size(piece), Meshes.at(piece), nil, nil, piece.swing }
				loaded[k][i].Anchored = true
				loaded[k][i].CFrame = AWAY
			end
			local old = spare[k]
			spare[k] = {}
			for id, f in foes do
				if f.k == k then
					table.insert(old, f)
					foes[id] = nil
				end
			end
			for _, f in old do
				for _, p in f.parts do
					p:Destroy()
				end
				f.bar:Destroy()
			end
		end
	end
end

function View.start()
	folder.Parent = workspace
	task.spawn(function()
		dress(Meshes.load())
	end)
end

return View
