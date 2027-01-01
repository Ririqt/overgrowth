local N = require("../src/shared/Numbers")

return function(check)
	check("halves round up", N.scaled(7, 1.5) == 11, N.scaled(7, 1.5))
	check("one farmer changes nothing", N.scaled(7, 1) == 7)
	check("more than four farmers count as four", N.team(9) == N.TEAM[4])
	-- a team shoots together and helps each other up, so it gets more than its share of enemies. Measured with balance.js
	for n = 2, 4 do
		check(n .. " farmers get 1.25 times as many enemies each", N.team(n).foes == 1.25 * n, N.team(n).foes)
		check(n .. " farmers meet enemies at least as tough as a smaller team", N.team(n).hp >= N.team(n - 1).hp and N.team(n).hp > 1)
	end
	check("alone it is as on the web", N.team(1).foes == 1 and N.team(1).hp == 1 and N.team(1).mold == 1)
	for _, id in N.PLANT_ORDER do
		check(`plant {id} exists`, N.PLANTS[id] ~= nil)
	end
	for _, id in N.BOOST_ORDER do
		check(`boost {id} exists`, N.BOOSTS[id] ~= nil)
	end
end
