import { getLegalMoves, RANKS } from "./engine.js";

const STRENGTH = (rank) => (rank ? RANKS[rank].strength : null);

function chooseEasy(options, random) {
  return options[Math.floor(random() * options.length)];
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
  const options = [];

  for (const unit of cpuPieces) {
    for (const move of getLegalMoves(state, unit.id)) {
      const target = playerPieces.find((piece) => piece.row === move.row && piece.col === move.col);
      options.push({
        unit,
        target,
        row: move.row,
        col: move.col,
        targetRank: target?.revealed ? target.rank : null,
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
