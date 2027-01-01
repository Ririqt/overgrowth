local Words = require("../src/shared/Words")

return function(check)
	local function member(id, more)
		local m = { id = id, picks = {}, yes = false, picking = false }
		for key, value in more or {} do
			m[key] = value
		end
		return m
	end
	local function state(more)
		local s = { mode = "play", wave = 1, last = 3, won = false, timer = 0, left = 7, kills = 0, offer = nil, team = { member(1) } }
		for key, value in more or {} do
			s[key] = value
		end
		return s
	end
	local function up(more)
		local v = { state = "up", left = 0, helped = 0 }
		for key, value in more or {} do
			v[key] = value
		end
		return v
	end

	-- before the run
	local w = Words.screen(state({ mode = "wait", wave = 0 }), 1, up())
	check("ready screen", w.panel == "ready" and w.free == true and w.button == "Start", w.button)
	w = Words.screen(state({ mode = "wait", team = { member(1), member(2) } }), 1, up())
	check("with friends you say you are ready", w.button == "Ready" and w.note == "")
	w = Words.screen(state({ mode = "wait", timer = 11.2, team = { member(1, { yes = true }), member(2) } }), 1, up())
	check("then you wait for them", w.button == nil and w.note == "Waiting for 1 more. Starts in 12 s.", w.note)
	w = Words.screen(state({ mode = "wait", timer = 11.2, team = { member(1), member(2, { yes = true }), member(3) } }), 1, up())
	check("and they can wait for you", w.button == "Ready" and w.note == "Starts in 12 s.", w.note)

	-- playing
	w = Words.screen(state(), 1, up())
	check("no screen while playing", w.panel == nil and w.free == false and w.top == "Wave 1 of 3" and w.sub == "7 left", w.top)
	w = Words.screen(state({ left = 0 }), 1, up())
	check("the last one is gone", w.sub == "Clear!", w.sub)
	w = Words.screen(state({ team = { member(1), member(2) } }), 1, up({ state = "fallen", left = 12.3 }))
	check("fallen", w.panel == "fallen" and w.title == "You are down!" and w.note == "A teammate can help you up. 13 s", w.note)
	w = Words.screen(state({ team = { member(1), member(2) } }), 1, up({ state = "fallen", left = 12.3, helped = 1 }))
	check("being helped", w.note == "A teammate is helping you up.", w.note)
	w = Words.screen(state({ team = { member(1), member(2) } }), 1, up({ state = "out" }))
	check("out", w.panel == "out" and w.note == "You are back when this wave is cleared.", w.note)
	check("nobody can look around with a free mouse while down", w.free == false)

	-- cards
	w = Words.screen(state({ mode = "pick", timer = 18.1, offer = { stage = "grow", cards = { "corn" } }, team = { member(1, { picking = true }) } }), 1, up())
	check("cards", w.panel == "cards" and w.free and w.title == "Wave 1 cleared" and w.note == "Pick something new to grow. 19 s", w.note)
	check("a card says what it does", #w.cards == 1 and w.cards[1].name == "Corn Gatling" and #w.cards[1].desc > 10 and w.cards[1].tag == "New plant")
	w = Words.screen(state({ mode = "pick", timer = 3, offer = { stage = "boost", cards = { "bark", "sap", "boots" } } }), 1, up())
	check("boosts", w.cards[2].name == "Fast Sap" and w.cards[2].tag == "Boost" and w.note == "Pick a boost. 3 s", w.note)
	w = Words.screen(state({ mode = "pick", timer = 9, team = { member(1, { picks = { "corn" } }), member(2, { picking = true }) } }), 1, up())
	check("done picking, others are not", w.panel == "waiting" and w.note == "Waiting for 1 more. 9 s", w.note)

	-- the end
	w = Words.screen(state({ mode = "over", won = true, wave = 3, kills = 61 }), 1, up())
	check("won", w.panel == "over" and w.title == "You saved the farm!" and w.note == "That is all for now. More waves are on the way." and w.button == "Play again")
	w = Words.screen(state({ mode = "over", won = false, wave = 2, kills = 1 }), 1, up())
	check("lost", w.title == "The farm is overgrown" and w.note == "You reached wave 2 and beat 1 pest.", w.note)
	w = Words.screen(state({ mode = "over", wave = 2, kills = 5, timer = 20, team = { member(1, { yes = true }), member(2) } }), 1, up())
	check("waiting to go again", w.button == nil and w.wait == "Waiting for 1 more. Starts in 20 s.", w.wait)

	-- before anything has arrived, and when the farmer is not there yet
	w = Words.screen(nil, 1, nil)
	check("still connecting", w.panel == "loading" and w.free == true)
	check("no farmer yet", Words.screen(state(), 1, nil).panel == nil)
end
