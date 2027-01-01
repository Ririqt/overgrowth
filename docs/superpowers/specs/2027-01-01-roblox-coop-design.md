# Overgrowth on Roblox: co-op design

Status: waiting for approval. Nothing is built yet.

## What and why

A Roblox version of Overgrowth that the public can play. One to four farmers defend one farm together, and it is also a full game alone. The web version stays as it is.

**Decided by the owner:** it is on Roblox, people can play it, co-op for up to 4 on one farm, works alone.
Everything else here is a proposal.

**Goals**
- Playing together is better than playing side by side: helping each other up, different plants, shared turrets and ground.
- The same rules, enemies and balance as the web version when you play alone.
- Runs on phones as well as computers.

**Not in the first release:** Daily Farm, Almanac, the time-lapse and result card, a shop or anything paid, gamepad, players against players.

**It has failed if** a teammate can spoil your run, if one person waits around for minutes, or if it only runs well on a strong computer.

## Approaches

How the game is made:

| | For | Against |
|---|---|---|
| **A. New Roblox code, same rules and numbers, models exported from the web version (picked)** | Keeps the balance and the look we already have; made for co-op from the start | The code has to be written again in Luau |
| B. New code and free models from the Creator Store | Quick to fill a farm | Mixed styles, and free models can carry unwanted scripts |
| C. New code and models built from Roblox blocks | No importing | Loses the look |

Running the web version inside Roblox is not possible.

How players meet:

| | For | Against |
|---|---|---|
| **A. One server is one farm, 4 places (picked)** | Simple, friends join through Roblox as usual | A stranger can join an open farm |
| B. A big lobby that sends teams to farms | Social | A second place to build; feels empty with few players |

## How a run goes

1. You arrive at the farm and choose **Farm together** or **Play alone**. Play alone moves you to a server of your own, so nobody can join.
2. In Farm together, the run starts when everyone is ready, or 20 seconds after the first person is.
3. Waves 1 to 8, then King Rot, then endless waves, as on the web.
4. After each wave everybody picks at the same time, each from their own cards: something to grow, then a boost. You see what teammates picked. You have 25 seconds per pick, then the first card is taken. Alone there is no timer.
5. The run ends when no farmer is standing. Everyone sees the result and can go again together.

**Joining late:** you watch until the wave ends, then start with one growing card and one boost for every 2 waves already cleared.
**Leaving:** your turrets stay until the wave ends.
**Team size** is counted when a wave starts, and everything in the tables below follows it until the next wave. If a limit gets smaller, the oldest turrets or Wall-nuts over it go.
**After the king** everyone gets 20 seconds to vote for Keep going or New run. Most votes win, and a tie keeps going.

## Co-op rules

"Alone" below means a Play alone server. One person in Farm together gets the sizes for 1 player, but no pause or slow motion, because someone can join at any time.

- **Falling and helping up.** At 0 health you fall. A teammate who stands next to you for 3 seconds gets you up with 40% health. After 25 seconds without help you sit out and come back at half health when the wave is cleared. Alone, 0 health ends the run, as on the web.
- **Your own:** plants, attachments, grafts, grenades, shields, boosts, water, health.
- **Shared:** the ground, mold, turrets' roots (they link across players) and everyone's Wall-nuts. Sunflower turrets give water to the whole team.
- **Seeds** regrow ground, and heal the one who picks them up and any teammate within 12 studs.
- **No friendly fire.** You cannot hurt teammates, their turrets or Wall-nuts.
- **Enemies** go for the nearest standing farmer. Crows still go for turrets. The king changes target with each attack.
- **Turrets:** 3 with one player; 2 each with more. Wall-nuts standing: 6 with one player; 3 each with more.
- **Where enemies arrive:** around a random standing farmer, and never closer than 30 studs to any farmer.

Size of a wave, by number of players (all in one table). Enemies and their health for teams were measured on 2027-01-01 with `roblox/test/balance.js`: over 200 runs of waves 1 to 3, automatic players win 82.5% alone and 94.5% with 2, 3 and 4. With the first guesses (x1.5, x2, x2.5) teams won every run. The king's health and the mold limits are still guesses.

| Players | Enemies | Their health | King's health | Mold limit |
|---|---|---|---|---|
| 1 | x1 | x1 | x1 | x1 |
| 2 | x2.5 | x1.25 | x1.75 | x1.2 |
| 3 | x3.75 | x1.5 | x2.5 | x1.4 |
| 4 | x5 | x1.5 | x3.25 | x1.6 |

At most 46 enemies are out at once at every size; the rest wait their turn.

**Time:** co-op has no pause and no slow motion. The view from above still works for 3 seconds, at normal speed. Alone, pause and slow motion work as on the web.

## Names

Pea Shooter, Wall-nut and Cherry Bomb are close to names in Plants vs. Zombies, and a public Roblox game can be reported and taken down. In the Roblox version they become **Pea Popper**, **Nut Wall** and **Cherry Burster**. "Overgrowth" is also the name of an existing PC game, so the title needs a second look before release. Working title: **Overgrowth: Farm Defense**.

