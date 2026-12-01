/**
 * Minimal tween runner.
 *
 * The scene owns a single list of active tweens and advances it from the
 * render loop, so moves, combat lunges and fades stay in step with rendering.
 */

export const easeOutCubic = (t) => 1 - (1 - t) ** 3;
export const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

export function createTweens() {
  const active = new Set();

  function add({ duration = 300, ease = easeOutCubic, onUpdate, onComplete }) {
    const tween = { duration, ease, onUpdate, onComplete, elapsed: 0 };
    active.add(tween);
    return tween;
  }

  function cancel(tween) {
    active.delete(tween);
  }

  function update(deltaMs) {
    if (!active.size) return;
    for (const tween of [...active]) {
      tween.elapsed += deltaMs;
      const raw = Math.min(1, tween.elapsed / tween.duration);
      tween.onUpdate?.(tween.ease(raw), raw);
      if (raw >= 1) {
        active.delete(tween);
        tween.onComplete?.();
      }
    }
  }

  return { add, cancel, update, get size() { return active.size; } };
}
