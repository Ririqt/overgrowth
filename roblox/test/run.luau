-- Runs every test of the rules: luau roblox/test/run.luau
local TESTS: { string } = { "numbers", "ground", "farmers", "foes", "run", "help", "wire", "place", "glide", "aim", "echo", "words", "models" }

local passed, failed = 0, 0

-- random numbers that are the same every time, so a failing test fails again
local function rand(seed: number): () -> number
	local s = seed * 7919 % 2147483647 + 1
	return function()
		s = s * 16807 % 2147483647
		return (s - 1) / 2147483646
	end
end

for _, name in TESTS do
	local function check(what: string, ok: boolean, note: any?)
		if ok then
			passed += 1
		else
			failed += 1
			print(`FAIL {name}: {what}{if note ~= nil then ` ({tostring(note)})` else ""}`)
		end
	end
	local loaded, test = pcall(require, `./{name}_test`)
	if not loaded then
		check("loads", false, test)
		continue
	end
	local ran, why = pcall(test :: any, check, rand)
	if not ran then
		check("runs to the end", false, why)
	end
end

print(`{passed} passed, {failed} failed`)
if failed > 0 then
	error("some tests failed", 0)
end
