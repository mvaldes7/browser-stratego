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
    youBombs: $("#you-bombs"),
    youFlags: $("#you-flags"),
    cpuBombs: $("#cpu-bombs"),
    cpuFlags: $("#cpu-flags"),
    rankLegend: $("#rank-legend"),
    forceSummary: $("#force-summary"),
    forceCount: $("#force-count"),
    playerCaptures: $("#player-captures"),
    cpuCaptures: $("#cpu-captures"),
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
    const root = documentRef.documentElement;
    root.style.setProperty("--glyph-bomb-red", toDataUrl(icons.bombRed));
    root.style.setProperty("--glyph-flag-red", toDataUrl(icons.flagRed));
    root.style.setProperty("--glyph-bomb-blue", toDataUrl(icons.bombBlue));
    root.style.setProperty("--glyph-flag-blue", toDataUrl(icons.flagBlue));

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

    elements.youBombs.textContent = String(you.filter((unit) => unit.rank === "bomb").length);
    elements.youFlags.textContent = String(you.filter((unit) => unit.rank === "flag").length);
    elements.cpuBombs.textContent = String(cpu.filter((unit) => unit.rank === "bomb").length);
    elements.cpuFlags.textContent = String(cpu.filter((unit) => unit.rank === "flag").length);

    fillCaptureList(elements.playerCaptures, you);
    fillCaptureList(elements.cpuCaptures, cpu);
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
    for (const unit of pieces.slice(-14)) {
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
    hideLoading,
  };
}
