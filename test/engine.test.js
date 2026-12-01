import test from "node:test";
import assert from "node:assert/strict";
import {
  beginBattle,
  countRanks,
  createGame,
  getLegalMoves,
  getVisibleRank,
  isLake,
  movePiece,
  pieceAt,
  repositionUnit,
} from "../src/engine.js";
import { chooseCpuMove } from "../src/ai.js";

function fixture({ attackerRank = "captain", defenderRank = "scout", turn = "player" } = {}) {
  return {
    phase: "playing",
    turn,
    selectedId: null,
    units: [
      { id: "attacker", owner: turn, rank: attackerRank, row: turn === "player" ? 6 : 3, col: 0, revealed: false, moved: false },
      { id: "defender", owner: turn === "player" ? "cpu" : "player", rank: defenderRank, row: turn === "player" ? 5 : 4, col: 0, revealed: false, moved: false },
      { id: "player-flag", owner: "player", rank: "flag", row: 9, col: 9, revealed: false, moved: false },
      { id: "cpu-flag", owner: "cpu", rank: "flag", row: 0, col: 9, revealed: false, moved: false },
    ],
    log: [],
    moveNumber: 0,
    winner: null,
  };
}

test("each force deploys the complete standard 40-piece roster", () => {
  const game = createGame(() => 0.5);
  const player = game.units.filter((unit) => unit.owner === "player");
  const cpu = game.units.filter((unit) => unit.owner === "cpu");
  assert.equal(player.length, 40);
  assert.equal(cpu.length, 40);
  assert.deepEqual(countRanks(game), {
    marshal: 1, general: 1, colonel: 2, major: 3, captain: 4, lieutenant: 4,
    sergeant: 4, miner: 5, scout: 8, spy: 1, bomb: 6, flag: 1,
  });
  assert.ok(player.every((unit) => unit.row >= 6));
  assert.ok(cpu.every((unit) => unit.row <= 3));
});

test("CPU ranks remain invisible until they are revealed", () => {
  const hidden = { owner: "cpu", rank: "marshal", revealed: false };
  assert.equal(getVisibleRank(hidden), null);
  assert.equal(getVisibleRank({ ...hidden, revealed: true }), "marshal");
});

test("deployment movement stays in the player's zone and can swap units", () => {
  const game = createGame(() => 0.5);
  const pieces = game.units.filter((unit) => unit.owner === "player").slice(0, 2);
  const [first, second] = pieces;
  const moved = repositionUnit(game, first.id, second.row, second.col);
  assert.equal(pieceAt(moved, second.row, second.col).id, first.id);
  assert.equal(pieceAt(moved, first.row, first.col).id, second.id);
  assert.equal(repositionUnit(game, first.id, 5, 0), game);
});

test("lakes block movement and scouts travel along a clear line", () => {
  assert.equal(isLake(4, 2), true);
  const game = fixture({ attackerRank: "scout" });
  const moves = getLegalMoves(game, "attacker");
  assert.ok(moves.some((move) => move.row === 5 && move.col === 0));
  assert.ok(!moves.some((move) => move.row === 4 && move.col === 0));
  assert.ok(!moves.some((move) => move.row === 4 && move.col === 2));
});

test("combat honors rank, Miner/Bomb, Spy/Marshal, ties, and flag capture", () => {
  const wins = movePiece(fixture(), "attacker", 5, 0);
  assert.ok(wins.units.some((unit) => unit.id === "attacker"));
  assert.ok(!wins.units.some((unit) => unit.id === "defender"));
  assert.equal(wins.units.find((unit) => unit.id === "attacker").revealed, true);

  const minerWins = movePiece(fixture({ attackerRank: "miner", defenderRank: "bomb" }), "attacker", 5, 0);
  assert.ok(minerWins.units.some((unit) => unit.id === "attacker"));
  const spyWins = movePiece(fixture({ attackerRank: "spy", defenderRank: "marshal" }), "attacker", 5, 0);
  assert.ok(spyWins.units.some((unit) => unit.id === "attacker"));
  const tie = movePiece(fixture({ attackerRank: "captain", defenderRank: "captain" }), "attacker", 5, 0);
  assert.ok(!tie.units.some((unit) => unit.id === "attacker" || unit.id === "defender"));
  const captureState = fixture({ attackerRank: "scout", defenderRank: "flag" });
  captureState.units.find((unit) => unit.id === "defender").row = 5;
  const capture = movePiece(captureState, "attacker", 5, 0);
  assert.equal(capture.phase, "player-won");
  assert.equal(capture.winner, "player");
});

test("moves enforce turns and CPU only returns legal moves", () => {
  const game = fixture();
  assert.equal(movePiece(game, "defender", 4, 0), null);

  const cpuGame = {
    ...game,
    turn: "cpu",
    units: game.units.map((unit) => unit.id === "attacker"
      ? { ...unit, owner: "cpu", row: 3, col: 4 }
      : unit.id === "defender" ? { ...unit, owner: "player", row: 5, col: 4 } : unit),
  };
  const move = chooseCpuMove(cpuGame, () => 0.3);
  assert.ok(move);
  assert.ok(getLegalMoves(cpuGame, move.unitId).some(({ row, col }) => row === move.row && col === move.col));
});

test("CPU decisions never depend on an unrevealed enemy rank", () => {
  const base = fixture({ turn: "cpu", attackerRank: "captain", defenderRank: "bomb" });
  const cpu = base.units.find((unit) => unit.id === "attacker");
  cpu.owner = "cpu";
  cpu.row = 3;
  const enemy = base.units.find((unit) => unit.id === "defender");
  enemy.owner = "player";
  enemy.row = 4;
  enemy.revealed = false;
  const alternate = {
    ...base,
    units: base.units.map((unit) => unit.id === "defender" ? { ...unit, rank: "flag" } : { ...unit }),
  };

  for (const difficulty of ["easy", "medium", "hard"]) {
    assert.deepEqual(
      chooseCpuMove(base, difficulty, () => 0.4),
      chooseCpuMove(alternate, difficulty, () => 0.4),
    );
  }
});

test("deployment can transition exactly once into the battle", () => {
  const game = createGame();
  assert.equal(beginBattle(game).phase, "playing");
  assert.equal(beginBattle(beginBattle(game)).phase, "playing");
});
