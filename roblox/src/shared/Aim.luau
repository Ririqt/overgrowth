--!strict
-- What is under the crosshair: an enemy, or a place on the ground. All in studs.

local FAR = 90
local AHEAD = 3.5 -- nothing closer to the farmer than this, and nothing behind them

local Aim = {}

export type Point = { x: number, y: number, z: number }
export type Target = { id: number, x: number, z: number, r: number }

-- eye and look are the camera; the farmer stands at mx, mz
function Aim.point(eye: Point, look: Point, foes: { Target }, mx: number, mz: number): (number, number, number?)
	local flat = math.sqrt(look.x * look.x + look.z * look.z)
	if flat < 1e-3 then
		return mx, mz - FAR, nil -- straight up or down: there is no "ahead" to go by
	end
	local fx, fz = look.x / flat, look.z / flat

	local best: Target?, near = nil, math.huge
	for _, f in foes do
		if (f.x - mx) * fx + (f.z - mz) * fz > 0 then
			-- an enemy is a ball that rests on the ground, and a little bigger than it looks
			local dx, dy, dz = f.x - eye.x, f.r - eye.y, f.z - eye.z
			local along = dx * look.x + dy * look.y + dz * look.z
			local off = dx * dx + dy * dy + dz * dz - along * along
			if along > 0 and along < near and off < (f.r * 1.15) ^ 2 then
				best, near = f, along
			end
		end
	end
	if best then
		return best.x, best.z, best.id
	end

	local x, z = mx + fx * FAR, mz + fz * FAR
	if look.y < -0.01 then
		local way = eye.y / -look.y
		if way * flat < FAR then
			x, z = eye.x + look.x * way, eye.z + look.z * way
		end
	end
	if (x - mx) * fx + (z - mz) * fz < AHEAD then
		x, z = mx + fx * AHEAD * 2, mz + fz * AHEAD * 2
	end
	return x, z, nil
end

function Aim.angle(mx: number, mz: number, x: number, z: number): number
	return math.atan2(z - mz, x - mx)
end

return Aim
