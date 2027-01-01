-- The player's side: listens to the server, and draws one picture after the other.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Echo = require(Shared.Echo)
local Glide = require(Shared.Glide)
local Numbers = require(Shared.Numbers)
local Wire = require(Shared.Wire)
local Words = require(Shared.Words)

local Controls = require(script.Parent:WaitForChild("Controls"))
local Hud = require(script.Parent:WaitForChild("Hud"))
local View = require(script.Parent:WaitForChild("View"))

local ID = Players.LocalPlayer.UserId
local SEEN = 1.25 -- enemies are drawn a little bigger than they are, so the crosshair takes them a little bigger too

local Net = ReplicatedStorage:WaitForChild("Net")
local Wish = Net:WaitForChild("Wish")

local luck = Random.new()
local glide = Glide.new()
local echo = Echo.new(function()
	return luck:NextNumber() * 0.9999999
end)
local state: any = nil -- what the server said last about the run
local heard = 0 -- and when

local function wish(kind: string, value: any?)
	Wish:FireServer(kind, value)
end

Hud.start()
View.start()
Controls.start(wish, echo)

local function card(n: number)
	wish("card", n)
end
local function button()
	if state then
		wish(if state.mode == "over" then "again" else "ready")
	end
end
Hud.card, Controls.card = card, card
Hud.button, Controls.button = button, button

Net:WaitForChild("Snap").OnClientEvent:Connect(function(message: buffer)
	Glide.push(glide, Wire.unpack(message), os.clock())
end)
Net:WaitForChild("Tiles").OnClientEvent:Connect(function(kind: string, message: buffer)
	View.ground(if kind == "all" then Wire.unpackGround(message) :: any else Wire.unpackTiles(message))
end)
Net:WaitForChild("News").OnClientEvent:Connect(function(kind: string, value: any)
	if kind == "state" then
		state, heard = value, os.clock()
		for _, m in value.team do
			Echo.picks(echo, m.id, m.picks)
		end
		if value.mode ~= "play" then
			Echo.clear(echo)
		end
		return
	end
	for _, e in value do
		if e.k == "hurt" and e.id == ID then
			Hud.hurt(os.clock())
		end
	end
	-- the picture is a little late, so its bursts are too
	task.delay(Glide.LATE, function()
		for _, e in value do
			View.event(e, ID)
		end
	end)
end)

RunService.PreSimulation:Connect(View.arms)

RunService:BindToRenderStep("Farm", Enum.RenderPriority.Camera.Value + 1, function(dt: number)
	local now = os.clock()
	local seen = Glide.at(glide, now)
	local newest = glide.list[#glide.list]
	local farmers = if newest then newest.farmers else {}
	local me: any = nil
	for _, f in farmers do
		if f.id == ID then
			me = f
		end
	end

	-- between two messages the clock on the screen goes on by itself
	local said = state
	if state and state.timer > 0 then
		said = table.clone(state)
		said.timer = math.max(0.01, state.timer - (now - heard))
	end
	local words = Words.screen(said, ID, me)

	local targets = {}
	if seen then
		for _, f in seen.foes do
			if not f.born then
				table.insert(targets, { id = f.id, x = f.x, z = f.y, r = Numbers.FOES[f.k].r * Numbers.TIERS[f.tier + 1].size / 10 * SEEN })
			end
		end
	end
	local mode = if state then state.mode else "wait"
	local mine = Controls.step(dt, now, words, mode, me, targets)
	if mode == "play" and seen then
		local views = table.clone(seen.farmers)
		for i, f in views do
			if f.id == ID and me then
				views[i] = me -- your own numbers are not shown late
			end
		end
		View.impacts(Echo.step(echo, views, mine, seen.foes, dt), now)
	end
	View.draw(seen, echo.shots, now, dt)
	Hud.draw(words, state, farmers, function(plant)
		return Echo.owns(echo, ID, plant)
	end, if mine then mine.sel else "pea", Controls.onFoe, now)
end)
