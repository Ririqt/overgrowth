# Overgrowth on Roblox, First Playable Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** One to four Roblox players defend one farm through waves 1 to 3 with two plants, pick cards, and help each other up.

**Architecture:** All rules are plain Luau modules with no Roblox calls, so they run in tests without Studio. The server steps the rules and sends snapshots; each device draws them and sends only wishes (aim, fire, plant, dodge, card). A Node script packs the source files into a place file that Studio opens.

**Tech Stack:** Luau, Roblox Studio, Node (already installed), the official `luau` command line tool 0.751 for tests.

**Spec:** `docs/superpowers/specs/2027-01-01-roblox-coop-design.md`, step 1 of "Order of work". The rules being copied are in `index.html`.

## Global Constraints

- 1 to 4 players on one farm. The web version (`index.html`, `view3d.js`) is not changed.
- Rules use the web version's units. 10 units are 1 stud, and only `Wire`, server and client code convert. Farm: 2000 x 1400 units, 200 x 140 studs.
- Rule modules never touch Roblox objects and take randomness as `rng: () -> number`, 0 up to 1.
- Names players see: Pea Popper, Corn Gatling, Nut Wall, Cherry Burster. Never Pea Shooter, Wall-nut or Cherry Bomb. Working title: Overgrowth: Farm Defense.
- Team sizes 1/2/3/4: enemies x1, 2.5, 3.75, 5; health x1, 1.25, 1.5, 1.5 (changed in Task 10 after measuring); mold limit x1, 1.2, 1.4, 1.6. Round halves up. At most 46 enemies out at once.
- No friendly fire. No pause or slow motion in this version.
- The server never trusts a device. Nothing paid. No models or scripts from the Creator Store.
- Plain-language comments, as in the rest of the project.

**Left for later steps of the spec:** turrets, roots, attachments, grafts, grenades, shields, seeds, boars and everything from wave 4 on, buildings and weather, sounds, phone buttons, saving, Play alone servers.

## Review Focus

1. Someone leaves while fallen, while helping, or while cards are open: the run goes on without waiting for them (Tasks 5 and 6).
2. The last standing farmer falls in the same moment the last enemy dies: the run ends, as on the web (Task 6).
3. Someone resets their character or falls off the farm: they come back where they were with the same health, not healed (Task 8).
4. Someone walks away from the keyboard: cards are chosen for them after 25 seconds, and the run still starts (Task 5).
5. A device sends nonsense (not-a-number aim, a plant it does not own, hundreds of messages a second): ignored, nobody else notices (Task 7).

## Files

| File | Job |
|---|---|
| `roblox/build.js` | packs `roblox/src` into `roblox/Overgrowth.rbxlx` (not committed) |
| `roblox/src/shared/Numbers.luau` | every number and text |
| `roblox/src/shared/Ground.luau` | grass, mold, rot |
| `roblox/src/shared/Farmers.luau` | health, water, shooting, dodge, falling, helping |
| `roblox/src/shared/Foes.luau` | enemies, spores |
| `roblox/src/shared/Cards.luau` | what is offered, what a pick does |
| `roblox/src/shared/Run.luau` | one run: waves, team size, picks, joining, ending |
| `roblox/src/shared/Wire.luau` | snapshot to bytes and back |
| `roblox/src/shared/Guard.luau` | checks wishes from devices |
| `roblox/src/server/Main.server.luau`, `World.luau`, `Avatars.luau` | loop, farm, hats and held plants |
| `roblox/src/client/Main.client.luau`, `Controls.luau`, `View.luau`, `Hud.luau` | input, drawing, screen |
| `roblox/test/run.luau`, `roblox/test/*_test.luau` | tests |

`shared` becomes `ReplicatedStorage.Shared`; its modules load each other with `require("./Name")`, which works in Roblox and in the test tool.

**Run all tests:** `luau roblox/test/run.luau` (use the full path of the tool from Task 1). Passing output ends with `0 failed`.

---

### Task 1: Numbers, tests and the place file

