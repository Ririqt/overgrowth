-- Runs the game: steps the rules 30 times a second, tells every device what happens,
-- and keeps the characters where the rules allow them to be.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage.Shared
local Guard = require(Shared.Guard)
local Numbers = require(Shared.Numbers)
local Run = require(Shared.Run)
local Wire = require(Shared.Wire)

local Avatars = require(script.Parent.Avatars)
local World = require(script.Parent.World)

local STEP, SEND = 1 / 30, 1 / 20
local LOST = -20 -- a character below this height has fallen out of the world
local LYING = 1.1 -- the height of the middle of someone who has fallen over

Players.CharacterAutoLoads = false

local net = Instance.new("Folder")
net.Name = "Net"
local function remote(class: string, name: string): any
	local r = Instance.new(class)
	r.Name = name
	r.Parent = net
	return r
end
local Snap = remote("UnreliableRemoteEvent", "Snap") -- everything that moves, 20 times a second
local Wish = remote("RemoteEvent", "Wish") -- what a player wants: kind, value
local News = remote("RemoteEvent", "News") -- "state" with the run and your cards, or "events"
local Tiles = remote("RemoteEvent", "Tiles") -- "all" or "some" of the ground

World.build()

local luck = Random.new()
local run = Run.new(function()
	return luck:NextNumber() * 0.9999999 -- never exactly 1
end)
local guard = Guard.new()

type Seat = {
	player: Player,
	farmer: any,
	character: Model?,
	root: BasePart?,
	humanoid: Humanoid?,
	loading: boolean,
	wait: number, -- no second correction before this time
	sel: string,
	state: string,
}
local seats: { [Player]: Seat } = {}

-- where the four farmers begin
local START = { { -60, -40 }, { 60, -40 }, { -60, 40 }, { 60, 40 } }

local function put(seat: Seat)
	local character, f = seat.character, seat.farmer
	if not character then
		return
	end
	local at = World.toWorld(f.x, f.y, 4)
	character:PivotTo(CFrame.new(at) * character:GetPivot().Rotation)
	local root = seat.root
	if root then
		root.AssemblyLinearVelocity = Vector3.zero
	end
end

-- gives a player a new body where their farmer stands. Their health is in the rules, so it stays as it was
local function embody(seat: Seat)
	if seat.loading then
		return
	end
	seat.loading = true
	seat.character, seat.root, seat.humanoid = nil, nil, nil
	task.spawn(function()
		local player = seat.player
		local ok, why = pcall(function()
			player:LoadCharacterAsync()
			local character = player.Character :: Model
			local humanoid = character:WaitForChild("Humanoid", 10) :: Humanoid
			local root = character:WaitForChild("HumanoidRootPart", 10) :: BasePart
			-- Roblox's own health plays no part in this game
			local regrow = character:FindFirstChild("Health")
			if regrow then
				regrow:Destroy()
			end
			humanoid.BreakJointsOnDeath = false
			humanoid:SetStateEnabled(Enum.HumanoidStateType.Dead, false)
			humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
			humanoid.UseJumpPower = false
			humanoid.JumpHeight = 0 -- Space is for dodging
			seat.character, seat.root, seat.humanoid = character, root, humanoid
			put(seat)
			guard.places[player.UserId] = nil
			Avatars.dress(character)
			seat.sel, seat.state = "", ""
		end)
		if not ok and seats[player] then
			warn("no character for a player: " .. tostring(why))
			task.wait(2)
		end
		seat.loading = false
	end)
end

-- the models take a moment to load. Whoever is here by then puts on the real hat, and takes up their plant again
task.spawn(function()
	Avatars.load()
	for _, seat in seats do
		if seat.character then
			Avatars.dress(seat.character)
			seat.sel = ""
		end
	end
end)

-- the characters follow the rules, and the rules follow the characters
local function follow(seat: Seat, now: number)
	local f, character, root, humanoid = seat.farmer, seat.character, seat.root, seat.humanoid
	if seat.loading then
		return
	end
	if not character or not root or not humanoid or not character.Parent or not root:IsDescendantOf(workspace) or humanoid.Health <= 0 or root.Position.Y < LOST then
		embody(seat)
		return
	end
	local x, y = World.toRules(root.Position)
	f.x, f.y = Guard.move(guard, f, x, y, now)
	if math.abs(f.x - x) + math.abs(f.y - y) > 10 and now > seat.wait then
		seat.wait = now + 0.3 -- their device needs a moment to hear about it
		put(seat)
	end
	humanoid.WalkSpeed = if f.state == "fallen" then 0 else Numbers.WALK / 10 * f.s.speed
	if seat.state ~= f.state then
		local before = seat.state
		seat.state = f.state
		character:SetAttribute("State", f.state)
		if f.state == "fallen" then
			-- lying on their side until someone helps. Held in place, so it looks the same for everyone
			root.Anchored = true
			character:PivotTo(CFrame.new(World.toWorld(f.x, f.y, LYING)) * root.CFrame.Rotation * CFrame.Angles(0, 0, math.pi / 2))
		elseif before == "fallen" then
			root.Anchored = false
			character:PivotTo(CFrame.lookAlong(root.Position, Vector3.new(math.cos(f.aim), 0, math.sin(f.aim))))
			put(seat)
			root:SetNetworkOwner(seat.player)
		end
	end
	if seat.sel ~= f.sel then
		seat.sel = f.sel
		Avatars.hold(character, f.sel)
	end
