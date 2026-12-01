import {
  beginBattle,
  createGame,
  getLegalMoves,
  movePiece,
  pieceAt,
  randomizeDeployment,
  repositionUnit,
  countRanks,
  RANKS,
  ROWS,
  COLS,
  isLake,
} from "./engine.js";
import { chooseCpuMove } from "./ai.js";
import { createHud } from "./hud.js";
import { createWorld } from "./scene/world.js";

const hud = createHud(document);
const sceneHost = document.querySelector("#scene");

const world = createWorld({
  container: sceneHost,
  rows: ROWS,
  cols: COLS,
  isLake,
});

hud.applyIcons(world.icons);
hud.renderLegend(world.icons);

let state = createGame();
let cpuThinking = false;
let cpuTimer;
let difficulty = "medium";
let pending = null;
const history = [];
let bannerTimer;

const primaryAction = document.querySelector("#primary-action");
const newGameButton = document.querySelector("#new-game");
const resetCameraButton = document.querySelector("#reset-camera");
const reportToggle = document.querySelector("#report-toggle");
const reportClose = document.querySelector("#report-close");
const undoButton = document.querySelector("#undo");
const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];
const cameraPadButtons = [...document.querySelectorAll("[data-camera]")];

function isGameOver() {
  return state.phase === "player-won" || state.phase === "cpu-won";
}

function selectedUnit() {
  return state.units.find((unit) => unit.id === state.selectedId) ?? null;
}

function legalMovesFor(unit) {
  if (!unit || state.phase !== "playing" || state.turn !== "player" || cpuThinking) return [];
  return getLegalMoves(state, unit.id);
}

function describe(unit) {
  if (!unit) return "Select a piece to inspect its rank.";
  return `Selected: your ${RANKS[unit.rank].name}.`;
}

function coordinateOf(row, col) {
  return `row ${row + 1}, column ${col + 1}`;
}

/** Short rank label shown in the HUD, e.g. "Spy (1)". */
function rankLabel(rank) {
  return `${RANKS[rank].name} (${RANKS[rank].short})`;
}

/* ------------------------------------------------------------- render -- */

function render() {
  const selected = selectedUnit();
  const legalMoves = legalMovesFor(selected);

  world.sync(state, { legalMoves, selectedId: state.selectedId, pending });

  hud.renderForce(state, countRanks(state));
  hud.renderCaptures(state);
  hud.renderLog(state);
  renderStatus(selected);
}

function renderStatus(selected) {
  if (state.phase === "deploy") {
    hud.setStatus(
      "Set Your Formation",
      selected
        ? `${describe(selected)} Choose a square in your four rows to redeploy it.`
        : "Select a piece, then a square in your four rows, to reposition it.",
      world.icons ? portraitFor("player") : null,
    );
    hud.setPrimary("Begin Battle", { enabled: true });
    hud.setUndo(false);
    return;
  }

  if (state.phase === "player-won") {
    hud.setStatus("Field Secured", "You found the flag. The opposing force is broken.", portraitFor("player"));
    hud.setPrimary("New Campaign", { enabled: true });
    hud.setUndo(history.length > 0);
    return;
  }

  if (state.phase === "cpu-won") {
    hud.setStatus("Field Lost", "Your flag has fallen or your force can no longer move.", portraitFor("cpu"));
    hud.setPrimary("New Campaign", { enabled: true });
    hud.setUndo(history.length > 0);
    return;
  }

  if (cpuThinking || state.turn === "cpu") {
    hud.setStatus(
      "Opposing Turn",
      "The computer is moving. Watch the front — any rank revealed in combat stays visible.",
      portraitFor("cpu"),
    );
    hud.setPrimary("Move", { enabled: false });
    hud.setUndo(false);
    return;
  }

  if (pending) {
    const target = coordinateOf(pending.row, pending.col);
    const defender = pieceAt(state, pending.row, pending.col);
    hud.setStatus(
      defender ? "Combat!" : "Ready to move",
      defender
        ? `Your ${rankLabel(selected.rank)} attacks ${target}. Press Move to commit.`
        : `Your ${rankLabel(selected.rank)} will advance to ${target}. Press Move to commit.`,
      portraitFor("player"),
    );
    hud.setPrimary("Move", { enabled: true, ready: true });
    hud.setUndo(false);
    return;
  }

  if (selected) {
    hud.setStatus(
      "Your Turn",
      `${describe(selected)} Choose a highlighted square.`,
      portraitFor("player"),
    );
    hud.setPrimary("Move", { enabled: false });
    hud.setUndo(history.length > 0);
    return;
  }

  hud.setStatus("Your Turn", "Select one of your pieces to see its legal moves.", portraitFor("player"));
  hud.setPrimary("Move", { enabled: false });
  hud.setUndo(history.length > 0);
}

