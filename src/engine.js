export const ROWS = 10;
export const COLS = 10;

/**
 * How long a rank stays on the board after a combat reveals it, in
 * milliseconds.
 *
 * A revealed piece is shown so the clash can be read, then goes back to
 * being an unknown shape. A piece that was captured keeps its rank in the
 * capture tray, so the information is not lost, only hidden.
 */
export const REVEAL_DURATION = 2800;

export const RANKS = {
  marshal: { key: "marshal", name: "Marshal", short: "10", strength: 10, count: 1 },
  general: { key: "general", name: "General", short: "9", strength: 9, count: 1 },
  colonel: { key: "colonel", name: "Colonel", short: "8", strength: 8, count: 2 },
  major: { key: "major", name: "Major", short: "7", strength: 7, count: 3 },
  captain: { key: "captain", name: "Captain", short: "6", strength: 6, count: 4 },
  lieutenant: { key: "lieutenant", name: "Lieutenant", short: "5", strength: 5, count: 4 },
  sergeant: { key: "sergeant", name: "Sergeant", short: "4", strength: 4, count: 4 },
  miner: { key: "miner", name: "Miner", short: "3", strength: 3, count: 5 },
  scout: { key: "scout", name: "Scout", short: "2", strength: 2, count: 8 },
  spy: { key: "spy", name: "Spy", short: "1", strength: 1, count: 1 },
  bomb: { key: "bomb", name: "Bomb", short: "B", strength: -1, count: 6 },
  flag: { key: "flag", name: "Flag", short: "F", strength: 0, count: 1 },
};

const LAKES = new Set(["4,2", "4,3", "4,6", "4,7", "5,2", "5,3", "5,6", "5,7"]);
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RANK_DECK = Object.values(RANKS).flatMap(({ key, count }) => Array(count).fill(key));

export function isLake(row, col) {
  return LAKES.has(`${row},${col}`);
}

export function shuffle(items, random = Math.random) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function createSide(owner, rows, ranks, firstId, random) {
  const positions = shuffle(
    rows.flatMap((row) => Array.from({ length: COLS }, (_, col) => ({ row, col }))),
    random,
  );
  return positions.map(({ row, col }, index) => ({
    id: `${owner}-${firstId + index}`,
    owner,
    rank: ranks[index],
    row,
    col,
    revealed: false,
    moved: false,
  }));
}

export function createGame(random = Math.random) {
  let serial = 0;
  const makeSide = (owner, rows) => {
    const ranks = shuffle(RANK_DECK, random);
    const pieces = createSide(owner, rows, ranks, serial, random);
    serial += pieces.length;
    return pieces;
  };
  return {
    phase: "deploy",
    turn: "player",
    selectedId: null,
    units: [...makeSide("cpu", [0, 1, 2, 3]), ...makeSide("player", [6, 7, 8, 9])],
    casualties: [],
    log: ["Choose your formation, then begin the battle."],
    moveNumber: 0,
    winner: null,
  };
}

export function pieceAt(state, row, col) {
  return state.units.find((unit) => unit.row === row && unit.col === col) ?? null;
}

export function getVisibleRank(unit, viewer = "player") {
  if (!unit) return null;
  return unit.owner === viewer || unit.revealed ? unit.rank : null;
}

export function countRanks(state, owner = "player") {
  const counts = Object.fromEntries(Object.keys(RANKS).map((key) => [key, 0]));
  for (const unit of state.units) {
    if (unit.owner === owner) counts[unit.rank] += 1;
  }
  return counts;
}

function canMove(unit) {
  return unit.rank !== "bomb" && unit.rank !== "flag";
}

export function getLegalMoves(state, unitId) {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (!unit || state.phase !== "playing" || !canMove(unit)) return [];

  const moves = [];
  for (const [rowStep, colStep] of DIRECTIONS) {
    const distance = unit.rank === "scout" ? ROWS : 1;
    for (let step = 1; step <= distance; step += 1) {
      const row = unit.row + rowStep * step;
      const col = unit.col + colStep * step;
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS || isLake(row, col)) break;
      const occupant = pieceAt(state, row, col);
      if (occupant?.owner === unit.owner) break;
      moves.push({ row, col });
      if (occupant) break;
    }
  }
  return moves;
}

function copyState(state) {
  return {
    ...state,
    units: state.units.map((unit) => ({ ...unit })),
    casualties: [...(state.casualties ?? [])],
    log: [...state.log],
  };
}

function determineWinner(state, owner) {
  const hasMoves = state.units.some(
    (unit) => unit.owner === owner && getLegalMoves(state, unit.id).length > 0,
  );
  if (!hasMoves) {
    state.winner = owner === "player" ? "cpu" : "player";
    state.phase = `${state.winner}-won`;
    state.log.unshift(owner === "player"
      ? "Your force has no legal moves. The computer holds the field."
      : "The opposing force has no legal moves. You hold the field.");
  }
}

export function beginBattle(state) {
  if (state.phase !== "deploy") return state;
  const next = copyState(state);
  next.phase = "playing";
  next.turn = "player";
  next.selectedId = null;
  next.log.unshift("Battle begins. Find the opposing flag.");
  return next;
}

