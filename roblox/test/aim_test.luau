local Aim = require("../src/shared/Aim")

return function(check)
	local function eye(x, y, z)
		return { x = x, y = y, z = z }
	end
	local function toward(a, b)
		local dx, dy, dz = b.x - a.x, b.y - a.y, b.z - a.z
		local l = math.sqrt(dx * dx + dy * dy + dz * dz)
		return { x = dx / l, y = dy / l, z = dz / l }
	end
	local function near(a, b, by)
		return math.abs(a - b) <= (by or 1e-6)
	end
	-- the farmer stands at 0, 0 and looks along -Z; the camera is behind their right shoulder
	local cam = eye(2.4, 5, 9.5)

	local x, z, hit = Aim.point(cam, toward(cam, eye(3, 0, -20)), {}, 0, 0)
	check("the ground under the crosshair", near(x, 3) and near(z, -20) and hit == nil, `{x} {z}`)

	local foes = { { id = 7, x = 1, z = -12, r = 1.4 }, { id = 8, x = 1.6, z = -22, r = 1.4 } }
	x, z, hit = Aim.point(cam, toward(cam, eye(1.3, 1.2, -12)), foes, 0, 0)
	check("the middle of the enemy under the crosshair", hit == 7 and x == 1 and z == -12, `{x} {z} {hit}`)
	foes[1], foes[2] = foes[2], foes[1]
	check("the closer of two", select(3, Aim.point(cam, toward(cam, eye(1, 1.2, -12)), foes, 0, 0)) == 7)
	check("next to an enemy is not on it", select(3, Aim.point(cam, toward(cam, eye(6, 1.2, -12)), foes, 0, 0)) == nil)
	check(
		"an enemy behind the farmer does not catch the aim",
		select(3, Aim.point(cam, toward(cam, eye(2, 1.2, 4)), { { id = 9, x = 2, z = 4, r = 1.4 } }, 0, 0)) ~= 9
	)

	-- looking up, level, or straight down: always somewhere ahead, never a broken number
	for name, look in { up = { x = 0, y = 0.6, z = -0.8 }, level = { x = 0, y = 0, z = -1 }, steep = { x = 0, y = -0.97, z = -0.243 } } do
		x, z = Aim.point(cam, look, {}, 0, 0)
		check(`looking {name} aims ahead`, z < -3 and x == x and math.abs(x) < 3 and z > -200, `{x} {z}`)
	end
	x, z = Aim.point(cam, { x = 0, y = -1, z = 0 }, {}, 0, 0)
	check("straight down is still a place", x == x and z == z and math.abs(x) + math.abs(z) < 200)

	check("the angle the rules use", near(Aim.angle(0, 0, 0, 10), math.pi / 2) and near(Aim.angle(5, 5, 6, 5), 0))
end
