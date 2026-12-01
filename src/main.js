import {
  beginBattle,
  createGame,
  getLegalMoves,
  movePiece,
  pieceAt,
  randomizeDeployment,
  repositionUnit,
} from "./engine.js";
import { chooseCpuMove } from "./ai.js";
import { describePiece, renderBoard, renderCaptures, renderForce, renderLegend } from "./render.js";

const board = document.querySelector("#game-board");
const primaryAction = document.querySelector("#primary-action");
const shuffleButton = document.querySelector("#shuffle-deployment");
const newGameButton = document.querySelector("#new-game");
const resetCameraButton = document.querySelector("#reset-camera");
const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];
const statusTitle = document.querySelector("#status-title");
const statusCopy = document.querySelector("#status-copy");
const turnIndicator = document.querySelector("#turn-indicator");
const phaseLabel = document.querySelector("#phase-label");
const selectionDetail = document.querySelector("#selection-detail");
const forceSummary = document.querySelector("#force-summary");
const forceCount = document.querySelector("#force-count");
const battleLog = document.querySelector("#battle-log");
const playerCaptures = document.querySelector("#player-captures");
const cpuCaptures = document.querySelector("#cpu-captures");
const rankLegend = document.querySelector("#rank-legend");

let state = createGame();
let cpuThinking = false;
let cpuTimer;
let difficulty = "medium";

function isGameOver() {
  return state.phase === "player-won" || state.phase === "cpu-won";
}

function renderStatus() {
  if (state.phase === "deploy") {
    phaseLabel.textContent = "DEPLOYMENT IN PROGRESS";
    turnIndicator.textContent = "SET YOUR FORMATION";
    turnIndicator.className = "turn-indicator turn-setup";
    statusTitle.textContent = "Arrange your force";
    statusCopy.textContent = "Your pieces are hidden from the opposing command. Select one, then choose another square in your four deployment rows to reposition it.";
    primaryAction.textContent = "Begin battle ↗";
    primaryAction.disabled = false;
    shuffleButton.hidden = false;
    selectionDetail.textContent = state.selectedId
      ? describePiece(state.units.find((unit) => unit.id === state.selectedId))
      : "Select a piece to inspect its rank.";
    return;
  }

  shuffleButton.hidden = true;
  if (state.phase === "player-won") {
    phaseLabel.textContent = "FIELD SECURED";
    turnIndicator.textContent = "VICTORY";
    turnIndicator.className = "turn-indicator turn-won";
    statusTitle.textContent = "You found the flag.";
    statusCopy.textContent = "The opposing force is broken. Start a new campaign to take the field again.";
  } else if (state.phase === "cpu-won") {
    phaseLabel.textContent = "FIELD LOST";
    turnIndicator.textContent = "DEFEAT";
    turnIndicator.className = "turn-indicator turn-lost";
    statusTitle.textContent = "The computer holds the field.";
    statusCopy.textContent = "Your flag has fallen or your force can no longer move. Begin a new campaign to try a different formation.";
  } else if (cpuThinking || state.turn === "cpu") {
    phaseLabel.textContent = "OPPOSING FORCE IN MOTION";
    turnIndicator.textContent = "COMPUTER'S TURN";
    turnIndicator.className = "turn-indicator turn-cpu";
    statusTitle.textContent = "The opposing force advances";
    statusCopy.textContent = "Watch the front. Any rank revealed in combat stays visible.";
  } else {
    phaseLabel.textContent = "BATTLE UNDERWAY";
    turnIndicator.textContent = "YOUR TURN";
    turnIndicator.className = "turn-indicator";
    statusTitle.textContent = state.selectedId ? "Choose a destination" : "The field is yours";
    statusCopy.textContent = state.selectedId
      ? "Move to a lit square or select another piece. An opposing piece means combat."
      : "Select one of your movable pieces to see its legal moves.";
  }
  primaryAction.textContent = isGameOver() ? "New campaign ↗" : "Battle in progress";
  primaryAction.disabled = !isGameOver();
  selectionDetail.textContent = state.selectedId
    ? describePiece(state.units.find((unit) => unit.id === state.selectedId))
    : "Select a piece to inspect its rank.";
}