## Look

- Each player is **their own Roblox avatar**, wearing the straw hat and the pack of plants and holding the chosen plant. Teammates can tell each other apart, and the web farmer is far too heavy (126,000 triangles).
- Same farm and moods: low sun, fog, rain, sunset, and dusk for the king, made with Roblox terrain, lighting and weather effects.
- Enemies, plants, hats and farm buildings come from the web models.
- It will be close to the web version, not identical: its surface detail is drawn by code that Roblox cannot run, so Roblox materials replace it.

Measured on the web models (triangles, all parts together): aphid 6,264; mini 5,234; puffball 6,854; boar 9,230; toadstool 14,708; crow 11,812; mole 14,648; twincap 8,548; King Rot 74,570 with one part of 43,836. Roblox allows 20,000 per mesh, so only the king has to be split or thinned to be accepted. For phones, all are thinned: about 4,000 per normal enemy, 3,000 per plant, 20,000 for the king.

Color is stored in the points of each model, which the glTF format and Roblox's importer both support. **Proven on 2027-01-01:** the importer keeps the colors, so no pictures are baked. Color and a Roblox material show together; that was seen on the same models built inside Studio, before the import. What the import does that is not written down:

- It uses the color numbers exactly as they are in the file. The glTF format asks for light values, which makes them deeper than on a screen. Under the farm's sun that looks right for the puffball and the plants. The aphid and the hat are exported with screen colors, and the game makes them a little darker (`shade` in `Models.luau`).
- It turns every model halfway round. The game turns them back (`TURN` in `Meshes.luau`), so the exporter must keep facing them along -Z.

## Controls

| | Computer | Phone |
|---|---|---|
| Move, look | WASD, mouse | left stick, drag on the right |
| Shoot | left click | button, with light aim help |
| Turret, grenade, Nut Wall, dodge | E, Q, F, Space | four buttons |
| Switch plant | 1 to 7, wheel | tap the plant bar |
| Switch grenade, root down, view from above | R, C, Tab | small buttons |

Right click is left free for Roblox's camera. Shift is left free for Roblox's own shift lock.

## How it is built

- **The server runs the game:** enemies, hits, health, water, mold, cards and waves. Players' devices send only what they want to do, and the server checks it (owned plant, water, rate of fire, distance, speed). This is what Roblox advises against cheating.
- **Each device draws:** enemies, shots and effects. Your own shot shows at once; the damage comes from the server. Enemies are plain data on the server, sent about 20 times a second, and smoothed on the device.
- **Scale:** 10 units on the web are 1 stud, so the farm is 200 by 140 studs and every distance and speed carries over by dividing by 10.
- **Files:** everything lives in `roblox/` in this repository: shared numbers, server, client, exported models. The repository is the original; Studio gets its copy from it, through the built-in Studio connection for Claude Code.
- **Numbers** sit in one file with the same names as in `index.html`, so the two versions are easy to compare.
- **Saving:** furthest wave, wins and best time per player, separately for alone and co-op. If Roblox's storage is down, the game still plays.
- **Sounds** are recorded from the web version's own sounds and uploaded.

## Order of work

Each step ends with something to play.

1. **First playable:** the farm ground, Pea Popper and Corn Gatling, aphids and puffballs, mold, waves 1 to 3, cards, falling and helping up, 1 to 4 players. Includes the model color test.
2. **Everything that grows:** all plants, turrets, roots, attachments, grafts, grenades, shields, seeds.
3. **Everything that bites:** all enemies in three strengths, waves 4 to 8, King Rot, combos, endless waves.
4. **The look:** buildings, moods, weather, effects, sounds.
5. **Ready for people:** phone controls and speed, saving, Play alone servers, joining late, icon and texts. Then early testers.

## Checks

- Rules are written so they can be run without graphics. The web version's rule checks that still apply are carried over, plus new ones for co-op: helping up, sitting out, scaling, joining late, leaving, two people picking up one seed, refused requests from a cheating device.
- Studio's local test with 2 players on the laptop, 4 on the PC.
- Automatic players measure how hard each team size is, before people do.
- Target: 60 frames a second on the PC, 30 on a mid-range phone.
- Measured on the laptop, in Play in Studio with 46 enemies: about 30 frames a second with the models, and no faster with simple shapes. The PC and a phone have not been measured.
- Roblox's two help pages disagree on how far moving between servers can be tested in Studio, so Play alone is also checked in the real game before it is public.

## What only the owner can do

Install Studio and sign in, approve the connection, import models while signed in if the connection cannot, Roblox's age check, answering the content questions, and pressing publish. No passwords in chat.

Releasing to ages 16 and up is free and needs an account at least 2 days old and an age check. Under 16 also needs ID or a face scan, 2-step verification, a refundable 1,000 Robux fee or a 2-month subscription, and 100 plays by active players.
