-- The screen: health, water, plants, wave, teammates, cards and messages.
-- What it says is worked out in Words; this only draws it.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterGui = game:GetService("StarterGui")

local Shared = ReplicatedStorage.Shared
local Numbers = require(Shared.Numbers)
local Words = require(Shared.Words)

local function hex(c: string): Color3
	return Color3.fromHex(c)
end
local INK, CREAM, SUN, LEAF = hex("#163620"), hex("#fffdf0"), hex("#ffd23f"), hex("#7ed957")
local HEALTH, WATER, EARTH, CORAL = hex("#ff5468"), hex("#37a9ff"), hex("#5b3a22"), hex("#ff5b4a")
local TITLE = Font.fromEnum(Enum.Font.FredokaOne)
local TEXT = Font.new("rbxasset://fonts/families/Nunito.json", Enum.FontWeight.ExtraBold)
local DOTS = 20 -- in the ring over a fallen teammate
local COLORS = { pea = "#8fe04b", corn = "#ffcf3f", thorns = "#ff8a5b", sap = "#b8f07c", bark = "#c08a55", roots = "#5cc3ff", boots = "#c9a0ff" }

local Hud = {}
Hud.card = function(_n: number) end
Hud.button = function() end

local me = Players.LocalPlayer

local function make(class: string, props: { [string]: any }, children: { Instance }?): any
	local it: any = Instance.new(class)
	local parent = props.Parent
	for key, value in props do
		if key ~= "Parent" then
			it[key] = value
		end
	end
	if it:IsA("GuiObject") then
		it.BorderSizePixel = 0
	end
	for _, child in children or {} do
		child.Parent = it
	end
	it.Parent = parent
	return it
end
local function corner(r: number): Instance
	return make("UICorner", { CornerRadius = UDim.new(0, r) })
end
local function line(thick: number, color: Color3?): Instance
	return make("UIStroke", { Thickness = thick, Color = color or INK, ApplyStrokeMode = Enum.ApplyStrokeMode.Border })
end
local function label(props: { [string]: any }, outline: number?): TextLabel
	local all: { [string]: any } = { BackgroundTransparency = 1, FontFace = TEXT, TextSize = 18, TextColor3 = INK, TextWrapped = true, Text = "" }
	for key, value in props do
		all[key] = value
	end
	return make("TextLabel", all, if outline then { make("UIStroke", { Thickness = outline, Color = INK }) } else {})
end

local gui: ScreenGui = make("ScreenGui", {
	Name = "Hud",
	ResetOnSpawn = false,
	IgnoreGuiInset = true,
	ScreenInsets = Enum.ScreenInsets.DeviceSafeInsets,
	ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
})

-- everything is laid out for a window 1280 wide and 720 high, and grows and shrinks with the real one
local scales: { UIScale } = {}
local function group(name: string, anchor: Vector2, at: UDim2, size: Vector2): Frame
	local scale = make("UIScale", {})
	table.insert(scales, scale)
	return make("Frame", {
		Name = name,
		AnchorPoint = anchor,
		Position = at,
		Size = UDim2.fromOffset(size.X, size.Y),
		BackgroundTransparency = 1,
		Parent = gui,
	}, { scale })
end
local function fit()
	local size = gui.AbsoluteSize
	-- not quite as fast as the window itself, so the words stay readable in a small one
	local by = math.clamp(math.min(size.X / 1280, size.Y / 720) ^ 0.6, 0.6, 2)
	for _, scale in scales do
		scale.Scale = by
	end
end

-- ---- the wave

local top = group("Top", Vector2.new(0.5, 0), UDim2.new(0.5, 0, 0, 12), Vector2.new(320, 66))
local wave = label({ Name = "Wave", Size = UDim2.fromOffset(320, 38), FontFace = TITLE, TextSize = 32, TextColor3 = CREAM, Parent = top }, 3)
local left = label({ Name = "Left", Position = UDim2.fromOffset(0, 38), Size = UDim2.fromOffset(320, 24), TextSize = 19, TextColor3 = CREAM, Parent = top }, 2.5)

-- ---- health and water

