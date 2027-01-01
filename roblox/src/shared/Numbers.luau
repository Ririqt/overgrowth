--!strict
-- Every number and text of the game in one place.
-- Distances are in the web version's units: 10 units are 1 stud.
-- The values come from index.html, and roblox/test/numbers.js checks that they still match.

export type Plant = {
	name: string,
	desc: string,
	cost: number, -- water for one shot
	cd: number, -- seconds between shots
	speed: number, -- units a second
	dmg: number,
	r: number, -- size of the shot
	life: number, -- seconds until the shot is gone
	spread: number, -- how far off the aim a shot can go, in radians
}
export type FoeKind = { hp: number, speed: number, r: number, dmg: number, pack: number, move: string }
export type Tier = { hp: number, size: number, dmg: number }
export type Wave = { over: number, foes: { [string]: number }, intro: string }
export type Boost = {
	name: string,
	desc: string,
	add: { [string]: number },
	times: { [string]: number },
	heal: number?,
	fillWater: boolean?,
}
export type Team = { foes: number, hp: number, mold: number }

local Numbers = {}

-- the farm
Numbers.W = 2000
Numbers.H = 1400
Numbers.TILE = 40
Numbers.CX = 50
Numbers.CY = 35

-- the run
Numbers.LAST = 3 -- the last wave of this version
Numbers.CARD_TIME = 25 -- seconds to pick a card
Numbers.READY_TIME = 20 -- seconds to wait for the others once someone is ready
Numbers.MAX_OUT = 46 -- enemies on the farm at the same time
Numbers.MAX_STACK = 4 -- how often you can take the same boost

-- falling and helping up
Numbers.HELP_RANGE = 60
Numbers.HELP_TIME = 3
Numbers.FALLEN_TIME = 25
Numbers.HELPED_HEALTH = 0.4
Numbers.BACK_HEALTH = 0.5

-- the farmer
Numbers.WALK = 218
Numbers.DODGE_SPEED = 600
Numbers.DODGE_TIME = 0.26
Numbers.SAFE_TIME = 0.75 -- nothing can hurt you this long after a hit
Numbers.START = {
	dmg = 1,
	rate = 1,
	hpMax = 100,
	waterMax = 100,
	regen = 1,
	speed = 1,
	rollCd = 0.95,
}

Numbers.PLANT_ORDER = { "pea", "corn" }
Numbers.PLANTS = {
	pea = {
		name = "Pea Popper",
		desc = "Steady shots that cost no water.",
		cost = 0,
		cd = 0.19,
		speed = 640,
		dmg = 10,
		r = 7,
		life = 0.85,
		spread = 0.035,
	},
	corn = {
		name = "Corn Gatling",
		desc = "Sprays kernels very fast. The best steady damage from a distance, but thirsty.",
		cost = 1.3,
		cd = 0.075,
		speed = 720,
		dmg = 7.8,
		r = 6,
		life = 0.62,
		spread = 0.09,
	},
} :: { [string]: Plant }

Numbers.FOE_ORDER = { "aphid", "puff" }
Numbers.FOES = {
	aphid = { hp = 16, speed = 140, r = 13, dmg = 8, pack = 3, move = "chase" },
	puff = { hp = 42, speed = 88, r = 17, dmg = 10, pack = 1, move = "shoot" },
} :: { [string]: FoeKind }

-- every enemy comes in three strengths: tier 0, 1 and 2
Numbers.TIERS = {
	{ hp = 1, size = 1, dmg = 1 },
	{ hp = 1.9, size = 1.2, dmg = 1.25 },
	{ hp = 3.4, size = 1.42, dmg = 1.5 },
} :: { Tier }

-- over = seconds the wave takes to arrive
Numbers.WAVES = {
	{ over = 30, foes = { aphid = 7 }, intro = "Aphids: small, fast and in packs" },
	{ over = 40, foes = { aphid = 8, puff = 2 }, intro = "Puffballs: their spores start mold" },
	{ over = 46, foes = { aphid = 9, puff = 4 }, intro = "The last wave, for now" },
} :: { Wave }

Numbers.BOOST_ORDER = { "thorns", "sap", "bark", "roots", "boots" }
Numbers.BOOSTS = {
	thorns = {
		name = "Sharper Thorns",
		desc = "All your plants do 20% more damage.",
		add = { dmg = 0.2 },
		times = {},
	},
	sap = { name = "Fast Sap", desc = "You shoot 15% faster.", add = { rate = 0.15 }, times = {} },
	bark = {
		name = "Thick Bark",
		desc = "25 more health, and heals 40 now.",
		add = { hpMax = 25 },
		times = {},
		heal = 40,
	},
	roots = {
		name = "Deep Roots",
		desc = "30 more water, and it refills 25% faster.",
		add = { waterMax = 30, regen = 0.25 },
		times = {},
		fillWater = true,
	},
	boots = {
		name = "Light Boots",
		desc = "You move 10% faster and dodge more often.",
		add = { speed = 0.1 },
		times = { rollCd = 0.82 },
	},
} :: { [string]: Boost }

-- how much bigger everything gets with 1, 2, 3 and 4 farmers.
-- To make teams easier or harder, change this and run node roblox/test/balance.js
Numbers.TEAM = {
	{ foes = 1, hp = 1, mold = 1 },
	{ foes = 2.5, hp = 1.25, mold = 1.2 },
	{ foes = 3.75, hp = 1.5, mold = 1.4 },
	{ foes = 5, hp = 1.5, mold = 1.6 },
} :: { Team }

-- the asset numbers of the imported models on Roblox. 0 means: not imported, so simple shapes are used
Numbers.MESHES = {
	AphidBody = 128449641173352,
	AphidLegsA = 136264191026614,
	AphidLegsB = 92467969165690,
	PuffBody = 109135062312384,
	PuffFoot = 97426067587437,
	StrawHat = 108154621594548,
	PeaPopper = 83719938003785,
	CornGatling = 107696879826304,
} :: { [string]: number }

function Numbers.team(players: number): Team
	return Numbers.TEAM[math.clamp(players, 1, #Numbers.TEAM)]
end

-- enemy health by wave: gentle at first, then it climbs to keep up with your plants
function Numbers.waveHp(wave: number): number
	return 1 + 0.06 * (wave - 1) + 0.034 * (wave - 1) ^ 2
end

-- a count made bigger for the team, with halves rounded up
function Numbers.scaled(count: number, by: number): number
	return math.floor(count * by + 0.5)
end

return Numbers
