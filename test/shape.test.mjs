import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, STYLES, WAVE, makeOutlines, outlinePath } from '../src/shape.js';
import { VALUES, toCode, fromCode } from '../src/code.js';
import { levels } from '../src/audio.js';

// Something like speech: four words of different loudness with gaps, and a spiky buzz on top.
const speech = Float32Array.from({ length: 96000 }, (_, i) => {
  const t = i / 48000;
  const word = Math.max(0, Math.sin(t * Math.PI * 4)) * (0.2 + 0.8 * Math.abs(Math.sin(t * 2.3)));
  return 0.6 * word * Math.sin(i * 0.03) * (1 + 0.5 * Math.sin(i * 0.0021));
});
const inputs = { speech, 'a steady tone': speech.map((_, i) => Math.sin(i * 0.03)), 'one short burst': speech.map((_, i) => (i > 40000 && i < 41000 ? 0.9 : 0)) };

// The same values that an order code gives.
const design = (samples) => fromCode(toCode('spikes', levels(samples, VALUES))).values;

for (const style of Object.keys(STYLES)) {
  for (const [name, samples] of Object.entries(inputs)) {
    const outlines = makeOutlines(design(samples), style);
    const fine = STYLES[style].fine;

    for (const [n, outline] of outlines.entries()) test(`${style} ${n + 1}, ${name}: the waveform stays inside its limits and is one piece`, () => {
      assert.ok(Math.max(...outline.top) <= WAVE.height / 2 + 1e-6, `${Math.max(...outline.top)} mm up`);
      assert.ok(Math.min(...outline.bottom) >= -WAVE.height / 2 - 1e-6, `${Math.min(...outline.bottom)} mm down`);
      const thin = Math.min(...outline.top.map((t, i) => t - outline.bottom[i]));
      assert.ok(thin >= 2 * WAVE.tip - 1e-6, `${thin} mm`);
      if (fine) return;
      // Away from the pointed ends, it must be strong enough to hold together.
      const middle = Math.min(...outline.top.slice(150, -150).map((t, i) => t - outline.bottom[i + 150]));
      assert.ok(middle >= 2.1, `${middle} mm`);
    });

    for (const [n, outline] of outlines.entries()) test(`${style} ${n + 1}, ${name}: no peak is too thin for a 0.4 mm nozzle`, () => {
      outline.top.forEach((y, i) => {
        if (y < 4 || y < (outline.top[i - 1] ?? Infinity) || y < (outline.top[i + 1] ?? Infinity)) return;
        const below = y - 0.6;
        let a = i; while (a > 0 && outline.top[a - 1] >= below) a--;
        let b = i; while (b < outline.top.length - 1 && outline.top[b + 1] >= below) b++;
        assert.ok((b - a) * STEP >= 0.6 - 1e-6, `peak at ${(i * STEP).toFixed(1)} mm is ${((b - a) * STEP).toFixed(1)} mm wide`);
      });
    });
  }
}

test('the styles give different shapes, with no bad numbers', () => {
  const paths = Object.keys(STYLES).map((s) => makeOutlines(design(speech), s).map((o) => outlinePath(o)).join(''));
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) assert.match(p, /^(M[-0-9. L]+Z)+$/);
});
