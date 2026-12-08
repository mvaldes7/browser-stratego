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
import { chooseCpuMove, cpuMemory, deployCpuFormation } from "../src/ai.js";

/** A small deterministic generator so deployment tests are reproducible. */
function seededRandom(seed) {
  // Mix the seed first: a bare linear congruential generator barely moves its
  // first output when the seed changes by one, which would make every
  // deployment look the same.
  let value = Math.imul(seed, 2654435761) >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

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

test("no CPU strategy puts the flag in the front open row", () => {
  for (const difficulty of ["easy", "medium", "hard"]) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const game = deployCpuFormation(createGame(seededRandom(seed)), difficulty, seededRandom(seed + 7));
      const flag = game.units.find((unit) => unit.owner === "cpu" && unit.rank === "flag");
      assert.notEqual(flag.row, 3, `${difficulty} seed ${seed} put the flag in the front open row`);
    }
  }
});

test("each difficulty hides the flag according to its own strategy", () => {
  const rows = { easy: [0, 1, 2], medium: [0, 1], hard: [0] };
  for (const difficulty of ["easy", "medium", "hard"]) {
    for (let seed = 1; seed <= 30; seed += 1) {
      const game = deployCpuFormation(createGame(seededRandom(seed)), difficulty, seededRandom(seed + 3));
      const flag = game.units.find((unit) => unit.owner === "cpu" && unit.rank === "flag");
      assert.ok(rows[difficulty].includes(flag.row), `${difficulty} put the flag on row ${flag.row}`);
      if (difficulty !== "easy") {
        assert.ok(![4, 5].includes(flag.col), `${difficulty} put the flag in the open channel`);
      }
    }
  }
});

test("a hard CPU guards its flag with two bombs and the Marshal", () => {
  const game = deployCpuFormation(createGame(seededRandom(3)), "hard", seededRandom(11));
  const cpu = game.units.filter((unit) => unit.owner === "cpu");
  const flag = cpu.find((unit) => unit.rank === "flag");
  const distance = (unit) => Math.abs(unit.row - flag.row) + Math.abs(unit.col - flag.col);
  const bombs = cpu.filter((unit) => unit.rank === "bomb");
  assert.ok(bombs.filter((unit) => distance(unit) === 1).length >= 2);
  assert.ok(distance(cpu.find((unit) => unit.rank === "marshal")) <= 2);
});

test("a medium CPU sets a bomb beside the flag", () => {
  const game = deployCpuFormation(createGame(seededRandom(4)), "medium", seededRandom(13));
  const cpu = game.units.filter((unit) => unit.owner === "cpu");
  const flag = cpu.find((unit) => unit.rank === "flag");
  const distance = (unit) => Math.abs(unit.row - flag.row) + Math.abs(unit.col - flag.col);
  const bombs = cpu.filter((unit) => unit.rank === "bomb" && distance(unit) === 1);
  assert.ok(bombs.length >= 1);
});

test("the easy CPU is not confined to the back row", () => {
  const rows = new Set();
  for (let seed = 1; seed <= 40; seed += 1) {
    const game = deployCpuFormation(createGame(seededRandom(seed)), "easy", seededRandom(seed + 5));
    const flag = game.units.find((unit) => unit.owner === "cpu" && unit.rank === "flag");
    rows.add(flag.row);
  }
  assert.ok(rows.has(2), "easy should hide the flag deeper than the back row sometimes");
  assert.ok(!rows.has(3), "easy must never hide the flag in the front open row");
});

test("CPU deployment fills the zone with one piece per square", () => {
  for (const difficulty of ["easy", "medium", "hard"]) {
    const game = deployCpuFormation(createGame(seededRandom(5)), difficulty, seededRandom(9));
    const cpu = game.units.filter((unit) => unit.owner === "cpu");
    assert.equal(cpu.length, 40);
    assert.equal(new Set(cpu.map((unit) => `${unit.row},${unit.col}`)).size, 40);
    assert.ok(cpu.every((unit) => unit.row >= 0 && unit.row <= 3));
    assert.ok(cpu.every((unit) => unit.col >= 0 && unit.col < 10));
  }
});

