/**
 * The reveal ledger.
 *
 * A rank exposed in combat is shown for a moment and then hidden again, so
 * the board keeps its fog of war. This module keeps the bookkeeping: which
 * units are on show at any moment, and when each reveal runs out.
 *
 * The rules engine records a reveal as knowledge — the engine's `revealed`
 * flag says a rank has been exposed and stays that way. The ledger is the
 * other half of that: it says whether the rank is being *shown* right now.
 *
 * The clock is passed in rather than read, so the ledger is pure and can be
 * unit tested without a scene and without waiting in real time.
 */

import { REVEAL_DURATION } from "../engine.js";

/**
 * Create a ledger of timed reveals.
 *
 * `duration` is how long a rank stays on show once it has been revealed.
 */
export function createRevealLedger({ duration = REVEAL_DURATION } = {}) {
  const deadlines = new Map();

  return {
    /**
     * Put a unit's rank on show for the next `duration` milliseconds.
     *
     * A unit that is revealed again while it is still on show has its clock
     * restarted, so a piece that wins two clashes in a row is shown for a
     * fresh moment after each of them.
     */
    reveal(id, now = 0) {
      deadlines.set(id, now + duration);
    },

    /** Is this unit's rank on show right now? */
    isLive(id, now = 0) {
      const deadline = deadlines.get(id);
      return deadline !== undefined && now < deadline;
    },

    /**
     * Take out the units whose reveal has just run out and report them, so
     * the caller can hide their ranks again.
     */
    expire(now = 0) {
      const expired = [];
      for (const [id, deadline] of deadlines) {
        if (now < deadline) continue;
        deadlines.delete(id);
        expired.push(id);
      }
      return expired;
    },

    /** Forget a unit, e.g. once it has been captured. */
    forget(id) {
      deadlines.delete(id);
    },

    /** Forget everything, e.g. when a new game starts. */
    clear() {
      deadlines.clear();
    },
  };
}
