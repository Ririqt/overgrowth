-- Prints the numbers for numbers.js, which compares them with the web version
local N = require("../src/shared/Numbers")

for _, k in { "W", "H", "TILE", "CX", "CY", "MAX_STACK" } do
	print(`{k}={(N :: any)[k]}`)
end
for id, p in N.PLANTS do
	print(`{id}.cost={p.cost}`)
	print(`{id}.cd={p.cd}`)
end
for k, d in N.FOES do
	for _, q in { "hp", "speed", "r", "dmg", "pack" } do
		print(`{k}.{q}={(d :: any)[q]}`)
	end
end
for i, t in N.TIERS do
	print(`tier{i - 1}.hp={t.hp}`)
	print(`tier{i - 1}.size={t.size}`)
	print(`tier{i - 1}.dmg={t.dmg}`)
end
for w = 1, 8 do
	print(`waveHp{w}={N.waveHp(w)}`)
end
for i, w in N.WAVES do
	print(`wave{i}.over={w.over}`)
	for _, k in N.FOE_ORDER do
		print(`wave{i}.{k}={w.foes[k] or 0}`)
	end
end
for id, b in N.BOOSTS do
	local s: any = table.clone(N.START)
	for q, v in b.add do
		s[q] += v
	end
	for q, v in b.times do
		s[q] *= v
	end
	for q, v in s do
		print(`{id}.{q}={v}`)
	end
	print(`{id}.name={b.name}`)
	print(`{id}.desc={b.desc}`)
end
