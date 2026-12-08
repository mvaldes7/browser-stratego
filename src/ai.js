import { COLS, getLegalMoves, RANKS, resolveBattle, shuffle } from "./engine.js";

const STRENGTH = (rank) => (rank ? RANKS[rank].strength : null);

/* ------------------------------------------------------------ deployment -- */

const CPU_ZONE_ROWS = [0, 1, 2, 3];
const CPU_BACK_ROW = 0;
/** The two open columns that run down the middle of the board, between the lakes. */
const CENTRAL_COLUMNS = [4, 5];
/**
 * The front open row: the CPU's forward rank, sitting directly in front of
 * the lakes. No strategy puts the flag here, because no plan of play
 * survives a flag that is that easy to walk to.
 */
const FRONT_OPEN_ROW = 3;

/**
 * How each difficulty hides the flag.
 *
 * The rows a strategy may use, whether it keeps out of the open channel
 * down the middle, how strongly it prefers a corner, and what it sets
 * beside the flag to guard it.
 */
const FLAG_STRATEGIES = {
  easy: { rows: [0, 1, 2], avoidChannel: false, cornerWeight: 0, bombs: 0, marshal: false },
  medium: { rows: [0, 1], avoidChannel: true, cornerWeight: 0, bombs: 1, marshal: false },
  hard: { rows: [0], avoidChannel: true, cornerWeight: 3, bombs: 2, marshal: true },
};

/**
 * Flag squares for a strategy, safest first.
 *
 * The flag never moves, so wherever it sits is the square the player has to
 * find. The official advice is to keep it back and ring it with bombs, and
 * the open channel down the middle is the last place it should ever be:
 * that is the road a Scout takes.
 */
function flagSquares(strategy) {
  const squares = [];
  for (const row of strategy.rows) {
    if (row === FRONT_OPEN_ROW) continue;
    for (let col = 0; col < COLS; col += 1) {
      if (strategy.avoidChannel && CENTRAL_COLUMNS.includes(col)) continue;
      const corner = row === CPU_BACK_ROW && (col === 0 || col === COLS - 1);
      const weight = corner ? strategy.cornerWeight || 1 : 1;
      for (let i = 0; i < weight; i += 1) squares.push({ row, col });
    }
  }
  return squares;
}

/** Squares around the flag that a protector can sit on, best first. */
function protectorSquares(flagSquare) {
  const { row, col } = flagSquare;
  const inZone = (square) =>
    CPU_ZONE_ROWS.includes(square.row) && square.col >= 0 && square.col < COLS;
  return {
    adjacent: [
      { row: row + 1, col },
      { row, col: col - 1 },
      { row, col: col + 1 },
    ].filter(inZone),
    screen: [{ row: row + 2, col }].filter(inZone),
  };
}

/**
 * Place the CPU's flag and its protectors before the battle starts.
 *
 * The flag is the whole game, so each difficulty hides it according to its
 * own strategy. An Easy opponent drops it wherever it lands, a Medium one
 * tucks it into the back two rows behind a bomb, and a Hard one prefers a
 * corner and brings two bombs and the Marshal along to guard it. None of
 * them puts it in the front open row.
 */
export function deployCpuFormation(state, difficulty = "medium", random = Math.random) {
  const strategy = FLAG_STRATEGIES[difficulty] ?? FLAG_STRATEGIES.medium;
  const next = { ...state, units: state.units.map((unit) => ({ ...unit })) };
  const cpu = next.units.filter((unit) => unit.owner === "cpu");
  const flag = cpu.find((unit) => unit.rank === "flag");
  if (!flag) return next;

  const squares = flagSquares(strategy);
  const flagSquare = squares[Math.floor(random() * squares.length)];
  const { adjacent, screen } = protectorSquares(flagSquare);

  const bombs = cpu.filter((unit) => unit.rank === "bomb");
  const bombCount = strategy.bombs;
  const marshal = strategy.marshal ? cpu.find((unit) => unit.rank === "marshal") : null;

  const placed = new Map([[flag, flagSquare]]);
  adjacent.slice(0, bombCount).forEach((square, index) => placed.set(bombs[index], square));
  if (marshal) {
    const square = adjacent[bombCount] ?? screen[0] ?? null;
    if (square) placed.set(marshal, square);
  }

  const taken = new Set([...placed.values()].map((square) => `${square.row},${square.col}`));
  const freeSquares = shuffle(
    CPU_ZONE_ROWS.flatMap((row) => Array.from({ length: COLS }, (_, col) => ({ row, col }))).filter(
      (square) => !taken.has(`${square.row},${square.col}`),
    ),
    random,
  );

  const placedIds = new Set(placed.keys());
  const rest = shuffle(
    cpu.filter((unit) => !placedIds.has(unit)),
    random,
  );

  for (const [unit, square] of placed) {
    unit.row = square.row;
    unit.col = square.col;
  }
  rest.forEach((unit, index) => {
    unit.row = freeSquares[index].row;
    unit.col = freeSquares[index].col;
  });

  return next;
}

/* ------------------------------------------------------------- memory -- */

/**
 * How well the CPU holds on to what it has seen.
 *
 * `forget` is the share of the ranks it lets slip, and `fragile` lists the
 * ranks it is likelier to lose track of — the bombs and the Marshal, whose
 * loss would matter most.
 */
const MEMORY = {
  hard: { forget: 0, fragile: [] },
  medium: { forget: 0.15, fragile: ["bomb"] },
  easy: { forget: 0.5, fragile: ["bomb", "marshal"] },
};