local bars = group("Bars", Vector2.new(0, 1), UDim2.new(0, 18, 1, -18), Vector2.new(290, 78))
local function bar(name: string, y: number, color: Color3): (Frame, TextLabel)
	local back = make("Frame", { Name = name, Position = UDim2.fromOffset(0, y), Size = UDim2.fromOffset(290, 34), BackgroundColor3 = INK, Parent = bars }, { corner(12), line(3) })
	local fill = make("Frame", { Name = "Fill", Size = UDim2.fromScale(1, 1), BackgroundColor3 = color, Parent = back }, { corner(12) })
	make("Frame", { Name = "Shine", Position = UDim2.new(0, 8, 0, 5), Size = UDim2.new(1, -16, 0, 6), BackgroundColor3 = CREAM, BackgroundTransparency = 0.65, Parent = fill }, { corner(3) })
	return fill, label({ Name = "Text", Size = UDim2.fromScale(1, 1), TextColor3 = CREAM, TextSize = 19, ZIndex = 3, Parent = back }, 2)
end
local healthFill, healthText = bar("Health", 0, HEALTH)
local waterFill, waterText = bar("Water", 42, WATER)

-- ---- plants

local belt = group("Plants", Vector2.new(0.5, 1), UDim2.new(0.5, 0, 1, -16), Vector2.new(220, 96))
type Slot = { frame: Frame, edge: UIStroke, cost: TextLabel }
local slots: { [string]: Slot } = {}
make("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, FillDirection = Enum.FillDirection.Horizontal, HorizontalAlignment = Enum.HorizontalAlignment.Center, Padding = UDim.new(0, 10), Parent = belt })
for i, plant in Numbers.PLANT_ORDER do
	local edge = line(4)
	local frame = make("Frame", { Name = plant, LayoutOrder = i, Size = UDim2.fromOffset(100, 92), BackgroundColor3 = EARTH, Visible = false, Parent = belt }, { corner(14), edge })
	make("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 12), Size = UDim2.fromOffset(36, 36), BackgroundColor3 = hex(COLORS[plant]), Parent = frame }, { corner(18), line(3) })
	label({ Position = UDim2.fromOffset(8, 4), Size = UDim2.fromOffset(20, 22), Text = tostring(i), TextColor3 = CREAM, TextXAlignment = Enum.TextXAlignment.Left, Parent = frame })
	label({ Position = UDim2.fromOffset(2, 52), Size = UDim2.fromOffset(96, 18), Text = Numbers.PLANTS[plant].name, TextSize = 14, TextColor3 = CREAM, Parent = frame })
	slots[plant] = {
		frame = frame,
		edge = edge :: any,
		cost = label({ Position = UDim2.fromOffset(2, 69), Size = UDim2.fromOffset(96, 18), TextSize = 14, TextColor3 = hex("#d8c8a8"), Parent = frame }),
	}
end

-- ---- teammates

local team = group("Team", Vector2.new(1, 0), UDim2.new(1, -18, 0, 16), Vector2.new(230, 200))
make("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 8), HorizontalAlignment = Enum.HorizontalAlignment.Right, Parent = team })
type Mate = { frame: Frame, name: TextLabel, fill: Frame, note: TextLabel }
local mates: { Mate } = {}
for i = 1, 3 do
	local frame = make("Frame", { Name = "Mate" .. i, LayoutOrder = i, Size = UDim2.fromOffset(230, 50), BackgroundColor3 = INK, BackgroundTransparency = 0.25, Visible = false, Parent = team }, { corner(12) })
	local back = make("Frame", { Position = UDim2.fromOffset(12, 29), Size = UDim2.fromOffset(206, 12), BackgroundColor3 = hex("#0c2012"), Parent = frame }, { corner(6) })
	mates[i] = {
		frame = frame,
		name = label({ Name = "Name", Position = UDim2.fromOffset(12, 5), Size = UDim2.fromOffset(130, 20), TextSize = 16, TextColor3 = CREAM, TextWrapped = false, TextTruncate = Enum.TextTruncate.AtEnd, TextXAlignment = Enum.TextXAlignment.Left, Parent = frame }),
		note = label({ Name = "Note", Position = UDim2.fromOffset(142, 5), Size = UDim2.fromOffset(76, 20), TextSize = 15, TextColor3 = SUN, TextXAlignment = Enum.TextXAlignment.Right, Parent = frame }),
		fill = make("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = LEAF, Parent = back }, { corner(6) }),
	}
end

-- ---- crosshair, messages and the red flash

local cross = group("Crosshair", Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.5), Vector2.new(40, 40))
local marks: { Frame } = {}
for _, m in { { 18, 4, 4, 9 }, { 18, 27, 4, 9 }, { 4, 18, 9, 4 }, { 27, 18, 9, 4 }, { 18, 18, 4, 4 } } do
	table.insert(marks, make("Frame", { Position = UDim2.fromOffset(m[1], m[2]), Size = UDim2.fromOffset(m[3], m[4]), BackgroundColor3 = CREAM, Parent = cross }, { corner(2), line(1.5) }))
end
local banner = group("Banner", Vector2.new(0.5, 0), UDim2.fromScale(0.5, 0.17), Vector2.new(700, 90))
local bannerTitle = label({ Size = UDim2.fromOffset(700, 52), FontFace = TITLE, TextSize = 46, TextColor3 = SUN, Parent = banner }, 4)
local bannerNote = label({ Position = UDim2.fromOffset(0, 54), Size = UDim2.fromOffset(700, 28), TextSize = 22, TextColor3 = CREAM, Parent = banner }, 2.5)
banner.Visible = false
local hurt = make("Frame", { Name = "Hurt", Size = UDim2.fromScale(1, 1), BackgroundColor3 = hex("#ff2f45"), BackgroundTransparency = 1, ZIndex = 0, Parent = gui })

-- ---- the panel in the middle

local panel = group("Panel", Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.47), Vector2.new(760, 430))
local sheet = make("Frame", { Name = "Sheet", AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(1, 1), BackgroundColor3 = CREAM, Parent = panel }, { corner(22), line(5) })
local title = label({ Name = "Title", Position = UDim2.fromOffset(20, 18), Size = UDim2.new(1, -40, 0, 46), FontFace = TITLE, TextSize = 40, Parent = sheet })
local note = label({ Name = "Note", Position = UDim2.fromOffset(20, 66), Size = UDim2.new(1, -40, 0, 26), TextSize = 20, Parent = sheet })
local middle = make("Frame", { Name = "Middle", Position = UDim2.fromOffset(20, 104), Size = UDim2.new(1, -40, 0, 234), BackgroundTransparency = 1, Parent = sheet })
local people = make("Frame", { Name = "People", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -14), Size = UDim2.new(1, -40, 0, 30), BackgroundTransparency = 1, Parent = sheet })
local button = make("TextButton", { Name = "Button", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -54), Size = UDim2.fromOffset(220, 54), BackgroundColor3 = SUN, FontFace = TITLE, TextSize = 28, TextColor3 = INK, AutoButtonColor = true, Visible = false, Parent = sheet }, { corner(16), line(4) })
button.Activated:Connect(function()
	Hud.button()
end)
local wait = label({ Name = "Wait", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -112), Size = UDim2.new(1, -40, 0, 24), TextSize = 18, Parent = sheet })

