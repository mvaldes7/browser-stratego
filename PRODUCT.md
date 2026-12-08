# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Players who want to start a browser-based game of Stratego and play against a computer opponent.

## Product Purpose

Provide a complete, playable 3D Stratego game in the browser. Success means a player can deploy pieces, take turns, resolve battles, and reach a win or loss.

## Positioning

The product presents Stratego as a playable 3D tabletop experience, with CPU piece ranks kept hidden from the player. The board stands on a table in a room with a wooden floor.

## Operating Context

Players use the game in a desktop or mobile browser, primarily to play a self-contained match against the CPU.

## Capabilities and Constraints

- Implement the rules engine, CPU opponent, 3D rendering, and user interface as distinct concerns.
- CPU ranks must remain hidden until game rules reveal them through combat. A
  revealed rank is shown for a couple of seconds and then hidden again.
- How much the CPU remembers of what it has seen depends on how hard it is
  playing: a hard CPU keeps every rank it has exposed, while an easy one
  forgets pieces such as the bombs and the Marshal.
- Other rule variants and multiplayer are undecided.
- The game must run offline with no credentials and no runtime network calls. Art assets are CC0 and committed to the repository with their sources recorded.

## Evidence on Hand

The supplied project brief is the only product source. No external brand assets or product claims were provided.

## Product Principles

- Make a full match playable from setup through victory.
- Keep hidden information hidden until the game reveals it.
- A reveal is a moment, not a state: an exposed rank is shown long enough to
  read, then the piece goes back to being an unknown shape.
- Make legal actions, turn ownership, and combat outcomes legible.
- Keep game rules independent from presentation and CPU decision-making.