/** How much likelier a fragile rank is to be forgotten. */
const FRAGILE_BIAS = 0.35;

/**
 * A stable number for a piece.
 *
 * The CPU forgets the same pieces every time it looks at them, rather than
 * remembering and unremembering them from turn to turn.
 */
function memoryHash(id) {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

/**
 * What the CPU remembers of the player's force.
 *
 * A rank exposed in combat is written down, but a CPU only holds on to it
 * as well as its difficulty allows. A hard one keeps every rank it has
 * seen and plays around what it knows; a medium one lets the occasional
 * piece slip; an easy one forgets badly, and often loses track of the bombs
 * and the Marshal that would matter most.
 *
 * A piece that died in front of the CPU was seen to die, so its rank is
 * never in doubt.
 */
export function cpuMemory(state, difficulty = "medium") {
  const rules = MEMORY[difficulty] ?? MEMORY.medium;
  const known = new Map();

  for (const unit of state.units) {
    if (unit.owner !== "player" || !unit.revealed) continue;
    const threshold =
      rules.forget + (rules.fragile.includes(unit.rank) ? FRAGILE_BIAS : 0);
    if (threshold > 0 && memoryHash(`${difficulty}:${unit.rank}:${unit.id}`) < threshold) continue;
    known.set(unit.id, unit.rank);
  }

  for (const casualty of state.casualties ?? []) {
    if (casualty.owner === "player" && casualty.capturedBy !== "player") {
      known.set(casualty.id, casualty.rank);
    }
  }

  return known;
}

/**
 * The easy CPU plays on instinct rather than on plan, but it is not blind.
 * It will not walk into a piece it remembers is stronger than its own, so
 * the better it remembers, the more often that saves it.
 */
function chooseEasy(options, random) {
  const safe = options.filter((option) => !wouldLose(option.unit.rank, option.targetRank));
  const pool = safe.length ? safe : options;
  return pool[Math.floor(random() * pool.length)];
}

/** Would this fight be lost, on the engine's own rules? */
function wouldLose(attackerRank, defenderRank) {
  if (!defenderRank) return false;
  return resolveBattle({ rank: attackerRank }, { rank: defenderRank }).winner === "defender";
}
function scoreMedium(option, random) {
  let score = random() * 1.8;
  const forward = option.row - option.unit.row;
  if (forward > 0) score += 1.5 + forward * 0.25;
  if (option.unit.rank === "scout") score += Math.min(Math.abs(forward), 4) * 0.12;
  if (option.targetRank === "flag") score += 24;
  else if (option.targetRank) {
    if (option.unit.rank === "miner" && option.targetRank === "bomb") score += 10;
    else if (option.unit.rank === "spy" && option.targetRank === "marshal") score += 10;
    else if (STRENGTH(option.unit.rank) > STRENGTH(option.targetRank)) score += 9;
    else if (STRENGTH(option.unit.rank) < STRENGTH(option.targetRank)) score -= 12;
  } else if (option.target) {
    score += 2.8;
  }
  if (option.unit.moved) score -= 0.2;
  return score;
}

function scoreHard(option, random) {
  let score = scoreMedium(option, random) * 1.2;
  const { unit, target, targetRank, row } = option;
  const advance = row - unit.row;
  if (targetRank && STRENGTH(unit.rank) < STRENGTH(targetRank)) score -= 24;
  if (targetRank && STRENGTH(unit.rank) > STRENGTH(targetRank)) score += 8;
  if (unit.rank === "marshal" && !targetRank && !target) score -= Math.max(advance, 0) * 0.45;
  if (unit.rank === "spy" && targetRank === "marshal") score += 16;
  if (unit.rank === "miner" && targetRank === "bomb") score += 14;
  if (unit.rank === "scout" && !target && advance > 0) score += 0.7;
  return score;
}

export function chooseCpuMove(state, difficulty = "medium", random = Math.random) {
  const cpuPieces = state.units.filter(
    (unit) => unit.owner === "cpu" && unit.rank !== "bomb" && unit.rank !== "flag",
  );
  const playerPieces = state.units.filter((unit) => unit.owner === "player");
  // What the CPU remembers of the player's ranks, which is what feeds its
  // choices. It is not the same as what the board has shown: a hard CPU keeps
  // everything it has seen, an easy one has already forgotten half of it.
  const memory = cpuMemory(state, difficulty);
  const options = [];

  for (const unit of cpuPieces) {
    for (const move of getLegalMoves(state, unit.id)) {
      const target = playerPieces.find((piece) => piece.row === move.row && piece.col === move.col);
      options.push({
        unit,
        target,
        row: move.row,
        col: move.col,
        targetRank: memory.get(target?.id) ?? null,
      });
    }
  }

  if (!options.length) return null;
  if (difficulty === "easy") {
    const choice = chooseEasy(options, random);
    return { unitId: choice.unit.id, row: choice.row, col: choice.col };
  }

  const scorer = difficulty === "hard" ? scoreHard : scoreMedium;
  const ranked = options.map((option) => ({ ...option, score: scorer(option, random) }));
  ranked.sort((a, b) => b.score - a.score);
  const best = ranked[0];
  const tied = ranked.filter((option) => best.score - option.score < 0.15);
  const choice = tied[Math.floor(random() * tied.length)];
  return { unitId: choice.unit.id, row: choice.row, col: choice.col };
}
