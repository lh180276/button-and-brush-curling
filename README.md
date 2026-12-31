# AURORA MELT: 4 Ends · 16 Stones · 3 AI Skips · Melt-Channel Sweeping · Dynamic Ice

A complete curling match in the browser, built for the make.fun
"Make the best curling game" bounty. You are **RUBY**; the opposing skip,
**AZURE**, plans every shot by simulating candidate deliveries through the
same physics you throw under.

![Cover](screenshots/1-cover.jpg)

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Any static file server pointed at `game/` works too. No build step, no
library, no network request — plain HTML, CSS and ES modules.

## Why this one

- **3 AI skips** (Club / Provincial / Worlds) that plan by simulating
  candidate deliveries through the identical physics — no scripted throws.
- **Dynamic ice**: fast / true / heavy sheet rolled every end, shown in
  the HUD and read by both skips.
- **Full real rules**: free-guard zone, hog-line removal, hammer and
  blank-end retention, extra end on a tie.
- **Melt-channel sweeping (the signature mechanic)**: hard sweeping
  melts a glowing slick lane into the ice; later stones riding that lane
  lose ~34% less speed. Sweep early, cash in late — a lane you build
  for your hammer stone can be stolen by Azure.
- **Stamina sweeping** that measurably cuts drag and curl, with a live
  physics-traced aim preview.
- **Aurora night rink**: animated aurora ribbons, crowd, boards,
  synthesised rink audio — zero assets, zero network.

## The match

- **Four ends, eight stones per team**, alternating deliveries, hammer
  (last stone) to the team that did not score the previous end; a blank
  end keeps the hammer, and a tied match goes to an extra end.
- **Real rules that shape strategy**: only the team holding shot scores,
  one point per stone inside the opponent's best; guards are protected by
  the free-guard rule until the fifth stone; a stone stopping short of
  the hog line (touching nothing) is removed.
- **Ice that changes**: each end is fast, true or heavy ice, and both
  skips must read it.

## Controls

| Action | Input |
| --- | --- |
| Aim the skip's broom | Mouse (← → to nudge) |
| Handle (curl direction) | `Q` out-turn / `E` in-turn |
| Weight | Hold `SPACE` or mouse, release to deliver |
| Sweep | Hold `SHIFT` / `S` / mouse while the stone runs |
| Help / pause / mute / restart | `H` / `P` / `M` / `R` |
| Difficulty (title screen) | `1` Club / `2` Provincial / `3` Worlds |

Sweeping visibly works: it cuts ice drag so the stone runs farther and
cuts curl so the line straightens, at the cost of brush stamina. The
dotted preview traces the real physics line at your current weight and
fades where judgement takes over.

## How it is built

```
game/index.html        page shell
game/src/config.js     every tuning number, colour and label
game/src/physics.js    ice drag, late-biting curl, sweeping, collisions
game/src/rules.js      hammer, free-guard zone, hog line, scoring an end
game/src/ai.js         opposing skip: simulates draws, guards, freezes,
                       hit-and-rolls and take-outs, plays the best
game/src/render.js     top-down arena sheet, house, stones, brush trail,
                       sweepers, scoreboard, title and help
game/src/input.js      keyboard, mouse and touch
game/src/audio.js      synthesised rink sound (WebAudio, no audio files)
game/src/shots.js      deterministic screenshot scenes (?shot=cover|aim|score|title)
game/src/main.js       match state machine conducting the modules
main.ts                make.fun hand-in: copies game/ + screenshots/, writes dossier.json
vendor/makefun-game.ts kit library, unchanged
```

Physics is a fixed-step simulation: drag slows the stone, rotational curl
bites harder as it slows (so a draw swings in late, behind a guard), and
stone-on-stone contact is near-elastic with a whisper of spin transfer.
The AI, the aim preview and the screenshot scenes all run the identical
step function, so what is shown is what the rules do.

## Screenshots

`screenshots/` holds four real renders of the game's own code, taken in
headless Chrome at 1280×720 from the `?shot=` scenes in `shots.json`:
the cover (a stone running with the brush working and its trail behind
it), aiming a draw, an end being scored, and the title screen.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## License

MIT — see [LICENSE](LICENSE).
