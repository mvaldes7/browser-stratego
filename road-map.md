# Road Map

Where this game is going, and why. Written against `PRODUCT.md`: a complete,
playable 3D Stratego in the browser, with hidden CPU ranks, legible rules and a
CPU opponent. Anything that does not serve those is out of scope.

## Where we are

The board is a real-time WebGL scene: a wooden board on a lamplit table, a grass
playing field, stone-rimmed pools and moulded plastic pieces that carry their
rank on the sloped front face. The interface floats over the scene as DOM: player
card and capture tray on the left, CPU card, captures and rank legend on the
right, status card, combat banner and camera D-pad along the bottom. Moves are
staged and confirmed with the **Move** button; the round button beside it undoes
the last move. Three CPU difficulties, no network, no binary art assets.

## Interface rework

Feedback from the first playtest pass. These are corrections and additions to
the interface, so they come before the polish work below.

- **Drop the camera D-pad.** The on-screen D-pad in the lower left duplicates
  what dragging the scene already does, and it costs a large piece of the
  playfield's lower-left corner. Remove the `.camera-pad` block from
  `index.html`, the `data-camera` handler in `src/main.js`, `nudgeCamera` in
  `src/scene/world.js`, and the matching rules in `src/style.css`. The masthead
  **Reset Camera** pill stays, because it covers the one thing dragging cannot.
  Orbit already handles touch, so the mobile pass needs no replacement control.
- **Commit a move the moment the destination is chosen.** The **Move** button is
  an extra click between picking a square and seeing the piece move. Today the
  flow is select → square → **Move**, with `pending` staging in `src/main.js`
  feeding `commitPendingMove`; the target flow is select → square → move.
  Two consequences to handle. The gold button then only has roles in the deploy
  phase (**Begin Battle**) and after the match (**New Campaign**), so decide
  whether it earns its place in the action cluster or should become a
  deployment-only control; and undo becomes the cluster's only button. The
  **Combat! … attacks…** banner must keep previewing the attack before the
  clash resolves, or removing the confirm step costs the legibility that
  `PRODUCT.md` asks for.
- **Mark where a piece moved from.** When a piece advances, leave a small
  arrow on the square it came from, pointing along the direction of travel.
  This matters more once moves commit on selection, because the board no
  longer waits for a confirmation step: the origin marker is what tells the
  player what just happened. Show it for the player's moves and the CPU's
  alike, leave it on the board until the next move replaces it, and stretch it
  across the whole path when a Scout travels more than one square. The scene
  already has most of what it needs — it is a small mesh laid on the field
  plane, faded out by the tween runner in `src/scene/anim.js`.
- **Make the captured tally mean something.** The rail cards show only bomb and
  flag counts, which is why it is hard to say what they are tracking. Make each
  card a plain count of the pieces that side has taken, and leave the per-piece
  breakdown to the Report drawer, which already shows it in full. The
  alternative is to delete the rail cards and let the drawer own captures
  entirely; that is simpler, but it loses the number a player wants at a glance.
- **Make the Rank Legend collapsible.** A twelve-row legend occupies a whole
  column of the right rail for information that the Report drawer's rules
  section and the pieces' own numerals mostly repeat. Collapse it by default
  behind a toggle in its header so it stays available without dominating the
  frame. Removing it outright is also on the table.
- **Constrain the camera's vertical travel.** The scene reads as too expansive
  around the board, mostly because the camera can swing close to overhead:
  `controls.minPolarAngle` is `0.18` in `src/scene/world.js`, which is 79.7°
  above the table, while the home pitch is 37.8° (`BOARD_PITCH`). Limit the
  vertical swing to about 45° in total, roughly 22.5° either side of the home
  pitch, which is a polar range of about `0.52` to `1.31`. Tighten the home
  framing too — `homeCamera` currently leaves a `margin` of `1.3` around the
  board, and pulling that in fills the frame with board instead of table.
