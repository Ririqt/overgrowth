-- Keys, mouse and camera: what this player wants, and what they look at.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextChatService = game:GetService("TextChatService")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage.Shared
local Aim = require(Shared.Aim)
local Echo = require(Shared.Echo)
local Numbers = require(Shared.Numbers)

local TURN = 0.0042 -- radians for one pixel of mouse movement
local LOWEST, HIGHEST = -1.25, 0.55
local EYE = CFrame.new(2.5, 1.1, 9.5) -- the camera, from the farmer's shoulder
local TELL = 1 / 20 -- seconds between two messages about the aim

local Controls = {}

local player = Players.LocalPlayer
local wish: (string, any?) -> ()
local echo: any

local yaw, pitch = 0, -0.16
local height = 3
local sel, selAt = "pea", 0
local held, firing, toldFire = false, false, false -- the button is down; shots are fired; what the server knows
local toldAim, aimAt = 0, 0
local playing, locked = false, false
local dodgeLeft = 0
local typedAt = -1
local push: LinearVelocity? = nil

Controls.card = function(_n: number) end
Controls.button = function() end
Controls.onFoe = false -- an enemy is under the crosshair

local function context(name: string, sink: boolean): InputContext
	local c = Instance.new("InputContext")
	c.Name = name
	c.Priority = 2000 -- before Roblox's own keys
	c.Sink = sink
	c.Enabled = false
	return c
end

local function action(c: InputContext, name: string, key: Enum.KeyCode, pressed: () -> (), released: (() -> ())?)
	local a = Instance.new("InputAction")
	a.Name = name
	a.Type = Enum.InputActionType.Bool
	local b = Instance.new("InputBinding")
	b.KeyCode = key
	b.Parent = a
	a.Parent = c
	a.Pressed:Connect(pressed)
	if released then
		a.Released:Connect(released)
	end
end

local play, pick, panel = context("Play", true), context("Cards", false), context("Panel", false)

local function body(): (BasePart?, Humanoid?)
	local character = player.Character
	if not character then
		return nil, nil
	end
	local root = character:FindFirstChild("HumanoidRootPart")
	return root :: BasePart?, character:FindFirstChildOfClass("Humanoid")
end

local function choose(plant: string)
	if plant == sel or not Echo.owns(echo, player.UserId, plant) then
		return
	end
	sel, selAt = plant, os.clock()
	wish("plant", plant)
end

