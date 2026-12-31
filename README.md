# Overgrowth

A top-down cartoon shooter where pests and fungi attack your farm and your weapons are plants.

To play, download `index.html` and open it in a desktop browser. There is nothing to install.

## How to play

Survive 8 waves, then beat King Rot. That takes about 10 minutes. After that you can keep going for as long as you last: the enemies keep getting stronger, and the king returns every 9 waves.

| Control | What it does |
|---|---|
| WASD or arrow keys | Move |
| Left click | Shoot at the cursor |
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

The whole game is in `index.html`, including the art and sound, which are made in code. The numbers that set the difficulty are together near the top of the script, under "tuning".

To add an enemy, add a row to `FOES`, its three tier colors to `FOE_COL`, a drawing to `FOE_ART`, and a count to the waves in `WAVES` where it should appear. It gets its stronger tiers and its place in the endless waves automatically.

To check a change, run `node test/serve.js`, open http://localhost:4173, and load `/rules.js` or `/bot.js` on the page:

- `rules()` checks each plant, attachment, grenade, shield, enemy, and the boss.
- `bots(0.5, 10)` plays 10 full runs with a bot and shows how far it got. The first number is its skill, from about -0.4 (a beginner) to 0.9.
