/**
 * DOM HUD.
 *
 * Everything the player reads outside the WebGL canvas lives here: the
 * player cards, capture trays, rank legend, status card, combat banner,
 * action cluster and the field-report drawer.
 */

import { RANKS } from "./engine.js";

const RANK_ORDER = Object.keys(RANKS);

function toDataUrl(canvas) {
  return `url("${canvas.toDataURL()}")`;
}

export function createHud(documentRef = document) {
  const $ = (selector) => documentRef.querySelector(selector);

  const elements = {
    portraitRed: $("#portrait-red"),
    portraitBlue: $("#portrait-blue"),
    portraitStatus: $("#portrait-status"),
    youTotal: $("#you-total"),
    youTallyLabel: $("#you-tally-label"),
    cpuTotal: $("#cpu-total"),
    cpuTallyLabel: $("#cpu-tally-label"),
    youCaptures: $("#you-captures"),
    cpuCaptures: $("#cpu-captures"),
    rankLegend: $("#rank-legend"),
    legendToggle: $("#legend-toggle"),
    legendCard: $("#legend-card"),
    lockCamera: $("#lock-camera"),
    forceSummary: $("#force-summary"),
    forceCount: $("#force-count"),
    drawerPlayerCaptures: $("#player-captures"),
    drawerCpuCaptures: $("#cpu-captures"),
    battleLog: $("#battle-log"),
    statusTitle: $("#status-title"),
    statusCopy: $("#status-copy"),
    combatBanner: $("#combat-banner"),
    combatTitle: $("#combat-title"),
    combatCopy: $("#combat-copy"),
    primaryAction: $("#primary-action"),
    primaryLabel: $("#primary-label"),
    undo: $("#undo"),
    drawer: $("#report-drawer"),
    drawerToggle: $("#report-toggle"),
    drawerClose: $("#report-close"),
    loading: $("#loading"),
  };

  /* ---------------------------------------------------------- icons -- */

  function applyIcons(icons) {
    if (!icons) return;
    elements.portraitRed.style.backgroundImage = toDataUrl(icons.soldierRed);
    elements.portraitBlue.style.backgroundImage = toDataUrl(icons.soldierBlue);
  }

  /* --------------------------------------------------------- legend -- */

  function renderLegend(icons) {
    elements.rankLegend.replaceChildren();
    for (const key of RANK_ORDER) {
      const rank = RANKS[key];
      const item = documentRef.createElement("li");

      const badge = documentRef.createElement("span");
      badge.className = "legend-badge";
      if (icons?.legend?.[key]) badge.style.backgroundImage = toDataUrl(icons.legend[key]);

      const name = documentRef.createElement("span");
      name.className = "legend-name";
      name.textContent = rank.name;

      const strength = documentRef.createElement("span");
      strength.className = "legend-strength";
      strength.textContent = key === "bomb" ? "B" : key === "flag" ? "F" : String(rank.strength);

      item.append(badge, name, strength);
      elements.rankLegend.append(item);
    }
  }

  /* -------------------------------------------------------- captures -- */

  function casualtiesOf(state, capturedBy) {
    return (state.casualties ?? []).filter((unit) => unit.capturedBy === capturedBy);
  }

  function renderCaptures(state) {
    const you = casualtiesOf(state, "player");
    const cpu = casualtiesOf(state, "cpu");

    elements.youTotal.textContent = String(you.length);
    elements.youTallyLabel.textContent = you.length === 1 ? "piece taken" : "pieces taken";
    elements.cpuTotal.textContent = String(cpu.length);
    elements.cpuTallyLabel.textContent = cpu.length === 1 ? "piece taken" : "pieces taken";

    // Every piece that has been taken is listed, on the rail and in the
    // report alike. A summary that stands in for the list only makes the
    // player open the drawer to find out what they have already taken.
    fillCaptureList(elements.youCaptures, you);
    fillCaptureList(elements.cpuCaptures, cpu);
    fillCaptureList(elements.drawerPlayerCaptures, you);
    fillCaptureList(elements.drawerCpuCaptures, cpu);
  }

  function fillCaptureList(root, pieces) {
    root.replaceChildren();
    if (!pieces.length) {
      const empty = documentRef.createElement("span");
      empty.className = "capture-empty";
      empty.textContent = "—";
      root.append(empty);
      return;
    }
    for (const unit of pieces) {
      const mark = documentRef.createElement("span");
      mark.className = `capture-piece capture-piece-${unit.owner === "player" ? "player" : "cpu"}`;
      mark.textContent = RANKS[unit.rank].short;
      mark.title = `${RANKS[unit.rank].name} removed in combat`;
      mark.setAttribute("aria-label", `${RANKS[unit.rank].name}, captured`);
      root.append(mark);
    }
  }

  /* ---------------------------------------------------------- force -- */

  function renderForce(state, counts) {
    elements.forceSummary.replaceChildren();
    for (const key of RANK_ORDER) {
      const count = counts[key];
      if (!count) continue;
      const item = documentRef.createElement("span");
      item.className = "force-item";
      const label = documentRef.createElement("span");
      label.className = "force-rank";
      label.textContent = RANKS[key].short;
      const quantity = documentRef.createElement("span");
      quantity.className = "force-quantity";
      quantity.textContent = `×${count}`;
      item.append(label, quantity);
      item.title = `${RANKS[key].name}: ${count} remaining`;
      elements.forceSummary.append(item);
    }
    const remaining = state.units.filter((unit) => unit.owner === "player").length;
    elements.forceCount.textContent = `${remaining} ${remaining === 1 ? "PIECE" : "PIECES"}`;
  }

  /* ------------------------------------------------------------ log -- */

  function renderLog(state) {
    elements.battleLog.replaceChildren();
    const entries = state.log.slice(0, 6);
    if (!entries.length) {
      const item = documentRef.createElement("li");
      item.className = "log-empty";
      item.textContent = "No field reports yet.";
      elements.battleLog.append(item);
      return;
    }
    entries.forEach((entry, index) => {
      const item = documentRef.createElement("li");
      item.className = index === 0 ? "log-current" : "";
      item.textContent = entry;
      elements.battleLog.append(item);
    });
  }

  /* --------------------------------------------------------- status -- */

  function setStatus(title, copy, portrait) {
    elements.statusTitle.textContent = title;
    elements.statusCopy.textContent = copy;
    if (portrait) elements.portraitStatus.style.backgroundImage = portrait;
  }

  function setCombat(title, copy) {
    if (!title) {
      elements.combatBanner.hidden = true;
      return;
    }
    elements.combatTitle.textContent = title;
    elements.combatCopy.textContent = copy;
    elements.combatBanner.hidden = false;
  }

  function setPrimary(label, { enabled = true, ready = false, visible = true } = {}) {
    elements.primaryAction.hidden = !visible;
    if (!visible) return;
    elements.primaryLabel.textContent = label;
    elements.primaryAction.disabled = !enabled;
    elements.primaryAction.classList.toggle("is-ready", Boolean(ready));
  }

  function setUndo(enabled) {
    elements.undo.disabled = !enabled;
  }

  /* --------------------------------------------------------- drawer -- */

  function toggleDrawer(force) {
    const open = force ?? elements.drawer.hidden;
    elements.drawer.hidden = !open;
    elements.drawerToggle.setAttribute("aria-expanded", String(open));
  }

  /** Fold the rank legend away so it stops taking a whole column of the rail. */
  function toggleLegend(force) {
    const collapsed = force ?? !elements.legendCard.classList.contains("is-collapsed");
    elements.legendCard.classList.toggle("is-collapsed", collapsed);
    elements.legendToggle.setAttribute("aria-expanded", String(!collapsed));
  }

  /** Show whether the camera view is being held still. */
  function setCameraLocked(locked) {
    elements.lockCamera.setAttribute("aria-pressed", String(Boolean(locked)));
    elements.lockCamera.textContent = locked ? "🔒 Camera Locked" : "🔓 Lock Camera";
    elements.lockCamera.title = locked
      ? "The view is held still — click to let the camera move again"
      : "Hold the view still, so it cannot be knocked out of place";
  }

  function hideLoading() {
    elements.loading.hidden = true;
  }

  return {
    elements,
    applyIcons,
    renderLegend,
    renderCaptures,
    renderForce,
    renderLog,
    setStatus,
    setCombat,
    setPrimary,
    setUndo,
    toggleDrawer,
    toggleLegend,
    setCameraLocked,
    hideLoading,
  };
}
