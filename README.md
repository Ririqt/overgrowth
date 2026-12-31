# Overgrowth

A cartoon shooter where pests and fungi attack your farm and your weapons are plants. It comes in two versions with the same rules:

- **3D:** you are the farmer, seen from behind, with a crosshair in the middle of the screen. You hold one plant, and the others you own ride in the basket on your back.
- **2D:** the same farmer and plants, seen from above.

**Play it here: https://ririqt.github.io/overgrowth/** (you need a computer with a keyboard and mouse)

To play from your own copy, download `index.html` and `view3d.js` into the same folder and open `index.html` in a desktop browser. There is nothing to install. The 3D version needs an internet connection, because it loads the [Three.js](https://threejs.org) library.

## How to play

Survive 8 waves, then beat King Rot. That takes about 10 minutes. After that you can keep going for as long as you last: the enemies keep getting stronger, and the king returns every 9 waves.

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
| 1 to 7, or mouse wheel | Switch plant |
| P or Esc | Pause |
| M | Mute |

After each wave you choose something new to grow, then a boost.

- **DPS plants:** Pea Shooter, Corn Gatling, Cactus, Sunflower, Melon, Vine Whip and Chili Pepper. Each one also works as a turret.
- **Attachments:** these go on one plant. Coffee Bean doubles its damage per second, Frost Mint slows, Nettle Sting adds damage over time and Honeysuckle heals you.
- **Grenades:** Cherry Bomb, Frost Lettuce and Garlic Bomb. They grow back over time.
- **Shields:** Wall-nuts block enemies and spores. Pumpkin Shell is armor for you, and Spiky Nuts hurt whatever chews on them.
- **Mold:** fungi spread it over the grass. It hurts you and your turrets, and leaves rotten ground where nothing can be planted.
- **Seeds:** beaten enemies drop them. Walk over one to regrow a patch of grass and heal a little.
- **Water:** every plant except the Pea Shooter uses water to shoot. It refills faster while you stand on grass.

## Changing the game

The rules, menus, sound and 2D art are in `index.html`. The 3D models, farm, viewpoint and effects are in `view3d.js`, which draws the same live game. All art and sound is made in code. The numbers that set the difficulty are together near the top of the script, under "tuning".

To add an enemy, add a row to `FOES`, its three tier colors to `FOE_COL`, a drawing to `FOE_ART`, a model to `FOE3` in `view3d.js`, and a count to the waves in `WAVES` where it should appear. It gets its stronger tiers and its place in the endless waves automatically.

To check a change, run `node test/serve.js`, open http://localhost:4173, and load `/rules.js`, `/rules3d.js` or `/bot.js` on the page:

- `rules()` checks each plant, attachment, grenade, shield, enemy, and the boss.
- `await rules3d()` checks aiming, movement, models and menus in 3D.
- `bots(0.5, 10)` plays 10 full runs with a bot and shows how far it got. The first number is its skill, from about -0.4 (a beginner) to 0.9.

The 3D version picks its level of detail from how fast the computer can draw it. The levels are in `LEVELS` in `view3d.js`. There are four: Ultra, High, Medium and Low. Low is the only one without real shadows. The Three.js version is set once, in the import map at the top of `index.html`.
