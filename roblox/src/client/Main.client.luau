-- The player's side. For now it only switches off Roblox's reset button; seeing and steering come next.
local StarterGui = game:GetService("StarterGui")

-- Roblox may need a moment before it accepts this
task.spawn(function()
	for _ = 1, 20 do
		if pcall(StarterGui.SetCore, StarterGui, "ResetButtonCallback", false) then
			return
		end
		task.wait(0.5)
	end
end)