local HELP = {
	{ "W A S D", "Walk" },
	{ "Mouse", "Aim" },
	{ "Left click", "Shoot" },
	{ "1, 2 or wheel", "Switch plant" },
	{ "Space", "Dodge" },
}
local function helpRows()
	label({ Size = UDim2.new(1, 0, 0, 28), Text = "Pests are after your farm. Beat them, and help up friends who fall.", TextSize = 19, Parent = middle })
	for i, row in HELP do
		local y = 34 + (i - 1) * 31
		label({ Position = UDim2.new(0.5, -210, 0, y), Size = UDim2.fromOffset(190, 27), BackgroundTransparency = 0, BackgroundColor3 = hex("#dff3c8"), Text = row[1], TextSize = 17, Parent = middle }, nil)
		label({ Position = UDim2.new(0.5, 0, 0, y), Size = UDim2.fromOffset(210, 27), Text = row[2], TextSize = 18, TextXAlignment = Enum.TextXAlignment.Left, Parent = middle })
	end
end
local function cardButtons(cards: { any })
	local wide, gap = 224, 18
	local x = (720 - #cards * wide - (#cards - 1) * gap) / 2
	for i, card in cards do
		local it = make("TextButton", { Name = "Card" .. i, Position = UDim2.fromOffset(x + (i - 1) * (wide + gap), 0), Size = UDim2.fromOffset(wide, 232), BackgroundColor3 = hex("#fff3c9"), Text = "", AutoButtonColor = true, Parent = middle }, { corner(16), line(4) })
		label({ Position = UDim2.fromOffset(10, 8), Size = UDim2.fromOffset(30, 28), FontFace = TITLE, TextSize = 24, Text = tostring(i), Parent = it })
		label({ Position = UDim2.fromOffset(46, 10), Size = UDim2.fromOffset(wide - 56, 22), Text = card.tag, TextSize = 15, TextColor3 = hex("#6a7f4a"), TextXAlignment = Enum.TextXAlignment.Right, Parent = it })
		make("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 42), Size = UDim2.fromOffset(54, 54), BackgroundColor3 = hex(COLORS[card.id] or "#8fe04b"), Parent = it }, { corner(27), line(4) })
		label({ Position = UDim2.fromOffset(8, 104), Size = UDim2.fromOffset(wide - 16, 30), FontFace = TITLE, TextSize = 23, Text = card.name, Parent = it })
		label({ Position = UDim2.fromOffset(14, 136), Size = UDim2.fromOffset(wide - 28, 88), TextSize = 17, Text = card.desc, TextYAlignment = Enum.TextYAlignment.Top, Parent = it })
		it.Activated:Connect(function()
			Hud.card(i)
		end)
	end
end

local function nameOf(id: number): string
	local player = Players:GetPlayerByUserId(id)
	return if player then player.DisplayName else "Farmer"
end
local function peopleRow(state: any)
	for _, old in people:GetChildren() do
		old:Destroy()
	end
	if #state.team < 2 then
		return
	end
	make("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, FillDirection = Enum.FillDirection.Horizontal, HorizontalAlignment = Enum.HorizontalAlignment.Center, Padding = UDim.new(0, 8), Parent = people })
	for i, m in state.team do
		local busy = if state.mode == "pick" then m.picking else not m.yes
		local last = m.picks[#m.picks]
		local done = if state.mode == "pick" then (if last then Words.card(last).name else "Done") else "Ready"
		label({
			LayoutOrder = i,
			Size = UDim2.fromOffset(172, 30),
			BackgroundTransparency = 0,
			BackgroundColor3 = if busy then hex("#e6e2d2") else hex("#c5eca0"),
			Text = `{string.sub(nameOf(m.id), 1, 12)}: {if busy then "..." else done}`,
			TextSize = 14,
			TextWrapped = false,
			TextTruncate = Enum.TextTruncate.AtEnd,
			Parent = people,
		})
	end
end

-- how big the panel is and where, by what it shows
local SIZES: { [string]: { any } } = {
	loading = { 420, 110, 0.47 },
	ready = { 760, 430, 0.47 },
	cards = { 760, 400, 0.47 },
	waiting = { 560, 160, 0.3 },
	over = { 620, 300, 0.45 },
	fallen = { 480, 106, 0.3 },
	out = { 480, 106, 0.3 },
}
local drawn = ""
local function drawPanel(w: any, state: any)
	panel.Visible = w.panel ~= nil
	if not w.panel then
		drawn = ""
		return
	end
	title.Text, note.Text, wait.Text = w.title, w.note, w.wait
	button.Visible = w.button ~= nil
	button.Text = w.button or ""
	-- the rest is only made again when it changes
	local parts = { w.panel }
	for _, card in w.cards do
		table.insert(parts, card.id)
	end
	for _, m in if state then state.team else {} do
		table.insert(parts, `{m.id} {m.yes} {m.picking} {#m.picks}`)
	end
	local now = table.concat(parts, "|")
	if now == drawn then
		return
	end
	drawn = now
	local size = SIZES[w.panel]
	panel.Size = UDim2.fromOffset(size[1], size[2])
	panel.Position = UDim2.fromScale(0.5, size[3])
	for _, old in middle:GetChildren() do
		old:Destroy()
	end
	if w.panel == "ready" then
		helpRows()
	elseif w.panel == "cards" then
		cardButtons(w.cards)
	end
	for _, old in people:GetChildren() do
		old:Destroy()
	end
	if state and w.panel ~= "fallen" and w.panel ~= "out" then
		peopleRow(state)
	end
end

-- ---- the ring over a fallen teammate

type Ring = { gui: BillboardGui, dots: { Frame }, text: TextLabel }
local rings: { [number]: Ring } = {}
local function ring(id: number): Ring
	-- next to the Hud and not in it: inside a ScreenGui, a sign in the world is not drawn.
	-- StudsOffset is up on the screen; the other offsets would turn with the farmer, who lies on their side
	local board = make("BillboardGui", { Name = "Help", ResetOnSpawn = false, Size = UDim2.fromOffset(120, 120), StudsOffset = Vector3.new(0, 3.6, 0), AlwaysOnTop = true, Parent = gui.Parent })
	local dots = {}
	for i = 1, DOTS do
		local a = (i - 1) / DOTS * math.pi * 2 - math.pi / 2
		dots[i] = make("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5 + math.cos(a) * 0.42, 0.5 + math.sin(a) * 0.42), Size = UDim2.fromOffset(11, 11), Parent = board }, { corner(6), line(2) })
	end
	local r = { gui = board, dots = dots, text = label({ AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(0.72, 0.5), FontFace = TITLE, TextSize = 20, TextColor3 = CREAM, Parent = board }, 2.5) }
	rings[id] = r
	return r
end
local function drawRings(farmers: { any })
	local seen: { [number]: boolean } = {}
	for _, f in farmers do
		local player = Players:GetPlayerByUserId(f.id)
		local root = player and player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if f.id ~= me.UserId and f.state == "fallen" and root then
			seen[f.id] = true
			local r = rings[f.id] or ring(f.id)
			r.gui.Adornee = root :: any
			r.text.Text = if f.helped > 0 then "Helping" else `Help up {math.ceil(f.left)}`
			for i, dot in r.dots do
				dot.BackgroundColor3 = if i <= f.helped / Numbers.HELP_TIME * DOTS + 0.5 then LEAF else CREAM
			end
		end
	end
	for id, r in rings do
		if not seen[id] then
			r.gui:Destroy()
			rings[id] = nil
		end
	end
end

-- ---- one frame

local flashTill, bannerTill, told = 0, 0, ""
function Hud.hurt(now: number)
	flashTill = now + 0.35
end

-- state is what the server said last, w its words, farmers everyone as of now
function Hud.draw(w: any, state: any, farmers: { any }, owns: (string) -> boolean, sel: string, onFoe: boolean, now: number)
	local mine: any = nil
	local n = 0
	for _, f in farmers do
		if f.id == me.UserId then
			mine = f
		elseif n < #mates then
			n += 1
			local m = mates[n]
			m.name.Text = nameOf(f.id)
			m.fill.Size = UDim2.fromScale(math.clamp(f.hp / f.hpMax, 0, 1), 1)
			m.note.Text = if f.state == "fallen" then `Down {math.ceil(f.left)}` elseif f.state == "out" then "Out" else ""
			m.frame.Visible = true
		end
	end
	for i = n + 1, #mates do
		mates[i].frame.Visible = false
	end

	local playing = state ~= nil and state.mode == "play"
	wave.Text, left.Text = w.top, w.sub
	bars.Visible = mine ~= nil and (playing or w.panel == "cards")
	belt.Visible = mine ~= nil and playing
	cross.Visible = playing and w.panel == nil
	if mine then
		healthFill.Size = UDim2.fromScale(math.clamp(mine.hp / mine.hpMax, 0, 1), 1)
		healthText.Text = `Health {mine.hp}/{mine.hpMax}`
		waterFill.Size = UDim2.fromScale(math.clamp(mine.water / mine.waterMax, 0, 1), 1)
		waterText.Text = `Water {mine.water}/{mine.waterMax}`
		for plant, slot in slots do
			local cost = Numbers.PLANTS[plant].cost
			slot.frame.Visible = owns(plant)
			slot.frame.BackgroundColor3 = if plant == sel then hex("#6a9a3a") else EARTH
			slot.edge.Color = if plant == sel then SUN else INK
			slot.cost.Text = if cost == 0 then "Free" elseif mine.water < cost then "Thirsty" else `{cost} water`
		end
	end
	for _, mark in marks do
		mark.BackgroundColor3 = if onFoe then CORAL else CREAM
	end
	hurt.BackgroundTransparency = 1 - 0.2 * math.clamp((flashTill - now) / 0.35, 0, 1)

	-- a new wave says what is coming
	local key = if playing then `{state.wave}` else ""
	if key ~= told then
		told = key
		if key ~= "" then
			bannerTitle.Text = `Wave {state.wave}`
			bannerNote.Text = Numbers.WAVES[math.min(state.wave, #Numbers.WAVES)].intro
			bannerTill = now + 3.5
		end
	end
	banner.Visible = playing and w.panel == nil and now < bannerTill
	drawPanel(w, state)
	drawRings(if playing then farmers else {})
end

function Hud.start()
	gui.Parent = me:WaitForChild("PlayerGui")
	gui:GetPropertyChangedSignal("AbsoluteSize"):Connect(fit)
	fit()
	-- Roblox's own bars and lists would sit on top of ours. Chat and the menu stay
	for _, what in { Enum.CoreGuiType.Backpack, Enum.CoreGuiType.Health, Enum.CoreGuiType.PlayerList } do
		StarterGui:SetCoreGuiEnabled(what, false)
	end
	-- Roblox may need a moment before it accepts this
	task.spawn(function()
		for _ = 1, 20 do
			if pcall(StarterGui.SetCore, StarterGui, "ResetButtonCallback", false) then
				return
			end
			task.wait(0.5)
		end
	end)
end

return Hud