function portraitFor(side) {
  if (!world.icons) return null;
  const canvas = side === "cpu" ? world.icons.soldierBlue : world.icons.soldierRed;
  return `url("${canvas.toDataURL()}")`;
}

/* ------------------------------------------------------------ banners -- */

function showBanner(title, copy, hold = 3200) {
  clearTimeout(bannerTimer);
  hud.setCombat(title, copy);
  bannerTimer = setTimeout(() => hud.setCombat(null), hold);
}

/* ------------------------------------------------------------- turns -- */

function selectUnit(unit) {
  state = { ...state, selectedId: unit?.id ?? null };
  pending = null;
  render();
}

function startNewCampaign() {
  clearTimeout(cpuTimer);
  clearTimeout(bannerTimer);
  cpuThinking = false;
  pending = null;
  history.length = 0;
  state = createGame();
  hud.setCombat(null);
  render();
}

function runCpuTurn() {
  if (state.phase !== "playing" || state.turn !== "cpu") return;
  const move = chooseCpuMove(state, difficulty);
  if (!move) {
    state = {
      ...state,
      phase: "player-won",
      winner: "player",
      log: ["The opposing force has no legal moves. You hold the field.", ...state.log],
    };
    cpuThinking = false;
    render();
    return;
  }

  const before = state;
  const attacker = before.units.find((unit) => unit.id === move.unitId);
  const defender = pieceAt(before, move.row, move.col);
  const next = movePiece(before, move.unitId, move.row, move.col);
  if (!next) {
    cpuThinking = false;
    render();
    return;
  }

  cpuThinking = false;

  if (attacker && defender) {
    const casualties = next.casualties.slice(before.casualties.length);
    const outcome =
      casualties.length >= 2 ? "draw"
      : casualties[0]?.id === defender.id ? "attacker"
      : "defender";
    state = next;
    revealCombatants(attacker, defender);
    world.clearMarkers();
    showBanner("Combat!", `The opposing ${rankLabel(attacker.rank)} attacks…`, 60000);
    hud.setStatus(
      "Combat!",
      `The opposing ${rankLabel(attacker.rank)} attacks ${coordinateOf(move.row, move.col)}.`,
      portraitFor("cpu"),
    );
    world.playCombat({ attacker, defender, outcome }).then(() => {
      showBanner("Combat!", next.log[0] ?? "", 3400);
      render();
    });
    return;
  }

  state = next;
  render();
}

function scheduleCpuTurn() {
  if (state.phase !== "playing" || state.turn !== "cpu") return;
  cpuThinking = true;
  render();
  cpuTimer = window.setTimeout(runCpuTurn, 560);
}

/* ------------------------------------------------------- move commit -- */

/** Push the freshly revealed ranks into the scene before the clash plays. */
function revealCombatants(...units) {
  for (const unit of units) {
    if (unit) world.refresh({ ...unit, revealed: true });
  }
}

/** Work out who won a clash from the casualties the engine recorded. */
function combatOutcome(casualties, defender) {
  if (casualties.length >= 2) return "draw";
  return casualties[0]?.id === defender.id ? "attacker" : "defender";
}