function renderLog() {
  battleLog.replaceChildren();
  const entries = state.log.slice(0, 5);
  if (!entries.length) {
    const item = document.createElement("li");
    item.className = "log-empty";
    item.textContent = "No field reports yet.";
    battleLog.append(item);
    return;
  }
  entries.forEach((entry, index) => {
    const item = document.createElement("li");
    item.className = index === 0 ? "log-current" : "";
    item.textContent = entry;
    battleLog.append(item);
  });
}

function render() {
  const selected = state.units.find((unit) => unit.id === state.selectedId);
  const legalMoves = selected && state.phase === "playing" && state.turn === "player" && !cpuThinking
    ? getLegalMoves(state, selected.id)
    : [];
  renderBoard(board, state, legalMoves);
  forceCount.textContent = renderForce(forceSummary, state);
  renderCaptures(playerCaptures, cpuCaptures, state);
  renderLegend(rankLegend);
  renderLog();
  renderStatus();
}

function startNewCampaign() {
  clearTimeout(cpuTimer);
  cpuThinking = false;
  state = createGame();
  render();
}

function runCpuTurn() {
  if (state.phase !== "playing" || state.turn !== "cpu") return;
  const move = chooseCpuMove(state, difficulty);
  if (!move) {
    state = { ...state, phase: "player-won", winner: "player", log: ["The opposing force has no legal moves. You hold the field.", ...state.log] };
  } else {
    state = movePiece(state, move.unitId, move.row, move.col) ?? state;
  }
  cpuThinking = false;
  render();
}

function scheduleCpuTurn() {
  if (state.phase !== "playing" || state.turn !== "cpu") return;
  cpuThinking = true;
  render();
  cpuTimer = window.setTimeout(runCpuTurn, 520);
}

function selectUnit(unit) {
  state = { ...state, selectedId: unit?.id ?? null };
  render();
}

board.addEventListener("click", (event) => {
  const cell = event.target.closest("button[data-row][data-col]");
  if (!cell || cpuThinking || isGameOver()) return;
  const row = Number(cell.dataset.row);
  const col = Number(cell.dataset.col);
  const clicked = pieceAt(state, row, col);

  if (state.phase === "deploy") {
    if (state.selectedId) {
      state = repositionUnit(state, state.selectedId, row, col);
      if (state.selectedId) selectUnit(clicked?.owner === "player" ? clicked : null);
      else render();
    } else if (clicked?.owner === "player") {
      selectUnit(clicked);
    }
    return;
  }

  if (state.turn !== "player") return;
  if (state.selectedId && getLegalMoves(state, state.selectedId).some((move) => move.row === row && move.col === col)) {
    const next = movePiece(state, state.selectedId, row, col);
    if (!next) return;
    state = next;
    render();
    scheduleCpuTurn();
  } else if (clicked?.owner === "player") {
    selectUnit(clicked.id === state.selectedId ? null : clicked);
  } else if (state.selectedId) {
    state = { ...state, selectedId: null };
    render();
  }
});

primaryAction.addEventListener("click", () => {
  if (state.phase === "deploy") {
    state = beginBattle(state);
    render();
  } else if (isGameOver()) {
    startNewCampaign();
  }
});

shuffleButton.addEventListener("click", () => {
  state = randomizeDeployment(state);
  render();
});

newGameButton.addEventListener("click", startNewCampaign);

difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => {
    difficulty = button.dataset.difficulty;
    difficultyButtons.forEach((option) => {
      option.setAttribute("aria-pressed", String(option === button));
    });
  });
});

resetCameraButton.addEventListener("click", () => {
  const topDown = board.classList.toggle("board-topdown");
  resetCameraButton.setAttribute("aria-pressed", String(topDown));
  resetCameraButton.setAttribute("aria-label", topDown ? "Switch to angled view" : "Switch to overview view");
  resetCameraButton.querySelector("span").textContent = topDown ? "Angled view" : "Overview";
});

render();