export function randomizeDeployment(state, random = Math.random) {
  if (state.phase !== "deploy") return state;
  const next = copyState(state);
  const playerUnits = next.units.filter((unit) => unit.owner === "player");
  const positions = shuffle(
    [6, 7, 8, 9].flatMap((row) => Array.from({ length: COLS }, (_, col) => ({ row, col }))),
    random,
  );
  playerUnits.forEach((unit, index) => {
    unit.row = positions[index].row;
    unit.col = positions[index].col;
  });
  next.selectedId = null;
  next.log.unshift("Your deployment has been randomized.");
  return next;
}

export function repositionUnit(state, unitId, row, col) {
  if (state.phase !== "deploy" || row < 6 || row > 9 || col < 0 || col > 9) return state;
  const next = copyState(state);
  const unit = next.units.find((candidate) => candidate.id === unitId);
  if (!unit || unit.owner !== "player") return state;
  const target = next.units.find((candidate) => candidate.row === row && candidate.col === col);
  if (target && target.owner !== "player") return state;
  if (target === unit) {
    next.selectedId = null;
    return next;
  }
  if (target) {
    target.row = unit.row;
    target.col = unit.col;
  }
  unit.row = row;
  unit.col = col;
  next.selectedId = null;
  return next;
}

/**
 * Who wins a fight between two ranks.
 *
 * The AI asks the engine this rather than working it out for itself, so the
 * CPU and the rules always agree about bombs, miners and spies.
 */
export function resolveBattle(attacker, defender) {
  if (defender.rank === "flag") return { winner: "attacker", flagCaptured: true };
  if (defender.rank === "bomb") {
    return { winner: attacker.rank === "miner" ? "attacker" : "defender", flagCaptured: false };
  }
  if (attacker.rank === "spy" && defender.rank === "marshal") {
    return { winner: "attacker", flagCaptured: false };
  }
  const attackerStrength = RANKS[attacker.rank].strength;
  const defenderStrength = RANKS[defender.rank].strength;
  if (attackerStrength === defenderStrength) return { winner: "draw", flagCaptured: false };
  return {
    winner: attackerStrength > defenderStrength ? "attacker" : "defender",
    flagCaptured: false,
  };
}

function battleMessage(attacker, defender, outcome) {
  const attackerName = RANKS[attacker.rank].name;
  const defenderName = RANKS[defender.rank].name;
  const actor = attacker.owner === "player" ? "Your" : "The opposing";
  const target = defender.owner === "player" ? "your" : "opposing";
  if (outcome.flagCaptured) return `${actor} ${attackerName} captures the ${target} Flag.`;
  if (outcome.winner === "draw") return `${attackerName} and ${defenderName} eliminate each other.`;
  return outcome.winner === "attacker"
    ? `${actor} ${attackerName} defeats the ${target} ${defenderName}.`
    : `${target[0].toUpperCase()}${target.slice(1)} ${defenderName} defeats ${attacker.owner === "player" ? "your" : "the opposing"} ${attackerName}.`;
}

export function movePiece(state, unitId, row, col) {
  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (!unit || state.turn !== unit.owner) return null;
  const legal = getLegalMoves(state, unitId).some((move) => move.row === row && move.col === col);
  if (!legal) return null;

  const next = copyState(state);
  const attacker = next.units.find((candidate) => candidate.id === unitId);
  const defender = next.units.find((candidate) => candidate.row === row && candidate.col === col);
  attacker.row = row;
  attacker.col = col;
  attacker.moved = true;
  next.moveNumber += 1;
  next.selectedId = null;

  if (defender) {
    attacker.revealed = true;
    defender.revealed = true;
    const outcome = resolveBattle(attacker, defender);
    next.log.unshift(battleMessage(attacker, defender, outcome));
    if (outcome.flagCaptured) {
      next.casualties.push({ ...defender, capturedBy: attacker.owner });
      next.units = next.units.filter((candidate) => candidate.id !== defender.id);
      next.winner = attacker.owner;
      next.phase = `${attacker.owner}-won`;
      return next;
    }
    if (outcome.winner === "attacker") {
      next.casualties.push({ ...defender, capturedBy: attacker.owner });
      next.units = next.units.filter((candidate) => candidate.id !== defender.id);
    } else if (outcome.winner === "defender") {
      next.casualties.push({ ...attacker, capturedBy: defender.owner });
      next.units = next.units.filter((candidate) => candidate.id !== attacker.id);
    } else {
      next.casualties.push(
        { ...attacker, capturedBy: "both" },
        { ...defender, capturedBy: "both" },
      );
      next.units = next.units.filter(
        (candidate) => candidate.id !== attacker.id && candidate.id !== defender.id,
      );
    }
  } else {
    next.log.unshift(unit.owner === "player" ? "Your piece advances." : "An opposing piece advances.");
  }

  next.turn = unit.owner === "player" ? "cpu" : "player";
  determineWinner(next, next.turn);
  return next;
}
