# Road Map

Where this game is going, and why. Written against `PRODUCT.md`: a complete,
playable 3D Stratego in the browser, with hidden CPU ranks, legible rules and a
CPU opponent. Anything that does not serve those is out of scope.

## Where we are

The board is a real-time WebGL scene: a wooden board on a lamplit table, a grass
playing field, stone-rimmed pools and moulded plastic pieces that carry their
rank on the sloped front face. The interface floats over the scene as DOM: player
card and capture tray on the left, CPU card, captures and rank legend on the
right, status card and combat banner along the bottom. A move commits the moment
its destination is clicked, and a small arrow is left on the square the piece
came from. The camera is dragged to orbit and scrolled to zoom, and its tilt is
limited so the board always fills the frame. Three CPU difficulties, each with
its own opening deployment, no network, and no network calls at runtime.

The board surfaces are now photographic rather than painted: real oak on the frame
and the table, a real lawn on the playing field, a real stone bank and pebbled bed
under the lakes, and a real ripple map scrolling across the water. The assets are
CC0 and live in `src/assets`, with every source recorded in `src/assets/CREDITS.md`.

## Next

Polish inside the scope that is already defined. None of this changes the rules.

- **Sound.** The game is silent. Add a small, original set of cues: piece set
  down, clash, flag captured, turn change. Keep it muteable and off by default
  until a volume control exists.
- **End of match.** Winning or losing currently only changes the status card.
  Give the match a proper ending: a result banner, the final capture tallies and
  a one-click rematch.
- **Onboarding.** A move now goes as soon as its square is clicked, so the flow
  explains itself and the onboarding problem changes shape. The remaining need
  is teaching the ranks and the deployment phase: a short first-run overlay,
  plus a "how to play" entry beside the field report drawer.
- **Keyboard play.** Everything is mouse-driven today. Arrow keys should drive a
  square cursor so a square can be selected and moved to without a pointer.
- **Board and piece themes.** The board now uses photographic CC0 materials, so a
  second board is a matter of swapping the files in `src/assets` and updating
  `CREDITS.md`. The pieces are still moulded geometry and are the next thing to
  take to that standard.
- **Mobile pass.** The layout collapses at narrow widths, but a portrait layout
  and thumb-sized targets are still needed for a match to be playable on a
  phone.
- **CI.** No workflow runs on the repository. Add GitHub Actions that run
  `npm test`, `npm run check` and `npm run build` on every push and pull request.
- **Browser tests.** The interaction flow is only verified by hand. Playwright
  coverage for deploy → select → move → undo would protect it.

## Later

Features that extend the game beyond a single CPU match.

- **Rule options.** Make the variations explicit rather than assumed: classic lake
  layouts and board sizes, whether a Scout may open the game, where the Flag may
  be placed, and Miner/Bomb edge cases. Each becomes a toggle rather than a fork.
- **Persistence.** Remember the player's formation and preferences across
  sessions so a return visit can go straight to the battle.
- **Move history.** Keep a readable history of orders and outcomes, and let a
  player step through it. The field report drawer is the natural home for it.
- **Stronger CPU.** The current opponent scores positions but does not plan
  multi-move sequences. Lookahead search and a small opening book would raise the
  ceiling on Hard.

## Assets and libraries

The asset pipeline has been adopted. The board surfaces are photographic CC0
images from Poly Haven and ambientCG, baked and compressed into `src/assets`, and
the water ripple comes from CraftPBR. Every source is listed in
`src/assets/CREDITS.md`. The pieces are still moulded geometry and are the next
thing to bring up to the same standard.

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

Assets:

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

## Undecided

`PRODUCT.md` explicitly leaves these open, and nothing should be built for them
until they are decided.

- **Multiplayer.** Options range from local pass-and-play to an online server
  with matchmaking. The cost and shape differ enormously, so no groundwork is
  being laid until the target is chosen. The libraries surveyed above are the
  starting shortlist when that decision is made.
- **Art direction.** The board now uses photographic CC0 materials, stands on a
  table in a room with a wooden floor, and the asset pipeline is adopted. The
  pieces are still moulded geometry; hand-authored GLB pieces would raise the
  ceiling further, and the assets section above is where that work would be
  tracked.
- **Accounts and progression.** If a game history or a rank ladder is wanted, it
  needs an identity model and a backend — the opposite of the current
  zero-backend, fully local design.

## Constraints that hold across all of it

- The game stays playable offline with no credentials and no network calls.
- CPU ranks stay hidden until combat reveals them, and a revealed rank is shown
  for a moment before it goes dark again.
- The CPU's memory grows with the game, and how well it holds on to what it
  has seen is what separates the difficulties.
- Rules stay in the engine, separate from presentation and CPU decision-making.
- New art assets must be CC0 and recorded in `src/assets/CREDITS.md`.
