# Design: One take

The portfolio is a single camera shot. A chrome ball rolls through six 3D worlds and the visitor's scroll moves the film forwards or backwards. There are no cuts: every hole, screen and ring is a real opening onto the next world.

## Scenes

| Scene | World | What happens |
|---|---|---|
| Start | `#ffb20f` | The name stands like bowling pins and the ball strikes it |
| Macaw | `#f2502c` | Two named cursors hand the ball over in front of a monitor showing the same room live. The visitor's pointer joins as "You" |
| Switchyard | `#2a63f0` | The track follows whichever ring (account) has the least time left, then loops |
| Athenas Core | `#0d8a58` | The ball splits into three builders and 1,344 blocks become one window |
| Earlier work | `#ff8fb6` | Six projects wrap around a spiral |
| Contact | `#101a3f` | The ball drops into a sea of balls that rises to spell "say hi" |

## Rules

- One flat colour per world for sky, floor and fog. Text is `#20150a` on the light worlds and white on the dark ones.
- **Gabarito** is the only typeface, in weights 400 to 900. Project titles are 3D objects, and their headings stay in the HTML.
- Captions sit bottom left. The camera frame slides aside to make room for them.
- Everything on stage answers the visitor: letters hop, traffic jumps, blocks part, the sea ripples, and pressing anywhere makes the ball jump.
- The opening is one big Play button over the live scene. It fills for six seconds, then the film starts by itself. Scrolling, pressing or typing cancels that, and reduced motion never counts down.
- Sound is off until someone presses Play or Sound on. One piece in D major plays throughout, in eight layers that `src/mix.js` blends by scroll position, so each world has its own arrangement. It thins out when nothing moves. Hits are timed to the ball's path in `src/beats.js`.
- Demos open as an iris from wherever the ball is.

## The plain page

The same HTML without the `film` class. It is what visitors get with reduced motion, data saver, no WebGL 2, no JavaScript, or `?plain`. `?film` asks for the film anyway, and its own big Play button (`?film=play`) starts it straight away. Every fact and link has to read properly here first.

## Code

| File | Job |
|---|---|
| `src/site.js` | Demos, clock, and loading the film |
| `src/film.js` | The engine: scroll, camera, portals, reflections, input |
| `src/shots.js` | The camera script |
| `src/timeline.js` | Scroll position to film progress |
| `src/beats.js` | Impacts that drive sound and camera shake |
| `src/mix.js`, `src/sound.js` | The arrangement per scene, and the player |
| `tools/audio/` | The score and the script that renders `assets/audio/` |
| `src/worlds/` | One file per world. Each exports `update(u, t)`, `ball(u)` and `touch(input)` |
| `src/letters.json` | Gabarito Black outlines for the 3D lettering |

Progress `u` runs from 0 to 6. The whole part is the scene and the fraction is how far through it. `ball(1)` in one world must equal `ball(0)` in the next, or the ball jumps at the portal.

```sh
npm install
npm test
npm run build   # writes assets/js, commit the result
```
