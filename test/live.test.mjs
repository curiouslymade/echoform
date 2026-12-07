// The sample waveform moves in a loop. These tests draw it on a pretend canvas, frame by frame.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLive } from '../src/live.js';

const PERIOD = 6; // seconds
const FRAME = 1 / 60;

function sampleAt(style) {
  let points = [];
  let next = null;
  const pen = new Proxy({}, {
    get: (o, name) => o[name] ?? ((...n) => { if (!/^(set|clear)/.test(name)) points.push(...n.filter(Number.isFinite)); }),
    set: (o, name, value) => { o[name] = value; return true; },
  });
  globalThis.MutationObserver ??= class { observe() {} };
  const win = {
    addEventListener() {},
    cancelAnimationFrame() {},
    requestAnimationFrame: (f) => { next = f; return 1; },
    getComputedStyle: () => ({ color: '#000' }),
  };
  const live = createLive({ clientWidth: 1200, clientHeight: 340, getContext: () => pen, ownerDocument: {} }, win);
  live.setStyle(style);
  live.rest();
  return (seconds) => {
    points = [];
    next(seconds * 1000);
    return points;
  };
}

for (const style of ['spikes', 'flare', 'ribbon', 'bars', 'strands']) {
  test(`${style}: the sample never jumps from one frame to the next`, () => {
    const at = sampleAt(style);
    let last = at(0);
    let worst = 0;
    for (let t = FRAME; t <= PERIOD * 2; t += FRAME) {
      const now = at(t);
      assert.equal(now.length, last.length);
      for (let i = 0; i < now.length; i++) worst = Math.max(worst, Math.abs(now[i] - last[i]));
      last = now;
    }
    assert.ok(worst > 0.2, `it moves, but only ${worst} pixels`);
    assert.ok(worst < 2, `it jumps ${worst} pixels`);
  });

  test(`${style}: the sample ends its loop where it began`, () => {
    const at = sampleAt(style);
    const [first, again] = [at(1), at(1 + PERIOD)];
    first.forEach((n, i) => assert.ok(Math.abs(n - again[i]) < 1e-6));
  });
}