end

-- what one player has to know about the run
local function state(id: number): any
	local team = {}
	for _, f in run.farmers do
		table.insert(team, {
			id = f.id,
			picks = f.picks,
			yes = run.yes[f.id] == true,
			picking = run.offers[f.id] ~= nil,
		})
	end
	local offer = run.offers[id]
	return {
		mode = run.mode,
		wave = run.wave,
		last = Numbers.LAST,
		won = run.won,
		timer = if offer then offer.left else run.timer,
		left = Run.left(run),
		kills = run.foes.kills,
		offer = if offer then { stage = offer.stage, cards = offer.cards } else nil,
		team = team,
	}
end

-- changes when there is something new to tell right away
local function headline(): string
	local parts: { any } = { run.mode, run.wave, tostring(run.won) }
	for _, f in run.farmers do
		local offer = run.offers[f.id]
		table.insert(parts, `{f.id}:{#f.picks}:{tostring(run.yes[f.id])}:{if offer then table.concat(offer.cards, ",") else ""}`)
	end
	return table.concat(parts, "|")
end

local function enter(player: Player)
	if seats[player] or not player.Parent then
		return
	end
	local id = player.UserId
	Run.join(run, id)
	local f: any = nil
	for _, o in run.farmers do
		if o.id == id then
			f = o
		end
	end
	local taken = 0
	for _ in seats do
		taken += 1
	end
	local at = START[taken % #START + 1]
	f.x += at[1]
	f.y += at[2]
	local seat: Seat = {
		player = player,
		farmer = f,
		loading = false,
		wait = 0,
		sel = "",
		state = "",
	}
	seats[player] = seat
	Tiles:FireClient(player, "all", Wire.packGround(run.ground))
	embody(seat)
end

-- someone who is still loading, or watching an ad before the game, is not on the farm yet
local function welcome(player: Player)
	if player.Presence == Enum.PlayerPresence.Connected then
		enter(player)
		return
	end
	local heard: RBXScriptConnection
	heard = player:GetPropertyChangedSignal("Presence"):Connect(function()
		if player.Presence == Enum.PlayerPresence.Connected then
			heard:Disconnect()
			enter(player)
		end
	end)
end

Players.PlayerAdded:Connect(welcome)
for _, player in Players:GetPlayers() do
	task.spawn(welcome, player)
end
Players.PlayerRemoving:Connect(function(player)
	seats[player] = nil
	Run.leave(run, player.UserId)
	Guard.forget(guard, player.UserId)
end)

Wish.OnServerEvent:Connect(function(player: Player, kind: any, value: any)
	if seats[player] then
		Guard.wish(guard, run, player.UserId, kind, value, os.clock())
	end
end)

net.Parent = ReplicatedStorage

local behind, unsent, sinceState = 0, 0, 0
local told = ""
local events: { any } = {}
RunService.Heartbeat:Connect(function(dt)
	local now = os.clock()
	for _, seat in seats do
		follow(seat, now)
	end
	behind = math.min(behind + dt, STEP * 4) -- after a long pause, do not try to catch up on everything
	while behind >= STEP do
		behind -= STEP
		for _, e in Run.step(run, STEP) do
			table.insert(events, e)
		end
	end

	unsent += dt
	sinceState += dt
	if unsent < SEND or next(seats) == nil then
		return
	end
	unsent %= SEND
	Snap:FireAllClients(Wire.pack(run))
	if next(run.ground.changed) then
		Tiles:FireAllClients("some", Wire.packTiles(run.ground.changed))
		run.ground.changed = {}
	end
	if #events > 0 then
		News:FireAllClients("events", events)
		events = {}
	end
	local line = headline()
	if line ~= told or sinceState >= 1 then
		told, sinceState = line, 0
		for player in seats do
			News:FireClient(player, "state", state(player.UserId))
		end
	end
end)
