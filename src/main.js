import {
  beginBattle,
  createGame,
  getLegalMoves,
  movePiece,
  pieceAt,
  repositionUnit,
  countRanks,
  RANKS,
  ROWS,
  COLS,
  isLake,
} from "./engine.js";
import { chooseCpuMove, deployCpuFormation } from "./ai.js";
import { createHud } from "./hud.js";
import { createWorld } from "./scene/world.js";

const hud = createHud(document);
const sceneHost = document.querySelector("#scene");

// The world is built once the photographic board textures have finished
// downloading, so `world` stays null until the boot sequence below fills it.
let world = null;

let difficulty = "medium";
let state = deployCpuFormation(createGame(), difficulty);
let cpuThinking = false;
let cpuTimer;
const history = [];
let bannerTimer;

const primaryAction = document.querySelector("#primary-action");
const newGameButton = document.querySelector("#new-game");
const resetCameraButton = document.querySelector("#reset-camera");
const lockCameraButton = document.querySelector("#lock-camera");
const reportToggle = document.querySelector("#report-toggle");
const reportClose = document.querySelector("#report-close");
const legendToggle = document.querySelector("#legend-toggle");
const undoButton = document.querySelector("#undo");
const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];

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

  world.sync(state, { legalMoves, selectedId: state.selectedId });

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
    hud.setPrimary("Begin Battle", { enabled: true, visible: true });
    hud.setUndo(false);
    return;
  }

  if (state.phase === "player-won") {
    hud.setStatus("Field Secured", "You found the flag. The opposing force is broken.", portraitFor("player"));
    hud.setPrimary("New Campaign", { enabled: true, visible: true });
    hud.setUndo(history.length > 0);
    return;
  }

  if (state.phase === "cpu-won") {
    hud.setStatus("Field Lost", "Your flag has fallen or your force can no longer move.", portraitFor("cpu"));
    hud.setPrimary("New Campaign", { enabled: true, visible: true });
    hud.setUndo(history.length > 0);
    return;
  }

  if (cpuThinking || state.turn === "cpu") {
    hud.setStatus(
      "Opposing Turn",
      "The computer is moving. Watch the front — a rank exposed in combat is shown for a moment, then hidden again.",
      portraitFor("cpu"),
    );
    hud.setPrimary("", { visible: false });
    hud.setUndo(false);
    return;
  }

  if (selected) {
    hud.setStatus(
      "Your Turn",
      `${describe(selected)} Choose a highlighted square — the move goes as soon as you click it.`,
      portraitFor("player"),
    );
    hud.setPrimary("", { visible: false });
    hud.setUndo(history.length > 0);
    return;
  }

  hud.setStatus("Your Turn", "Select one of your pieces to see its legal moves.", portraitFor("player"));
  hud.setPrimary("", { visible: false });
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
  render();
}

function startNewCampaign() {
  clearTimeout(cpuTimer);
  clearTimeout(bannerTimer);
  cpuThinking = false;
  history.length = 0;
  state = deployCpuFormation(createGame(), difficulty);
  hud.setCombat(null);
  world.clearMoveOrigin();
  world.clearReveals();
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

  if (attacker) world.showMoveOrigin(attacker.row, attacker.col, move.row, move.col);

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

/**
 * Put the freshly revealed ranks on show for a moment.
 *
 * Combat exposes both ranks so the clash can be read. The board then hides
 * them again, so the information has to be shown rather than merely recorded.
 */
function revealCombatants(...units) {
  for (const unit of units) {
    if (unit) world.refresh({ ...unit, revealed: true }, { reveal: true });
  }
}

/** Work out who won a clash from the casualties the engine recorded. */
function combatOutcome(casualties, defender) {
  if (casualties.length >= 2) return "draw";
  return casualties[0]?.id === defender.id ? "attacker" : "defender";
}

/**
 * Move a piece and deal with whatever happens on the square it lands on.
 *
 * There is no confirmation step: choosing a destination is choosing the
 * move. The combat banner still names the attack as the clash resolves, so
 * the outcome stays legible without a second click.
 */
function commitMove(unitId, row, col) {
  if (!unitId || cpuThinking || isGameOver()) return;

  const unit = state.units.find((candidate) => candidate.id === unitId);
  if (!unit) return;

  const defender = pieceAt(state, row, col);
  const before = state;
  const next = movePiece(state, unitId, row, col);
  if (!next) {
    render();
    return;
  }

  history.push(before);
  state = next;

  const attacker = before.units.find((candidate) => candidate.id === unitId);
  if (attacker) world.showMoveOrigin(attacker.row, attacker.col, row, col);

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
  world.clearMoveOrigin();
  render();
}

/* ------------------------------------------------------------ input -- */

function bindBoardInput() {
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
        commitMove(selected.id, row, col);
        return;
      }
    }

    if (clicked?.owner === "player") {
      selectUnit(clicked.id === state.selectedId ? null : clicked);
      return;
    }

    if (selected) selectUnit(null);
  });
}

primaryAction.addEventListener("click", () => {
  if (state.phase === "deploy") {
    state = beginBattle(state);
    render();
    return;
  }
  if (isGameOver()) {
    startNewCampaign();
  }
});

undoButton.addEventListener("click", undoMove);
newGameButton.addEventListener("click", startNewCampaign);
resetCameraButton.addEventListener("click", () => world.resetCamera());

// The camera lock holds the view where the player left it, so a stray drag
// cannot move the board out from under them.
let cameraLocked = false;
lockCameraButton.addEventListener("click", () => {
  cameraLocked = world.setCameraLocked(!cameraLocked);
  hud.setCameraLocked(cameraLocked);
});

reportToggle.addEventListener("click", () => hud.toggleDrawer());
reportClose.addEventListener("click", () => hud.toggleDrawer(false));
legendToggle.addEventListener("click", () => hud.toggleLegend());

difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => {
    difficulty = button.dataset.difficulty;
    difficultyButtons.forEach((option) => {
      option.setAttribute("aria-pressed", String(option === button));
    });
    // The opening formation depends on how carefully the CPU is playing, so
    // a change made before the battle starts redeploys it.
    if (state.phase === "deploy") {
      state = deployCpuFormation(state, difficulty);
      render();
    }
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") selectUnit(null);
});

/* -------------------------------------------------------------- boot -- */

async function boot() {
  world = await createWorld({
    container: sceneHost,
    rows: ROWS,
    cols: COLS,
    isLake,
  });

  hud.applyIcons(world.icons);
  hud.renderLegend(world.icons);

  bindBoardInput();
  render();
  world.start();
  requestAnimationFrame(() => hud.hideLoading());

  // Development-only handle for scripted playtests; stripped from production
  // builds because Vite replaces `import.meta.env.DEV` with `false`.
  if (import.meta.env?.DEV) {
    window.__stratego = {
      world,
      getState: () => state,
      legalMovesFor: (id) => getLegalMoves(state, id),
    };
  }
}

boot();
