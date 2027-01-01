--!strict
-- What the screen says at any moment, worked out from what the server tells. Drawing it is the Hud's job.

local Numbers = require("./Numbers")

local Words = {}

export type Member = { id: number, picks: { string }, yes: boolean, picking: boolean }
export type State = {
	mode: string,
	wave: number,
	last: number,
	won: boolean,
	timer: number,
	left: number,
	kills: number,
	offer: { stage: string, cards: { string } }?,
	team: { Member },
}
export type Card = { id: string, name: string, desc: string, tag: string }
export type Screen = {
	panel: string?, -- "loading", "ready", "cards", "waiting", "over", "fallen" or "out"; nil while playing
	free: boolean, -- the mouse is free to click on things
	top: string,
	sub: string,
	title: string,
	note: string,
	wait: string,
	button: string?,
	cards: { Card },
}

local function seconds(t: number): string
	return `{math.max(0, math.ceil(t))} s`
end

local function count(n: number, one: string, many: string): string
	return `{n} {if n == 1 then one else many}`
end

function Words.card(id: string): Card
	local plant = Numbers.PLANTS[id]
	local what: any = plant or Numbers.BOOSTS[id]
	return { id = id, name = what.name, desc = what.desc, tag = if plant then "New plant" else "Boost" }
end

-- id is the player in front of this screen, me their farmer
function Words.screen(s: State?, id: number, me: { state: string, left: number, helped: number }?): Screen
	local w: Screen = { panel = nil, free = false, top = "", sub = "", title = "", note = "", wait = "", button = nil, cards = {} }
	if not s then
		w.panel, w.free, w.title = "loading", true, "Walking to the farm"
		return w
	end
	local mine: Member? = nil
	local missing, picking = 0, 0
	for _, m in s.team do
		if m.id == id then
			mine = m
		end
		missing += if m.yes then 0 else 1
		picking += if m.picking then 1 else 0
	end
	if s.wave > 0 then
		w.top = `Wave {s.wave} of {s.last}`
	end
	local starts = if s.timer > 0 then `Starts in {seconds(s.timer)}.` else ""
	local said = mine ~= nil and mine.yes

	if s.mode == "wait" then
		w.panel, w.free, w.title = "ready", true, "Farm Defense"
		if said then
			w.note = `Waiting for {missing} more. {starts}`
		else
			w.button = if #s.team > 1 then "Ready" else "Start"
			w.note = starts
		end
	elseif s.mode == "pick" then
		w.free, w.title = true, `Wave {s.wave} cleared`
		local offer = s.offer
		if offer then
			w.panel = "cards"
			w.note = `{if offer.stage == "grow" then "Pick something new to grow." else "Pick a boost."} {seconds(s.timer)}`
			for _, card in offer.cards do
				table.insert(w.cards, Words.card(card))
			end
		else
			w.panel = "waiting"
			w.note = `Waiting for {picking} more. {seconds(s.timer)}`
		end
	elseif s.mode == "over" then
		w.panel, w.free = "over", true
		w.title = if s.won then "You saved the farm!" else "The farm is overgrown"
		w.note = if s.won
			then "That is all for now. More waves are on the way."
			else `You reached wave {s.wave} and beat {count(s.kills, "pest", "pests")}.`
		if said then
			w.wait = `Waiting for {missing} more. {starts}`
		else
			w.button = "Play again"
			w.wait = starts
		end
	else
		w.sub = if s.left > 0 then `{s.left} left` else "Clear!"
		if me and me.state == "fallen" then
			w.panel, w.title = "fallen", "You are down!"
			w.note = if me.helped > 0 then "A teammate is helping you up." else `A teammate can help you up. {seconds(me.left)}`
		elseif me and me.state == "out" then
			w.panel, w.title = "out", "You are out for now"
			w.note = "You are back when this wave is cleared."
		end
	end
	return w
end

return Words
