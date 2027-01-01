--!strict
-- The cards between waves: something new to grow, then a boost.

local Farmers = require("./Farmers")
local Numbers = require("./Numbers")

local Cards = {}

local function shuffle(list: { string }, rng: () -> number)
	for i = #list, 2, -1 do
		local j = math.min(i, math.floor(rng() * i) + 1)
		list[i], list[j] = list[j], list[i]
	end
end

-- up to three cards for this farmer; an empty list means there is nothing left to choose
function Cards.offer(f: Farmers.Farmer, stage: string, rng: () -> number): { string }
	local cards: { string } = {}
	if stage == "grow" then
		for _, id in Numbers.PLANT_ORDER do
			if not f.own[id] then
				table.insert(cards, id)
			end
		end
	else
		for _, id in Numbers.BOOST_ORDER do
			local taken = 0
			for _, pick in f.picks do
				if pick == id then
					taken += 1
				end
			end
			if taken < Numbers.MAX_STACK then
				table.insert(cards, id)
			end
		end
	end
	shuffle(cards, rng)
	while #cards > 3 do
		table.remove(cards)
	end
	return cards
end

function Cards.take(f: Farmers.Farmer, id: string)
	table.insert(f.picks, id)
	if Numbers.PLANTS[id] then
		f.own[id] = true
		f.sel = id
		return
	end
	local boost, stats = Numbers.BOOSTS[id], f.s :: any
	for stat, by in boost.add do
		stats[stat] += by
	end
	for stat, by in boost.times do
		stats[stat] *= by
	end
	f.hp = math.min(f.s.hpMax, f.hp + (boost.heal or 0))
	if boost.fillWater then
		f.water = f.s.waterMax
	end
end

return Cards
