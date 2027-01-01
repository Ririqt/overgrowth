# Overgrowth

A cartoon shooter where pests and fungi attack your farm and your weapons are plants. It comes in two versions with the same rules:

- **3D:** you are the farmer, seen from behind, with a crosshair in the middle of the screen. You hold one plant, and the others you own ride in the pack on your back. The farm looks like a real one: low sun, fog, mud, and pests without cartoon faces.
- **2D:** the same farmer and plants, seen from above.

**Play it here: https://ririqt.github.io/overgrowth/** (you need a computer with a keyboard and mouse)

To play from your own copy, download `index.html` and `view3d.js` into the same folder and open `index.html` in a desktop browser. There is nothing to install. The 3D version needs an internet connection, because it loads the [Three.js](https://threejs.org) library.

## How to play

Survive 8 waves, then beat King Rot. That takes about 10 minutes. The day goes from morning through a rain shower and sunset to dusk as you play. After that you can keep going for as long as you last: the enemies keep getting stronger, and the king returns every 9 waves.

| Control | What it does |
|---|---|
| WASD or arrow keys | Move |
| Mouse | Aim. In 3D it also turns you around |
| Left click | Shoot |
| Right click or E | Plant the selected plant as a turret, 3 at most |
| Q | Throw a grenade |
| R | Switch grenade |
| F | Put up a row of Wall-nuts |
| Space | Dodge roll |
| Shift or C, held | Root down on healthy grass: you cannot move, but water refills faster, you shoot faster and take less damage |
| Tab, held (3D only) | See the farm from above in slow motion for up to 3 seconds. You plant turrets and Wall-nuts where the cursor points |
| 1 to 7, or mouse wheel | Switch plant |
| P or Esc | Pause |
| M | Mute |

After each wave you choose something new to grow, then a boost.

- **DPS plants:** Pea Shooter, Corn Gatling, Cactus, Sunflower, Melon, Vine Whip and Chili Pepper. Each one also works as a turret.
- **Grafts:** from wave 4, one card joins two plants into a stronger one: Incendiary Popcorn, Solar Whip, Cryo-Melon or Thorn-Pea.
- **Attachments:** these go on one plant. Coffee Bean doubles its damage per second, Frost Mint slows, Nettle Sting adds damage over time and Honeysuckle heals you.
- **Grenades:** Cherry Bomb, Frost Lettuce and Garlic Bomb. They grow back over time.
- **Shields:** Wall-nuts block enemies and spores. Pumpkin Shell is armor for you, and Spiky Nuts hurt whatever chews on them.
- **Mold:** fungi spread it over the grass. It hurts you and your turrets, and leaves rotten ground where nothing can be planted.
- **Seeds:** beaten enemies drop them. Walk over one to regrow a patch of grass and heal a little.
- **Water:** every plant except the Pea Shooter uses water to shoot. It refills faster while you stand on grass. If you run dry and keep holding fire, the plant drinks your health instead, down to 20.
- **Roots:** turrets within reach of each other link up while the ground between them is healthy grass. Linked turrets work faster and heal.
- **Combos:** fire sets a garlic cloud off, a sunbeam boils wet ground into steam, and the Vine Whip shatters frozen enemies.
- **Weak points:** a Puffball that is swelling up takes more damage and pops, a charging Boar can be led into other enemies, and a heavy hit knocks a Mole's helmet off.
- **King Rot:** at half health the sky goes dark and he starts slamming the ground. Dodge roll through the ring.

## Daily Farm and Almanac

The **Daily Farm** is the same for everyone on one day (by UTC date): the same pests, the same cards for the same choices, and one page of the Almanac. It keeps its own best.

The **Almanac** on the title screen changes a normal run: Monsoon, Drought, Bountiful Harvest and Overgrown Chaos. All four start switched off, and runs with them do not count for your best.

When a run ends you see the farm change wave by wave, and **Copy Result Card** copies a short summary to paste anywhere.

## Farm Defense, the Roblox version

A co-op version for Roblox is being built in the `roblox` folder. **It is not released yet.** One to four farmers defend one farm together, each as their own avatar. This first version has waves 1 to 3, two plants, aphids and puffballs.

**To play it in Roblox Studio:** run `node roblox/build.js`, open `roblox/Overgrowth.rbxlx` in Studio, press Play, then click Start. For two players on one computer, choose Server & Clients with 2 players next to the Play button. That opens three more Studio windows, so it needs a strong computer.

| Control | What it does |
|---|---|
| WASD | Walk |
| Mouse | Aim |
| Left click | Shoot |
| 1, 2 or mouse wheel | Switch plant |
| Space | Dodge |
| 1 to 3, or click | Pick a card |

- **Falling:** at 0 health you fall down. A teammate who stands next to you for 3 seconds gets you up with 40% health. After 25 seconds without help you walk around as a ghost, and you are back with half your health when the wave is cleared. Alone, falling ends the run.
- **Teams:** every farmer brings more pests: 2.5 times as many for two, 5 times as many for four.
- **Cards:** after waves 1 and 2 everyone picks at the same time, within 25 seconds.

**To change it:**

- The numbers are in `roblox/src/shared/Numbers.luau`. The ones it shares with `index.html` have to match, and a check makes sure of that.
- `node roblox/test/all.js` runs all checks, and `node roblox/test/balance.js` lets automatic players play 800 runs and shows how hard each team size is. Both need the [Luau](https://github.com/luau-lang/luau/releases) program; put its path in `LUAU`.
- The models come from the web version. `node roblox/export.js`, then opening http://localhost:4190, makes `roblox/models/models.glb` from them. It needs the `realistic-cute` branch, where the look comes from. After importing that file in Studio, the asset numbers go into `Numbers.MESHES`. Where a number is 0, or a model does not load, the game uses simple shapes.

## Changing the game

The rules, menus, sound and 2D art are in `index.html`. The 3D models, farm, viewpoint and effects are in `view3d.js`, which draws the same live game. All art and sound is made in code. The numbers that set the difficulty are together near the top of the script, under "tuning".

To add an enemy, add a row to `FOES`, its three tier colors to `FOE_COL`, a drawing to `FOE_ART`, a model to `FOE3` and its 3D colors to `FOE_COL3` in `view3d.js`, and a count to the waves in `WAVES` where it should appear. It gets its stronger tiers and its place in the endless waves automatically.

To check a change, run `node test/serve.js`, open http://localhost:4173, and load `/rules.js`, `/rules3d.js` or `/bot.js` on the page:

- `rules()` checks each plant, attachment, grenade, shield, enemy, and the boss.
- `await rules3d()` checks aiming, movement, models and menus in 3D.
- `bots(0.5, 10)` (from `/bot.js`) plays 10 full runs with a bot and shows how far it got. The first number is its skill, from about -0.4 (a beginner) to 0.9.

The 3D version picks its level of detail from how fast the computer can draw it. The levels are in `LEVELS` in `view3d.js`. There are four: Ultra, High, Medium and Low. Low is the only one without real shadows. The Three.js version is set once, in the import map at the top of `index.html`.
