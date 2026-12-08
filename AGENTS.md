# AGENTS.md

A self-contained, browser-playable 3D Stratego game against a local CPU. The board is a real Three.js scene; the interface is a DOM overlay floating over it. No backend, no API keys, no network calls at runtime.

## Setup commands

- Install deps: `npm install`
- Start dev:    `npm run dev` (Vite dev server)
- Build:        `npm run build` (static bundle into `dist/`)
- Preview:      `npm run preview` (serve the built bundle)
- Test:         `npm test` (`node --test`)
- Syntax check: `npm run check` (`node --check` across every module)

There is no linter or typechecker configured. `npm run check` is the syntax gate.

## Project layout

- `index.html` — page shell and the HUD markup
- `src/style.css` — HUD styling and responsive breakpoints
- `src/engine.js` — rules, board layout, piece ranks (no rendering, no DOM)
- `src/ai.js` — CPU move selection for the three difficulties
- `src/hud.js` — DOM overlay rendering: player cards, capture trays, legend, status
- `src/main.js` — wiring between the engine, the scene and the HUD
- `src/scene/world.js` — renderer, camera rig, lights, picking, animation loop
- `src/scene/board.js` — room, table, board frame, grass field, lakes, numerals
- `src/scene/pieces.js` — moulded piece geometry and rank decals
- `src/scene/arrow.js` — the move arrow, built as geometry so its head keeps its size
- `src/scene/reveal.js` — ledger of timed rank reveals
- `src/scene/assets.js` — loads the photographic board textures
- `src/scene/materials.js` — material library built on the photo textures
- `src/scene/textures.js` — canvas-drawn soldier silhouettes, rank insignia, numerals, move markers
- `src/assets/` — the CC0 photo textures, plus `CREDITS.md` naming every source
- `src/scene/anim.js` — tween runner
- `test/engine.test.js` — rules engine tests
- `test/reveal.test.js` — timed reveal ledger tests
- `scripts/build.mjs` — Vite build wrapper
- `PRODUCT.md` — product brief and principles

## Code style

- Plain JavaScript ES modules; no TypeScript, no runtime transpilation of app code
- 2-space indent, double quotes, semicolons, trailing commas in multi-line literals
- Named exports; `engine.js` and `ai.js` are pure functions over plain state objects
- Keep every module under the repo's existing single-responsibility split

## Architecture rules

These come from `PRODUCT.md` and are the easiest thing to break by accident:

- `engine.js` and `ai.js` must stay free of rendering and DOM concerns. The engine
  exposes plain state; the scene and HUD only ever reflect that state.
- CPU ranks must stay hidden until combat reveals them. A piece's rank is visible
  only when the unit belongs to the player or a reveal is running.
- A reveal is knowledge, not a permanent label. The engine's `revealed` flag
  records that a rank was exposed and stays set; `src/scene/reveal.js` holds the
  clock that decides whether the rank is on show right now, and the scene hides
  it again when the reveal runs out.
- The CPU keeps its own memory, and it grows with the game. `cpuMemory()` in
  `src/ai.js` decides what it holds on to: a hard CPU keeps every rank it has
  exposed, a medium one lets the odd piece slip, and an easy one loses track of
  the bombs and the Marshal that would matter most. A piece it watched die is a
  rank it cannot forget. What it remembers is what its strategy is played on.
- The scene must not hold game state. If the scene needs to know something, pass
  it in through `sync(state, ...)`.
- The scene owns the room: the floor, the walls and the table the board stands
  on are built in `src/scene/board.js`. The camera can be locked from the HUD,
  so the view cannot be knocked out of place while the player is reaching for
  a piece.
- The rail cards list every captured piece. A summary that stands in for the
  list only makes the player open the Report drawer to find out what they have
  already taken.
- Board surfaces are photographic and live in `src/assets` as CC0 images. Textures
  are loaded once at boot by `src/scene/assets.js`, so `createWorld` is async and
  `src/main.js` boots from an async `boot()`.
- Graphics that are drawn rather than photographed — soldier silhouettes, rank
  insignia, board numerals and the move markers — are drawn into 2D canvases at
  boot in `src/scene/textures.js`. The move arrow is the exception: it is built
  as geometry in `src/scene/arrow.js`, because a stretched picture squashes the
  head into a sliver on a long move.
- New photographic assets must be CC0 and must be listed in `src/assets/CREDITS.md`
  with their source. Do not commit assets with unclear licences.

## Testing instructions

- Unit tests: `npm test` (`node:test`, via `node --test`)
- There is no browser test suite yet. For UI changes, drive the dev server in a
  browser and check the interaction flow by hand: deploy → begin battle → select
  a piece → choose a destination → commit → CPU response → undo → new game.
- Add tests for every new rule in `test/engine.test.js` — the engine is the unit
  boundary and the existing suite covers deployment, combat and CPU decisions.
- Pure helpers that sit outside the engine get their own file —
  `test/reveal.test.js` covers the timed reveal ledger.
- `npm test` and `npm run check` must pass before opening a PR.

## PR & commit conventions

- Branch from `main`; never push to it directly
- Commit message: conventional commits (`feat:` / `fix:` / `docs:` / `refactor:`)
- Open a PR against `main` once the checks pass

## Security

- Never commit secrets. The game needs no credentials and makes no network calls
  at runtime — keep it that way.
- `node_modules/`, `dist/`, `artifacts/` and `.impeccable/` are ignored by git.
