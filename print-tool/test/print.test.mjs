import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, STYLES, WAVE, makeOutlines } from '../../src/shape.js';
import { VALUES, fromCode, toCode } from '../../src/code.js';
import { levels } from '../../src/audio.js';
import { makeParts } from '../src/print.js';
import { makeStl } from '../src/stl.js';

const BED = 256;

// Something like speech: four words of different loudness with gaps, and a spiky buzz on top.
const speech = Float32Array.from({ length: 96000 }, (_, i) => {
  const t = i / 48000;
  const word = Math.max(0, Math.sin(t * Math.PI * 4)) * (0.2 + 0.8 * Math.abs(Math.sin(t * 2.3)));
  return 0.6 * word * Math.sin(i * 0.03) * (1 + 0.5 * Math.sin(i * 0.0021));
});
const inputs = { speech, 'a steady tone': speech.map((_, i) => Math.sin(i * 0.03)), 'one short burst': speech.map((_, i) => (i > 40000 && i < 41000 ? 0.9 : 0)) };

const design = (samples) => fromCode(toCode('spikes', levels(samples, VALUES))).values;

function checkClosed(faces) {
  const key = (p) => p.map((v) => v.toFixed(5)).join();
  const edges = new Map();
  let volume = 0;
  for (const [a, b, c] of faces) {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.set(`${key(p)}>${key(q)}`, (edges.get(`${key(p)}>${key(q)}`) ?? 0) + 1);
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  for (const [id, count] of edges) {
    assert.equal(count, 1, `edge ${id} is used twice in one direction`);
    assert.equal(edges.get(id.split('>').reverse().join('>')), 1, `edge ${id} is open`);
  }
  return volume;
}

for (const style of Object.keys(STYLES)) {
  for (const [name, samples] of Object.entries(inputs)) {
    const outlines = makeOutlines(design(samples), style);
    test(`${style}, ${name}: each part is a closed solid that fits the bed`, () => {
      const parts = makeParts(outlines);
      const areaOf = ({ top, bottom }) => top.slice(1).reduce((sum, y, i) => sum + ((y - bottom[i + 1] + top[i] - bottom[i]) / 2) * STEP, 0);
      parts.forEach((part, i) => {
        const [volume, expected] = [checkClosed(part), areaOf(outlines[i]) * WAVE.thickness];
        assert.ok(Math.abs(volume / expected - 1) < 0.01, `${volume} against ${expected}`);
      });
      const span = (axis) => parts.flat(2).reduce(([a, b], p) => [Math.min(a, p[axis]), Math.max(b, p[axis])], [Infinity, -Infinity]);
      for (const axis of [0, 1]) assert.ok(span(axis)[1] - span(axis)[0] <= BED - 20);
      assert.deepEqual(span(2), [0, WAVE.thickness]);
    });
  }
}

test('the STL file has the right length and sits on the bed', () => {
  const view = new DataView(makeStl(makeParts(makeOutlines(design(speech), 'strands'))));
  const count = view.getUint32(80, true);
  assert.equal(view.byteLength, 84 + count * 50);
  let [minY, minZ, maxZ] = [Infinity, Infinity, -Infinity];
  for (let f = 0; f < count; f++) for (let v = 1; v <= 3; v++) {
    const at = 84 + f * 50 + v * 12;
    minY = Math.min(minY, view.getFloat32(at + 4, true));
    minZ = Math.min(minZ, view.getFloat32(at + 8, true));
    maxZ = Math.max(maxZ, view.getFloat32(at + 8, true));
  }
  assert.deepEqual([minY, minZ, maxZ], [0, 0, WAVE.thickness]);
});
