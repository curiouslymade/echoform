import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levels, mixToMono, trimSilence } from '../src/audio.js';

const RATE = 48000;
const tone = (seconds, gain = 0.5) => Float32Array.from({ length: seconds * RATE }, (_, i) => gain * Math.sin(i * 0.05));
const noise = (seconds, gain) => Float32Array.from({ length: seconds * RATE }, (_, i) => gain * Math.sin(i * 1.7));
const join = (...parts) => Float32Array.from(parts.flatMap((p) => [...p]));
const seconds = (s) => s.length / RATE;

test('trimSilence removes the quiet at each end', () => {
  const out = trimSilence(join(noise(1, 0.001), tone(2), noise(1.5, 0.001)), RATE);
  assert.ok(seconds(out) > 2 && seconds(out) < 2.2, `${seconds(out)} s`);
});

test('trimSilence keeps a pause in the middle', () => {
  const out = trimSilence(join(tone(1), noise(1, 0.001), tone(1)), RATE);
  assert.ok(seconds(out) > 2.95, `${seconds(out)} s`);
});

test('trimSilence ignores the click of the button', () => {
  const out = trimSilence(join(tone(0.02, 0.9), noise(1, 0.001), tone(1), noise(1, 0.001), tone(0.02, 0.9)), RATE);
  assert.ok(seconds(out) < 1.2, `${seconds(out)} s`);
});

test('trimSilence keeps speech that has no quiet part', () => {
  assert.ok(seconds(trimSilence(tone(2), RATE)) > 1.95);
});

test('trimSilence gives null for silence, a click or nothing', () => {
  assert.equal(trimSilence(new Float32Array(RATE), RATE), null);
  assert.equal(trimSilence(noise(2, 0.001), RATE), null);
  assert.equal(trimSilence(join(new Float32Array(RATE), tone(0.02), new Float32Array(RATE)), RATE), null);
  assert.equal(trimSilence(new Float32Array(0), RATE), null);
});

test('levels follow the loudness, and the loudest is 1', () => {
  const out = levels(join(tone(1, 0.1), tone(1, 0.8), tone(1, 0.4)), 3);
  assert.equal(out[1], 1);
  assert.ok(out[0] < out[2] && out[2] < 1);
});

test('levels do not depend on how loud the whole recording is', () => {
  const a = levels(join(tone(1, 0.1), tone(1, 0.8)), 10);
  const b = levels(join(tone(1, 0.01), tone(1, 0.08)), 10);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-4));
});

test('mixToMono averages the channels', () => {
  assert.deepEqual([...mixToMono([Float32Array.of(1, 0), Float32Array.of(0, 0.5)])], [0.5, 0.25]);
});

test('trimSilence keeps quiet speech, but not the noise of a quiet room', () => {
  assert.ok(seconds(trimSilence(join(noise(1, 0.0003), tone(1, 0.003), noise(1, 0.0003)), RATE)) > 0.95);
  assert.equal(trimSilence(noise(3, 0.004), RATE), null);
});