local function nextPlant(way: number)
	local order, at = Numbers.PLANT_ORDER, table.find(Numbers.PLANT_ORDER, sel) or 1
	for i = 1, #order - 1 do
		local plant = order[(at - 1 + way * i) % #order + 1]
		if Echo.owns(echo, player.UserId, plant) then
			choose(plant)
			return
		end
	end
end

local function dodge()
	local root, humanoid = body()
	if not playing or not root or not humanoid or not Echo.dodge(echo, player.UserId) then
		return
	end
	wish("dodge")
	local way = humanoid.MoveDirection
	if way.Magnitude < 0.1 then
		way = root.CFrame.LookVector
	end
	way = Vector3.new(way.X, 0, way.Z).Unit * Numbers.DODGE_SPEED / 10
	local grip = root:FindFirstChildOfClass("Attachment")
	if not push or push.Parent ~= root then
		push = Instance.new("LinearVelocity")
		push.Attachment0 = grip
		push.RelativeTo = Enum.ActuatorRelativeTo.World
		push.VelocityConstraintMode = Enum.VelocityConstraintMode.Plane
		push.PrimaryTangentAxis, push.SecondaryTangentAxis = Vector3.xAxis, Vector3.zAxis
		push.MaxForce = math.huge
		push.Parent = root
	end
	push.PlaneVelocity = Vector2.new(way.X, way.Z)
	push.Enabled = true
	dodgeLeft = Numbers.DODGE_TIME
end

function Controls.start(tell: (string, any?) -> (), shots: any)
	wish, echo = tell, shots
	action(play, "Shoot", Enum.KeyCode.MouseLeftButton, function()
		held = true
	end, function()
		held = false
	end)
	action(play, "Dodge", Enum.KeyCode.Space, dodge)
	for i, key in { Enum.KeyCode.One, Enum.KeyCode.Two } do
		action(play, "Plant" .. i, key, function()
			choose(Numbers.PLANT_ORDER[i])
		end)
	end
	for i, key in { Enum.KeyCode.One, Enum.KeyCode.Two, Enum.KeyCode.Three } do
		action(pick, "Card" .. i, key, function()
			Controls.card(i)
		end)
	end
	action(panel, "Button", Enum.KeyCode.Return, function()
		Controls.button()
	end)
	UserInputService.InputChanged:Connect(function(input)
		if playing and input.UserInputType == Enum.UserInputType.MouseWheel then
			nextPlant(if input.Position.Z > 0 then -1 else 1)
		end
	end)
	local inputs = Instance.new("Folder")
	inputs.Name = "Inputs"
	for _, c in { play, pick, panel } do
		c.Parent = inputs
	end
	inputs.Parent = ReplicatedStorage
end

-- turns the camera and puts it behind the farmer's right shoulder
local function look(root: BasePart?, free: boolean, dt: number)
	local drag = free and UserInputService:IsMouseButtonPressed(Enum.UserInputType.MouseButton2)
	locked = not free and not GuiService.MenuIsOpen
	UserInputService.MouseBehavior = if locked
		then Enum.MouseBehavior.LockCenter
		elseif drag then Enum.MouseBehavior.LockCurrentPosition
		else Enum.MouseBehavior.Default
	UserInputService.MouseIconEnabled = not locked
	if locked or drag then
		local moved = UserInputService:GetMouseDelta()
		yaw -= moved.X * TURN
		pitch = math.clamp(pitch - moved.Y * TURN, LOWEST, HIGHEST)
	end
	local camera = workspace.CurrentCamera
	if not root then
		return camera
	end
	if camera.CameraType ~= Enum.CameraType.Scriptable then
		camera.CameraType = Enum.CameraType.Scriptable
	end
	camera.FieldOfView = 70
	height += (math.clamp(root.Position.Y, 1, 6) - height) * (1 - math.exp(-dt * 12))
	local shoulder = CFrame.new(root.Position.X, height + 1.5, root.Position.Z) * CFrame.Angles(0, yaw, 0) * CFrame.Angles(pitch, 0, 0)
	local at = shoulder * EYE
	if at.Position.Y < 0.7 then -- looking up from below the grass: come closer instead
		local from = shoulder.Position.Y
		at = shoulder:Lerp(at, math.clamp((from - 0.7) / (from - at.Position.Y), 0.15, 1))
	end
	camera.CFrame = at
	camera.Focus = shoulder
	return camera
end

-- While someone writes in the chat, 1 must not take a card and Enter must not press a button
local function typing(now: number): boolean
	local chat = TextChatService:FindFirstChildOfClass("ChatInputBarConfiguration")
	if (chat and chat.IsFocused) or UserInputService:GetFocusedTextBox() then
		typedAt = now
	end
	return now - typedAt < 0.3 -- the Enter that sent the message is still down for a moment
end

-- One frame. screen says what is going on, view is this player's farmer, foes are the targets.
-- Returns what the farmer does, in studs, or nil without a body
function Controls.step(dt: number, now: number, screen: any, mode: string, view: any?, foes: { any }): any?
	local root, humanoid = body()
	local camera = look(root, screen.free, dt)
	playing = mode == "play" and view ~= nil and view.state == "up" and not GuiService.MenuIsOpen
	local writes = typing(now)
	play.Enabled = mode == "play" and not screen.free and not writes
	pick.Enabled = screen.panel == "cards" and not writes
	panel.Enabled = screen.button ~= nil and not writes
	if not play.Enabled or GuiService.MenuIsOpen then
		held = false
	end
	firing = held and playing
	if view and now - selAt > 0.6 then
		sel = view.sel -- a new plant goes into your hand by itself
	end

	if dodgeLeft > 0 then
		dodgeLeft -= dt
	end
	if push and push.Enabled and dodgeLeft <= 0 then
		push.Enabled = false
	end
	Controls.onFoe = false
	if not root or not humanoid then
		return nil
	end

	local eye, ahead, at = camera.CFrame.Position, camera.CFrame.LookVector, root.Position
	local x, z, foe = Aim.point(
		{ x = eye.X, y = eye.Y, z = eye.Z },
		{ x = ahead.X, y = ahead.Y, z = ahead.Z },
		foes,
		at.X,
		at.Z
	)
	local aim = Aim.angle(at.X, at.Z, x, z)
	humanoid.AutoRotate = not playing
	if playing then
		Controls.onFoe = foe ~= nil
		if dodgeLeft <= 0 then
			root.CFrame = CFrame.lookAlong(at, Vector3.new(math.cos(aim), 0, math.sin(aim)))
		end
		if now - aimAt > TELL and math.abs((aim - toldAim + math.pi) % (math.pi * 2) - math.pi) > 0.004 then
			toldAim, aimAt = aim, now
			wish("aim", aim)
		end
	end
	if firing ~= toldFire then
		toldFire = firing
		if firing then
			toldAim, aimAt = aim, now
			wish("aim", aim) -- the first shot has to go the right way too
		end
		wish("fire", firing)
	end
	return { id = player.UserId, x = at.X, y = at.Z, aim = aim, fire = firing, sel = sel }
end

-- where the camera looks, for tests in Studio
function Controls.turn(toYaw: number, toPitch: number)
	yaw, pitch = toYaw, math.clamp(toPitch, LOWEST, HIGHEST)
end

return Controls
