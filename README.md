# Browser Stratego

A self-contained, browser-playable Stratego match against a local CPU. The CPU has
Easy, Medium, and Hard strategies and runs entirely in the browser—no AI API key
or network service is needed. The opponent's ranks remain hidden until combat.

The board is a real WebGL scene: a lamplit wooden board on a dark table, with a
grass playing field, stone-rimmed pools and moulded red and blue plastic pieces.
The interface floats over the scene as a DOM overlay.

## Run

Install the dependencies and start the dev server:

```sh
npm install
npm run dev
```

Then open the URL Vite prints (by default `http://127.0.0.1:5173`).

Build a static bundle into `dist/` with:

```sh
npm run build
```

Node.js 18 or newer is needed for the development checks:

```sh
npm test
npm run check
```

## How to play

1. Select one of your pieces, then another square in your four deployment rows to
   reposition it. **Begin Battle** starts the match.
2. On your turn, select one of your pieces. Its legal destinations light up.
3. Click a highlighted square to move there. The move goes as soon as you click
   it, and the combat banner names the attack as the clash resolves.
4. The round button at the bottom right undoes the last move you made.
5. Scouts can move farther in a straight line, Bombs and the Flag cannot move, and
   the blue water shoals block movement. Press Escape to cancel a selection.

The camera is dragged to orbit the board and scrolled to zoom. **Reset Camera**
returns to the default view, which is limited to about 45 degrees of tilt so the
board always fills the frame.

## Layout

```text
src/
  engine.js          rules, board layout and piece ranks (no rendering concerns)
  ai.js              CPU move selection
  hud.js             DOM overlay: player cards, capture trays, legend, status
  main.js            wiring between the engine, the scene and the HUD
  assets/            CC0 photo textures for the board, plus CREDITS.md
  scene/
    world.js         renderer, camera rig, lights, picking and animation loop
    board.js         table, board frame, grass field, lakes, coordinate numerals
    pieces.js        moulded piece geometry and rank decals
    assets.js        loads the photographic board textures
    materials.js     material library built on the photo textures
    textures.js      canvas-drawn soldier silhouettes, rank insignia, numerals
    anim.js          tween runner
```

The board surfaces are photographs — real oak, a real lawn, a real stone bank and
a real ripple on the water — while the rank insignia, board numerals and soldier
silhouettes are drawn into 2D canvases at boot. The rules engine stays free of
rendering concerns, and the scene module only ever reflects a state object it is
given.

`road-map.md` describes where the game is going next, and `AGENTS.md` records the
commands, layout and architecture rules for anyone — human or agent — working on
this repository.