function commitPendingMove() {
  if (!pending || !state.selectedId || cpuThinking || isGameOver()) return;

  const unit = selectedUnit();
  const { row, col } = pending;
  const defender = pieceAt(state, row, col);
  const before = state;
  const next = movePiece(state, state.selectedId, row, col);
  if (!next) {
    pending = null;
    render();
    return;
  }

  history.push(before);
  state = next;
  pending = null;

  const attacker = before.units.find((candidate) => candidate.id === unit.id);
  const casualties = next.casualties.slice(before.casualties.length);

  if (defender && attacker) {
    const casualties = next.casualties.slice(before.casualties.length);
    const outcome = combatOutcome(casualties, defender);
    state = next;
    revealCombatants(attacker, defender);
    world.clearMarkers();
    showBanner("Combat!", `Your ${rankLabel(attacker.rank)} attacks…`, 60000);
    hud.setStatus(
      "Combat!",
      `Your ${rankLabel(attacker.rank)} attacks ${coordinateOf(row, col)}.`,
      portraitFor("player"),
    );
    world
      .playCombat({ attacker, defender, outcome })
      .then(() => {
        const summary = next.log[0] ?? "";
        showBanner("Combat!", summary, 3400);
        render();
        if (!isGameOver()) scheduleCpuTurn();
      });
    return;
  }

  showBanner("Move", next.log[0] ?? "Your piece advances.", 2000);
  render();
  if (!isGameOver()) scheduleCpuTurn();
}

function undoMove() {
  if (!history.length || cpuThinking) return;
  clearTimeout(bannerTimer);
  hud.setCombat(null);
  state = history.pop();
  pending = null;
  render();
}

/* ------------------------------------------------------------ input -- */

world.onSquareClick(({ row, col }) => {
  if (cpuThinking || isGameOver()) return;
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

  const selected = selectedUnit();
  if (selected) {
    const isLegal = legalMovesFor(selected).some((move) => move.row === row && move.col === col);
    if (isLegal) {
      pending = { row, col };
      const defender = pieceAt(state, row, col);
      if (defender) {
        showBanner(
          "Combat!",
          `Your ${rankLabel(selected.rank)} attacks…`,
          60000,
        );
      }
      render();
      return;
    }
  }

  if (clicked?.owner === "player") {
    selectUnit(clicked.id === state.selectedId ? null : clicked);
    return;
  }

  if (selected || pending) selectUnit(null);
});

primaryAction.addEventListener("click", () => {
  if (state.phase === "deploy") {
    state = beginBattle(state);
    pending = null;
    render();
    return;
  }
  if (isGameOver()) {
    startNewCampaign();
    return;
  }
  commitPendingMove();
});

undoButton.addEventListener("click", undoMove);
newGameButton.addEventListener("click", startNewCampaign);
resetCameraButton.addEventListener("click", () => world.resetCamera());

reportToggle.addEventListener("click", () => hud.toggleDrawer());
reportClose.addEventListener("click", () => hud.toggleDrawer(false));

difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => {
    difficulty = button.dataset.difficulty;
    difficultyButtons.forEach((option) => {
      option.setAttribute("aria-pressed", String(option === button));
    });
  });
});

cameraPadButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const direction = button.dataset.camera;
    if (direction === "reset") world.resetCamera();
    else world.nudgeCamera(direction);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    pending = null;
    selectUnit(null);
    return;
  }
  if (event.key === "Enter" && pending) {
    event.preventDefault();
    commitPendingMove();
  }
});

/* -------------------------------------------------------------- boot -- */

render();
world.start();
requestAnimationFrame(() => hud.hideLoading());

// Development-only handle for scripted playtests; stripped from production
// builds because Vite replaces `import.meta.env.DEV` with `false`.
if (import.meta.env?.DEV) {
  window.__stratego = {
    world,
    getState: () => state,
    getPending: () => pending,
    legalMovesFor: (id) => getLegalMoves(state, id),
  };
}
