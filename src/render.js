import { COLS, getVisibleRank, isLake, pieceAt, RANKS, ROWS, countRanks } from "./engine.js";

const COLUMNS = "ABCDEFGHIJ";
const RANK_ORDER = Object.keys(RANKS);

function coordinate(row, col) {
  return `${COLUMNS[col]}${row + 1}`;
}

function createPiece(unit) {
  const rank = getVisibleRank(unit);
  const piece = document.createElement("span");
  piece.className = `piece piece-${unit.owner}${unit.revealed ? " piece-revealed" : ""}${unit.moved ? " piece-moved" : ""}`;
  const mark = document.createElement("span");
  mark.className = "piece-mark";
  if (rank) {
    piece.classList.add(`rank-${rank}`);
    mark.textContent = rank === "bomb" ? "✹" : rank === "flag" ? "⚑" : RANKS[rank].short;
    piece.setAttribute("aria-label", `${unit.owner === "player" ? "Your" : "Revealed opposing"} ${RANKS[rank].name}`);
    piece.title = `${unit.owner === "player" ? "Your" : "Opposing"} ${RANKS[rank].name}`;
  } else {
    mark.textContent = "✦";
    piece.setAttribute("aria-label", "Unrevealed opposing piece");
    piece.title = "Unrevealed opposing piece";
  }
  piece.append(mark);
  if (unit.moved) {
    const marker = document.createElement("span");
    marker.className = "piece-moved-marker";
    marker.setAttribute("aria-hidden", "true");
    piece.append(marker);
  }
  return piece;
}

export function renderBoard(root, state, legalMoves = []) {
  const legal = new Set(legalMoves.map(({ row, col }) => `${row},${col}`));
  const cells = document.createDocumentFragment();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const unit = pieceAt(state, row, col);
      const cell = document.createElement("button");
      const isSelected = unit?.id === state.selectedId;
      const isLegal = legal.has(`${row},${col}`);
      const lake = isLake(row, col);
      const lakeCorner = lake ? ` lake-${row === 4 ? "north" : "south"}-${col === 2 || col === 6 ? "west" : "east"}` : "";
      cell.type = "button";
      cell.className = `square ${(row + col) % 2 ? "square-dark" : "square-light"}${lake ? " square-lake" : ""}${lakeCorner}${isSelected ? " square-selected" : ""}${isLegal ? " square-legal" : ""}${isLegal && unit ? " square-target" : ""}`;
      cell.dataset.row = String(row);
      cell.dataset.col = String(col);
      let label = `Square ${coordinate(row, col)}`;
      if (lake) label += ", impassable shoal";
      if (unit) {
        const rank = getVisibleRank(unit);
        label += rank
          ? `, ${unit.owner === "player" ? "your" : "revealed opposing"} ${RANKS[rank].name}`
          : ", unrevealed opposing piece";
      }
      if (isSelected) label += ", selected";
      if (isLegal) label += unit ? ", legal attack" : ", legal move";
      cell.setAttribute("aria-label", label);
      cell.setAttribute("aria-pressed", String(isSelected));
      if (unit) cell.append(createPiece(unit));
      if (row === 0) {
        const coordinateTag = document.createElement("span");
        coordinateTag.className = "coordinate coordinate-column";
        coordinateTag.setAttribute("aria-hidden", "true");
        coordinateTag.textContent = COLUMNS[col];
        cell.append(coordinateTag);
      }
      if (col === 0) {
        const coordinateTag = document.createElement("span");
        coordinateTag.className = "coordinate coordinate-row";
        coordinateTag.setAttribute("aria-hidden", "true");
        coordinateTag.textContent = String(row + 1);
        cell.append(coordinateTag);
      }
      cells.append(cell);
    }
  }
  root.replaceChildren(cells);
}

export function renderForce(root, state) {
  const counts = countRanks(state);
  root.replaceChildren();
  for (const key of RANK_ORDER) {
    const rank = RANKS[key];
    const count = counts[key];
    if (!count) continue;
    const item = document.createElement("span");
    item.className = "force-item";
    const label = document.createElement("span");
    label.className = "force-rank";
    label.textContent = rank.short;
    const quantity = document.createElement("span");
    quantity.className = "force-quantity";
    quantity.textContent = `×${count}`;
    item.append(label, quantity);
    item.title = `${rank.name}: ${count} remaining`;
    root.append(item);
  }
  const remaining = state.units.filter((unit) => unit.owner === "player").length;
  return `${remaining} ${remaining === 1 ? "PIECE" : "PIECES"}`;
}

export function renderCaptures(playerRoot, cpuRoot, state) {
  const teams = [
    { owner: "cpu", root: playerRoot },
    { owner: "player", root: cpuRoot },
  ];
  for (const { owner, root } of teams) {
    const pieces = (state.casualties ?? []).filter((unit) => unit.owner === owner);
    root.replaceChildren();
    if (!pieces.length) {
      const empty = document.createElement("span");
      empty.className = "capture-empty";
      empty.textContent = "—";
      root.append(empty);
      continue;
    }
    for (const unit of pieces.slice(-12)) {
      const mark = document.createElement("span");
      mark.className = `capture-piece capture-piece-${owner}`;
      mark.textContent = RANKS[unit.rank].short;
      mark.title = `${RANKS[unit.rank].name} removed in combat`;
      mark.setAttribute("aria-label", `${RANKS[unit.rank].name}, captured`);
      root.append(mark);
    }
  }
}

export function renderLegend(root) {
  root.replaceChildren();
  for (const key of RANK_ORDER) {
    const rank = RANKS[key];
    const row = document.createElement("div");
    row.className = "legend-item";
    const insignia = document.createElement("span");
    insignia.className = `legend-insignia rank-${rank.key}`;
    insignia.textContent = rank.short;
    const name = document.createElement("span");
    name.className = "legend-name";
    name.textContent = rank.name;
    const strength = document.createElement("span");
    strength.className = "legend-strength";
    strength.textContent = rank.key === "bomb" ? "B" : rank.key === "flag" ? "F" : String(rank.strength);
    row.append(insignia, name, strength);
    root.append(row);
  }
}

export function describePiece(unit) {
  const rank = getVisibleRank(unit);
  return rank ? `Selected: your ${RANKS[rank].name}.` : "Select one of your pieces.";
}
