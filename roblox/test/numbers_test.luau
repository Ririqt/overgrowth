local N = require("../src/shared/Numbers")

return function(check)
	check("halves round up", N.scaled(7, 1.5) == 11, N.scaled(7, 1.5))
	check("one farmer changes nothing", N.scaled(7, 1) == 7)
	check("more than four farmers count as four", N.team(9) == N.TEAM[4])
	for _, id in N.PLANT_ORDER do
		check(`plant {id} exists`, N.PLANTS[id] ~= nil)
	end
	for _, id in N.BOOST_ORDER do
		check(`boost {id} exists`, N.BOOSTS[id] ~= nil)
	end
end
