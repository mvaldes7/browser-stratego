import test from "node:test";
import assert from "node:assert/strict";
import { REVEAL_DURATION } from "../src/engine.js";
import { createRevealLedger } from "../src/scene/reveal.js";

test("a revealed rank is on show for a moment and then hides again", () => {
  const ledger = createRevealLedger({ duration: 1000 });
  ledger.reveal("cpu-1", 0);
  assert.equal(ledger.isLive("cpu-1", 0), true);
  assert.equal(ledger.isLive("cpu-1", 999), true);
  assert.equal(ledger.isLive("cpu-1", 1000), false);
  assert.equal(ledger.isLive("cpu-1", 5000), false);
});

test("an expired reveal is reported once and then forgotten", () => {
  const ledger = createRevealLedger({ duration: 500 });
  ledger.reveal("cpu-1", 0);
  assert.deepEqual(ledger.expire(499), []);
  assert.deepEqual(ledger.expire(500), ["cpu-1"]);
  assert.deepEqual(ledger.expire(600), []);
  assert.equal(ledger.isLive("cpu-1", 600), false);
});

test("revealing again restarts the clock", () => {
  const ledger = createRevealLedger({ duration: 1000 });
  ledger.reveal("cpu-1", 0);
  ledger.reveal("cpu-1", 800);
  assert.equal(ledger.isLive("cpu-1", 1500), true);
  assert.equal(ledger.isLive("cpu-1", 1800), false);
});

test("captured pieces and old games are forgotten", () => {
  const ledger = createRevealLedger({ duration: 1000 });
  ledger.reveal("cpu-1", 0);
  ledger.forget("cpu-1");
  assert.equal(ledger.isLive("cpu-1", 10), false);

  ledger.reveal("cpu-2", 0);
  ledger.clear();
  assert.equal(ledger.isLive("cpu-2", 10), false);
});

test("the reveal lasts a couple of seconds", () => {
  assert.ok(REVEAL_DURATION >= 2000 && REVEAL_DURATION <= 3500);
});