**Files:** Create `roblox/src/shared/Numbers.luau`, `roblox/build.js`, `roblox/test/run.luau`, `roblox/test/numbers.js`; modify `.gitignore`

**Interfaces — Produces:**
- `Numbers.W=2000, H=1400, TILE=40, CX=50, CY=35, LAST=3, CARD_TIME=25, READY_TIME=20, MAX_OUT=46`
- `Numbers.PLANTS: {[string]: {name: string, cost: number, cd: number, desc: string}}` with keys `pea`, `corn`, and `Numbers.PLANT_ORDER={"pea","corn"}`
- `Numbers.FOES` (`aphid`, `puff`), `TIERS`, `WAVES`, `BOOSTS`, `TEAM: {{foes: number, hp: number, mold: number}}`
- `Numbers.waveHp(wave: number): number`, `Numbers.scaled(count: number, by: number): number`
- test helper `check(name: string, ok: boolean, note: any?)` passed to each test file: `return function(check) ... end`

- [x] **Step 1:** With the owner's OK, download `luau-windows.zip` (3.3 MB) from `github.com/luau-lang/luau/releases/tag/0.751` into its own new folder in the scratchpad. Check sha256 `07381c4c45006cbf4e26082729163ad89a7dea41430430c5dbb1322ab99e1752` before unpacking. Run `luau --help`; expected: usage text.
- [x] **Step 2:** Write `roblox/test/numbers.js`: it reads the tables from `index.html`, runs the test tool to print the same fields from `Numbers.luau`, and fails on any difference in: `pea` and `corn` cost and cd; `aphid` and `puff` hp, speed, r, dmg, pack; all `TIERS`; `waveHp(1..8)`. Aphid and puffball counts in waves 1 to 3 must be 7/0, 8/2, 9/4.
- [x] **Step 3:** Run `node roblox/test/numbers.js`; expected: fails, no `Numbers.luau`.
- [x] **Step 4:** Write `Numbers.luau`. `BOOSTS` holds `thorns`, `sap`, `bark`, `roots`, `boots` with the names and values from `UPS` in `index.html` (4 of each at most). `scaled` is `math.floor(count*by+.5)`; `scaled(7,1.5)` is 11.
- [x] **Step 5:** Write `build.js`: `*.server.luau` become Scripts in ServerScriptService, `*.client.luau` LocalScripts in StarterPlayerScripts, other files ModuleScripts beside them; Players.MaxPlayers 4. It exits with an error if a script contains `]]>`.
- [x] **Step 6:** Run `node roblox/test/numbers.js`, the Luau tests and `node roblox/build.js`; expected: `same`, `0 failed`, and a place file whose XML holds every source file once.
- [x] **Step 7:** Commit "Roblox: numbers, tests and place file".

### Task 2: Ground

**Files:** Create `roblox/src/shared/Ground.luau`, `roblox/test/ground_test.luau`

**Interfaces — Produces:** `GRASS=0, MOLD=1, ROT=2`; `Ground.new(rng): Ground` with fields `tile: {number}` (1-based), `molds: number`, `limit: number`, `changed: {[number]: number}`; `Ground.at(x, y): number?`; `Ground.infect(g, x, y): boolean`; `Ground.spores(g, x, y, r, n)`; `Ground.step(g, dt)`; `Ground.setLimit(g, wave, players)`