- **Raise the texture quality.** Every surface is drawn into a 2D canvas at
  boot (`src/scene/textures.js`), and it reads as rough: the wood grain, the
  grass, the stone rim and the water all need more depth, higher resolution and
  properly authored normal and roughness maps. The piece decals are fine as
  they are. There are two routes. _Improve the procedural textures_ keeps the
  repository asset-free and costs only time in `textures.js`. _Adopt a CC0
  asset library_ gets photographic quality quickly but means committing binary
  files, which requires amending the asset rule in `AGENTS.md` deliberately.
  CC0 material is not brand material, so `PRODUCT.md` is not violated as long
  as nothing recognisable is imported.

  Libraries worth evaluating for 3D and online board game work, surveyed
  December 2026. Versions move quickly, so re-check any of them before
  committing to one.

  Rendering:

  - **Three.js** (MIT) — already the renderer here, and the largest ecosystem
    of the three by a wide margin. Keep it unless a specific feature turns out
    to be missing.
  - **Babylon.js** (Apache-2.0) — a full engine rather than a renderer: Havok
    physics, a node material editor, the Inspector, and the most advanced
    WebGPU path of the general-purpose engines.
  - **PlayCanvas** (MIT engine, hosted editor) — an open-source engine with a
    browser editor, so pieces and boards can be placed visually rather than in
    code. The editor is free for public projects.
  - **React Three Fiber** and **drei** (MIT) — a React renderer for Three.js
    and its helper library, if the HUD is ever rebuilt as components instead of
    hand-written DOM.

  Online and turn-based multiplayer:

  - **boardgame.io** (MIT) — the closest thing to a board-game-specific
    framework: turn-based state sync, a lobby and pluggable adapters, with no
    networking code of your own. The release cadence is slow — the last npm
    publish was 2022 — so treat it as something to learn from rather than a
    dependency to bet on.
  - **Colyseus** (MIT) — authoritative rooms, schema-driven delta state sync,
    matchmaking, and since 0.18 client-side prediction with lag compensation.
    The usual choice for turn-based multiplayer on a server you control.
  - **PartyKit** and **PartyServer** (MIT) — rooms on Cloudflare Durable
    Objects, one object per room with SQLite-backed state, deployed to the edge
    with no server fleet to run.
  - **Playroom** (SDK) — zero-backend joinable rooms and presence, the fastest
    route to a hosted game with no backend at all.
  - **Nakama** (Apache-2.0) — a full backend with realtime, matchmaking,
    leaderboards and chat, self-hostable. Only worth it once the game needs
    more than a match.
  - **Socket.IO** (MIT) and **PeerJS** (WebRTC) — the simple transport options,
    where the game logic and the peer connection are yours to write.

  Assets, if the procedural route is abandoned:

  - **Poly Haven** (CC0) — photographic HDRIs, PBR texture sets and photoscanned
    models, with a public API for pulling them at build time.
  - **ambientCG** (CC0) — CC0 PBR materials from 1K to 16K, HDRIs, decals and
    atlases. The strongest source for wood, stone and grass specifically.
  - **Kenney** (CC0) — game-ready asset packs: low-poly 3D kits, UI, audio and
    fonts, all in one consistent style.
  - **Poly Pizza** (CC0) — more than ten thousand free low-poly models for
    dressing the scene around the board.
  - **gltf-transform** (MIT) — the tool to convert and compress imported assets
    for the web, including KTX2/Basis texture compression.

## Next

Polish inside the scope that is already defined. None of this changes the rules.

- **Sound.** The game is silent. Add a small, original set of cues: piece set
  down, clash, flag captured, turn change. Keep it muteable and off by default
  until a volume control exists.
- **End of match.** Winning or losing currently only changes the status card.
  Give the match a proper ending: a result banner, the final capture tallies and
  a one-click rematch.
- **Onboarding.** Once a move commits on selection, the two-step flow explains
  itself and the onboarding problem changes shape. The remaining need is
  teaching the ranks and the deployment phase: a short first-run overlay, plus
  a "how to play" entry beside the field report drawer.
- **Keyboard play.** Everything is mouse-driven today. Arrow keys should drive a
  square cursor so a square can be selected, targeted and committed without a
  pointer.
- **Board and piece themes.** The materials are procedural, so a second board
  (different wood, stone and grass) is a parameter change rather than an art
  project — once the texture rework above has settled the quality bar.
- **Mobile pass.** The layout collapses at narrow widths, but a portrait layout
  and thumb-sized targets are still needed for a match to be playable on a
  phone.
- **CI.** No workflow runs on the repository. Add GitHub Actions that run
  `npm test`, `npm run check` and `npm run build` on every push and pull request.
- **Browser tests.** The interaction flow is only verified by hand. Playwright
  coverage for deploy → select → target → commit → undo would protect it.

## Later

Features that extend the game beyond a single CPU match.

- **Rule options.** Make the variations explicit rather than assumed: classic lake
  layouts and board sizes, whether a Scout may open the game, and Miner/Bomb
  edge cases. Each becomes a toggle rather than a fork.
- **Persistence.** Remember the player's formation and preferences across
  sessions so a return visit can go straight to the battle.
- **Move history.** Keep a readable history of orders and outcomes, and let a
  player step through it. The field report drawer is the natural home for it.
- **Stronger CPU.** The current opponent scores positions but does not plan
  multi-move sequences. Lookahead search and a small opening book would raise the
  ceiling on Hard.

## Undecided

`PRODUCT.md` explicitly leaves these open, and nothing should be built for them
until they are decided.

- **Multiplayer.** Options range from local pass-and-play to an online server
  with matchmaking. The cost and shape differ enormously, so no groundwork is
  being laid until the target is chosen. The libraries surveyed in the texture
  item above are the starting shortlist when that decision is made.
- **Art direction.** The current look is procedural and coherent, but hand-authored
  GLB pieces and scanned textures would raise the ceiling. That means adopting the
  asset pipeline, which is a real commitment. The texture rework above decides
  part of this question already: if CC0 assets are adopted, the piece and board
  art pipeline comes with them.
- **Accounts and progression.** If a game history or a rank ladder is wanted, it
  needs an identity model and a backend — the opposite of the current
  zero-backend, fully local design.

## Constraints that hold across all of it

- The game stays playable offline with no credentials and no network calls.
- CPU ranks stay hidden until combat reveals them.
- Rules stay in the engine, separate from presentation and CPU decision-making.
- No binary art assets unless the asset pipeline is adopted deliberately. The
  texture rework is the first candidate to exercise that clause.