test("CPU deployment leaves the player's half of the board alone", () => {
  const game = deployCpuFormation(createGame(seededRandom(6)), "hard", seededRandom(17));
  const player = game.units.filter((unit) => unit.owner === "player");
  assert.equal(player.length, 40);
  assert.ok(player.every((unit) => unit.row >= 6));
  assert.equal(countRanks(game).flag, 1);
  assert.equal(countRanks(game).marshal, 1);
});

/**
 * A board where the CPU has fought a spread of the player's ranks and seen
 * them all: a Marshal, a handful of bombs and some ordinary pieces.
 */
function memoryFixture() {
  const seen = ["marshal", "bomb", "bomb", "bomb", "bomb", "bomb", "bomb", "captain", "scout", "sergeant"];
  const units = [
    { id: "cpu-scout", owner: "cpu", rank: "scout", row: 3, col: 0, revealed: false, moved: false },
    { id: "cpu-flag", owner: "cpu", rank: "flag", row: 0, col: 9, revealed: false, moved: false },
  ];
  seen.forEach((rank, index) => {
    units.push({
      id: `player-${index}`,
      owner: "player",
      rank,
      row: index === 0 ? 4 : 6,
      col: index === 0 ? 0 : index,
      revealed: true,
      moved: false,
    });
  });
  units.push({
    id: "player-unseen",
    owner: "player",
    rank: "marshal",
    row: 8,
    col: 8,
    revealed: false,
    moved: false,
  });
  return {
    phase: "playing",
    turn: "cpu",
    selectedId: null,
    units,
    casualties: [],
    log: [],
    moveNumber: 0,
    winner: null,
  };
}

test("the CPU remembers what it has seen, as well as its difficulty allows", () => {
  const state = memoryFixture();
  const hard = cpuMemory(state, "hard");
  const medium = cpuMemory(state, "medium");
  const easy = cpuMemory(state, "easy");

  // A hard CPU keeps every rank it has seen.
  assert.equal(hard.size, 10);
  assert.equal(hard.get("player-0"), "marshal");

  // A weaker one lets the bombs slip, and the more it forgets the smaller
  // its memory gets.
  assert.ok(medium.size < hard.size);
  assert.ok(easy.size < hard.size);
  for (const [id, rank] of hard) {
    if (rank !== "bomb") continue;
    assert.equal(medium.has(id), false, "a medium CPU should let a bomb slip");
    assert.equal(easy.has(id), false, "an easy CPU should let a bomb slip");
  }
});

test("the CPU never remembers a rank it has not seen", () => {
  const state = memoryFixture();
  for (const difficulty of ["easy", "medium", "hard"]) {
    assert.equal(cpuMemory(state, difficulty).has("player-unseen"), false);
  }
});

test("a piece the CPU watched die is a rank it cannot forget", () => {
  const state = memoryFixture();
  state.casualties = [
    { id: "player-dead", owner: "player", rank: "marshal", capturedBy: "cpu", revealed: true },
  ];
  for (const difficulty of ["easy", "medium", "hard"]) {
    assert.equal(cpuMemory(state, difficulty).get("player-dead"), "marshal");
  }
});

test("a CPU that remembers a strong piece plays around it", () => {
  const state = memoryFixture();
  // The player's Marshal stands next to the CPU's scout, and the CPU has
  // seen what it is.
  const hard = chooseCpuMove(state, "hard", () => 0.5);
  const easy = chooseCpuMove(state, "easy", () => 0.5);
  assert.notEqual(hard.row, 4, "a hard CPU should not send a scout into a known Marshal");
  assert.notEqual(easy.row, 4, "an easy CPU should not walk into a piece it remembers");
});
