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

## Next

Polish inside the scope that is already defined. None of this changes the rules.

- **Sound.** The game is silent. Add a small, original set of cues: piece set
  down, clash, flag captured, turn change. Keep it muteable and off by default
  until a volume control exists.
- **End of match.** Winning or losing currently only changes the status card.
  Give the match a proper ending: a result banner, the final capture tallies and
  a one-click rematch.
- **Onboarding.** The select → square → Move flow is not obvious on a first
  visit. Add a short first-run overlay, plus a "how to play" entry beside the
  field report drawer.
- **Keyboard play.** Everything is mouse-driven today. Arrow keys should drive a
  square cursor so a square can be selected, targeted and committed without a
  pointer.
- **Board and piece themes.** The materials are procedural, so a second board
  (different wood, stone and grass) is a parameter change rather than an art
  project.
- **Mobile pass.** The layout collapses at narrow widths and the camera D-pad is
  hidden below 680px, but the two-step move flow needs thumb-sized targets and a
  portrait layout.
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
  being laid until the target is chosen.
- **Art direction.** The current look is procedural and coherent, but hand-authored
  GLB pieces and scanned textures would raise the ceiling. That means adopting the
  asset pipeline, which is a real commitment.
- **Accounts and progression.** If a game history or a rank ladder is wanted, it
  needs an identity model and a backend — the opposite of the current
  zero-backend, fully local design.

## Constraints that hold across all of it

- The game stays playable offline with no credentials and no network calls.
- CPU ranks stay hidden until combat reveals them.
- Rules stay in the engine, separate from presentation and CPU decision-making.
- No binary art assets unless the asset pipeline is adopted deliberately.