- [x] **Step 1:** Tests: `setLimit(g,1,1)` gives 25 and `setLimit(g,1,4)` gives 40; 900 random `infect` calls never pass the limit; `infect` on rot or off the farm returns false; after one patch and 90 seconds of `step`, at least one tile is rot and, given up to 120 more seconds, `molds==0`; `changed` lists each tile that changed.
- [x] **Step 2:** Run; expected: fails, module missing.
- [x] **Step 3:** Implement from `infect`, `spores` and `stepMold` in `index.html` (ticks of .2 seconds, age 3 to 4.6, spread chance .066, limit `18+min(wave,9)*7` times the team's `mold`). No rain or wet ground.
- [x] **Step 4:** Run; expected `0 failed`. Commit "Roblox: ground and mold".

### Task 3: Farmers and shooting

**Files:** Create `roblox/src/shared/Farmers.luau`, `roblox/test/farmers_test.luau`

**Interfaces**
- Consumes: `Ground`, `Numbers`
- Produces: `Farmer = {id: number, x, y, aim: number, fire: boolean, hp, water, sel: string, own: {[string]: boolean}, state: "up"|"fallen"|"out", helped: number, left: number, inv, roll, rollCd: number, picks: {string}, s: {dmg, rate, hpMax, waterMax, regen, speed, rollCd: number}}`; `Farmers.new(id): Farmer`; `Farmers.step(f, g: Ground, dt, rng): {Shot}`; `Farmers.hit(f, damage): boolean`; `Farmers.dodge(f): boolean`; `Farmers.select(f, plant): boolean`; `Shot = {id: number, by: number, k: string, x, y, vx, vy, r, d, life: number}`

- [x] **Step 1:** Tests: Pea Popper fires 5 or 6 shots in 1 second, each 10 damage, and costs no water; Corn costs 1.3 water a shot and fires faster; water refills 13 a second on grass and 5.5 elsewhere; holding Corn with no water for over .25 s spends health but never below 20; standing in mold for 1 second costs health; after a hit the next one within .75 s does nothing; a dodge blocks hits and cannot be repeated within .95 s; `select` of a plant not owned returns false; a fallen farmer neither shoots nor takes damage; two farmers' shots carry their own `by`.
- [x] **Step 2:** Run; expected: fails.
- [x] **Step 3:** Implement from `step`, `shoot` and `hitPlayer` in `index.html`, pea and corn only, no grafts, attachments, shell or rooting. Position is set from outside; `step` does not move the farmer.
- [x] **Step 4:** Run; expected `0 failed`. Commit "Roblox: farmers and shooting".

### Task 4: Aphids and puffballs

**Files:** Create `roblox/src/shared/Foes.luau`, `roblox/test/foes_test.luau`

**Interfaces**
- Consumes: `Farmer`, `Farmers.hit`, `Shot`, `Ground.spores`
- Produces: `Foe = {id: number, k: string, tier, x, y, hp, max, r, dmg, born, tell: number, dead: boolean}`; `Ball = {id, x, y, vx, vy, r, d, life: number}`; `Foes.new(rng): Foes` with `list: {Foe}`, `balls: {Ball}`, `kills: number`; `Foes.spawn(fs, k, x, y, tier, wave, players): Foe`; `Foes.place(fs, farmers): (number, number)`; `Foes.step(fs, farmers, shots, g, dt): {Event}`; `Event = {k: "hit"|"pop"|"kill"|"hurt"|"spores", x: number, y: number, id: number}`

- [x] **Step 1:** Tests: an aphid has 16 health with 1 player in wave 1 and 20.8 with 4; enemies go for the nearest farmer who is up and ignore fallen ones; with nobody up they stand still and nothing errors; a shot hurts the first enemy it meets and never a farmer; touching an aphid hurts; a puffball keeps its distance, warns for .5 s, then fires, and a spore that lands starts mold; a puffball killed during its warning pops and hurts enemies within 118 units; `place` is on the farm and at least 300 units from every farmer, in 1,000 tries with 4 farmers spread out, and also with one in each corner.
- [x] **Step 2:** Run; expected: fails.
- [x] **Step 3:** Implement from `spawn`, `arrive`, `hurt`, `kill`, `blast` and `stepFoes`. `place` circles a random farmer who is up at 470 to 690 units; after 40 failed tries it takes the middle of the ground tile whose nearest farmer is farthest away. (Not a corner: four farmers can stand in all four.)
- [x] **Step 4:** Run; expected `0 failed`. Commit "Roblox: aphids and puffballs".

### Task 5: Runs, waves and cards

**Files:** Create `roblox/src/shared/Cards.luau`, `roblox/src/shared/Run.luau`, `roblox/test/run_test.luau`

**Interfaces**
- Consumes: Tasks 2 to 4
- Produces: `Cards.offer(f: Farmer, stage: "grow"|"boost", rng): {string}`; `Cards.take(f, id)`; `Run.new(rng): Run` with `mode: "wait"|"play"|"pick"|"over"`, `wave`, `timer: number`, `won: boolean`, `farmers: {Farmer}`, `foes: Foes`, `ground: Ground`, `offers: {[number]: {stage: string, cards: {string}}}`, `shots: {Shot}`; `Run.join(run, id)`; `Run.leave(run, id)`; `Run.ready(run, id)`; `Run.choose(run, id, n: number): boolean`; `Run.again(run, id)`; `Run.step(run, dt): {Event}`

- [x] **Step 1:** Tests: one player who is ready starts at once; with two, one ready starts after 20 s, both ready at once; wave 1 with 2 players brings 11 groups of aphids over 30 s and never more than 46 enemies are out; the first `grow` card is Corn Gatling, and a farmer who owns Corn skips to three different boosts; each farmer gets their own offer; nobody waits once all have picked, and after 25 s the first card is taken; a card number outside the offer returns false; no boost is offered a fifth time; clearing wave 3 gives `over` with `won`; `again` from everyone, or 20 s after the first, starts a clean run with grass everywhere; a wave is sized for the farmers there when it starts; leaving with cards open lets the others go on; the last one leaving returns to `wait`.
- [x] **Step 2:** Run; expected: fails.
- [x] **Step 3:** Implement from `startWave`, `step` and `deal`. Joining during `play` makes the farmer `out` until the wave is cleared; then they get `floor(cleared/2)` offers of each stage, one after another, on the same 25 s clock.
- [x] **Step 4:** Run; expected `0 failed`. Commit "Roblox: waves and cards".

### Task 6: Falling and helping up

**Files:** Modify `roblox/src/shared/Farmers.luau`, `roblox/src/shared/Run.luau`; create `roblox/test/help_test.luau`

**Interfaces — Produces:** `Farmers.help(farmers: {Farmer}, dt): {number}` (ids that got up), called once per `Run.step`

- [x] **Step 1:** Tests: at 0 health with a teammate up, the farmer is `fallen` and the run goes on; a teammate within 60 units for 3 s gets them up with 40% of their health limit and .75 s of safety; stepping away starts the 3 s again; the 25 s clock stops while being helped; after 25 s they are `out` and return at half health when the wave is cleared; two helpers are not faster than one; a fallen farmer cannot help; alone, 0 health gives `over` and `won==false`; the last one falling in the same step as the last kill gives `over`; if the helper leaves, the clock runs on; if the only standing farmer leaves, the run is `over`.
- [x] **Step 2:** Run; expected: fails. **Step 3:** Implement. **Step 4:** Run; expected `0 failed`. Commit "Roblox: falling and helping up".

### Task 7: Messages and checks against cheating

**Files:** Create `roblox/src/shared/Wire.luau`, `roblox/src/shared/Guard.luau`, `roblox/test/wire_test.luau`

**Interfaces — Produces:** `Wire.pack(run): buffer`; `Wire.unpack(b: buffer): {time: number, foes: {...}, balls: {...}, farmers: {...}}` in studs, farm center at 0, 0; `Guard.new(): Guard`; `Guard.wish(gd, run, id, kind: any, value: any, now: number): boolean` for kinds `aim`, `fire`, `plant`, `dodge`, `ready`, `card`, `again`; `Guard.move(gd, f: Farmer, x, y, now): (number, number)`

- [x] **Step 1:** Tests: packing and unpacking keeps positions within .05 studs; 46 enemies, 60 spores and 4 farmers fit in 900 bytes (Roblox drops messages over 1,000), and beyond 60 spores the nearest to farmers are kept; not-a-number, infinite, text or table aims return false and change nothing; an unknown kind, a plant not owned and a card out of range return false; more than 60 wishes a second from one player are ignored and another player's still work; `move` allows walking and a dodge, and holds a jump of 300 units at the last good place; a fallen farmer's `dodge` returns false.
- [x] **Step 2:** Run; expected: fails. **Step 3:** Implement; allowed distance is top speed (218 x speed boost, 600 while dodging) x time x 1.3 + 20 units. **Step 4:** Run; expected `0 failed`. Commit "Roblox: messages and checks".

### Task 8: The farm on the server

Needs Studio installed, signed in and connected to Claude Code (Assistant Settings, MCP Servers, Quick connect).

**Files:** Create `roblox/src/server/Main.server.luau`, `World.luau`, `Avatars.luau`

**Interfaces — Produces:** in `ReplicatedStorage.Net`: UnreliableRemoteEvent `Snap` (buffer, 20 a second), RemoteEvents `Wish` (kind, value), `News` (mode, wave, offers, events), `Tiles` (changed tiles; the full ground on joining); `World.build()`; `Avatars.dress(character)`; `Avatars.hold(character, plant: string)`

- [x] **Step 1:** Build the place, open it, and run a check in Studio: 200 x 140 stud farm with an invisible wall around it; after Play, `Net` has the four events and the output has no errors.
- [x] **Step 2:** `Main` steps the rules 30 times a second. Roblox's own health regrowth, falling apart at 0 health and the reset button are off. Walk speed is 21.8 studs a second times the speed boost, 0 when fallen. A character that is lost or below the farm is put back at its last good place with the rules' health unchanged; test this by destroying the character in Play.
- [x] **Step 3:** The player's own avatar wears a straw hat and a small pack of plants and holds the chosen plant, built from simple parts for now.
- [x] **Step 4:** Check in Play with the Studio connection: ready, wave 1 comes, firing kills an aphid, health goes down on touch. Commit "Roblox: the farm runs".

### Task 9: Seeing and steering

**Files:** Create the four files in `roblox/src/client`

**Interfaces — Consumes:** `Net`, `Wire.unpack`, `Numbers`

- [x] **Step 1:** Controls: camera over the right shoulder with the mouse held in the middle and a small crosshair; left click fires, 1 and 2 or the wheel switch plant, Space dodges instead of jumping; cards with 1 to 3 or the mouse. The mouse is free on the ready, card and end screens. The aim is the point on the ground or enemy under the crosshair.
- [x] **Step 2:** View: enemies, spores and other players' shots move smoothly between snapshots, shown 100 ms late; your own shot shows at once; mold and rot color the ground. Parts are reused, not created for each shot.
- [x] **Step 3:** Hud: health, water, plants, wave, teammates with their health, "Help up" with a ring over a fallen teammate, the 25 s clock, cards, end screen ("That is all for now. More waves are on the way.").
- [x] **Step 4:** Check by screenshots in Play: ready, fight, cards, fallen, end; at 1280 x 720 and 1920 x 1080 nothing overlaps. Then a test with 2 players: both see the same enemies, one falls, the other helps them up. Commit "Roblox: first playable".

### Task 10: Real models and difficulty

**Files:** Create `roblox/export.html` (loads `view3d.js` and saves `.glb` files), `roblox/models/*.glb`, `roblox/test/bot.luau`; modify `View.luau`, `Avatars.luau`, `README.md`

- [x] **Step 1:** Export the aphid, thinned to about 4,000 triangles, with its colors stored in the points. The owner, signed in, imports it with File, Import. Look at it beside the web version with a Roblox material on.
- [x] **Step 2:** If color and material show together, export the puffball, straw hat, Pea Popper and Corn Gatling the same way. If not, bake the colors of each into a 512 x 512 picture, then export. Write which one it was into the spec.
- [x] **Step 3:** Replace the simple parts with the models, by asset number in `Numbers.luau`. Simple parts stay as the fallback when a model does not load.
- [x] **Step 4:** `bot.luau` plays 200 runs for each team size with the rules only, aiming at the nearest enemy and helping up. Report how often each size clears wave 3 and the health left. If sizes differ by more than 15 points, change only `TEAM` and say so.
- [x] **Step 5:** Frame times in Play with 46 enemies on the laptop. Add a Roblox section to `README.md`. Commit "Roblox: models and balance".
