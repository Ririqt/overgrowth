# Overgrowth

A top-down cartoon shooter where fire creatures attack your garden and your weapons are plants.

To play, download `index.html` and open it in a desktop browser. There is nothing to install.

## How to play

Survive 8 waves, then beat Old Cinder, the volcano. A full run takes about 10 minutes.

| Control | What it does |
|---|---|
| WASD or arrow keys | Move |
| Left click | Shoot at the cursor |
| Right click or E | Plant the selected plant as a turret, 3 at most |
| Space | Dodge roll |
| 1 to 5, or mouse wheel | Switch plant |
| P or Esc | Pause |
| M | Mute |

- **Plants:** you start with the Pea Shooter. The Cactus, Melon, Vine Whip and Chili Pepper come from the seed packets you choose between waves.
- **Water:** every plant except the Pea Shooter uses water to shoot. It refills faster while you stand on grass.
- **Fire:** it spreads over grass, burns turrets and leaves scorched ground where nothing can be planted.
- **Seeds:** defeated creatures drop them. Walk over one to regrow a patch of grass and heal a little.

## Changing the game

The whole game is in `index.html`, including the art and sound, which are made in code. The numbers that set the difficulty are together near the top of the script, under "tuning".

To check a change, run `node test/serve.js`, open http://localhost:4173, and load `/rules.js` or `/bot.js` on the page:

- `rules()` checks each plant, enemy, upgrade and the boss.
- `bots(0.5, 10)` plays 10 full runs with a bot and shows how far it got. The first number is its skill, from about -0.4 (a beginner) to 0.9.
