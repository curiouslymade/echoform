import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { VALUES, fromCode, toCode } from '../src/code.js';
import { STYLES, makeOutlines, outlinePath } from '../src/shape.js';

const ETSY = 120; // the most characters in one Etsy personalisation answer
const values = Array.from({ length: VALUES }, (_, i) => Math.abs(Math.sin(i * 0.13) * Math.cos(i * 0.71)));
const code = toCode('strands', values);
const kindOf = (text) => { try { fromCode(text); return 'good'; } catch (e) { return e.kind; } };

test('a code fits in the Etsy box, and has only letters and numbers', () => {
  assert.ok(code.length <= ETSY, `${code.length} characters`);
  assert.match(code, /^EF1[0-9A-Z]+$/);
});

test('a code gives back the style and the values', () => {
  for (const style of Object.keys(STYLES)) {
    const back = fromCode(toCode(style, values));
    assert.equal(back.style, style);
    back.values.forEach((v, i) => assert.ok(Math.abs(v - values[i]) < 0.03, `${v} against ${values[i]}`));
    assert.equal(toCode(style, back.values), toCode(style, values)); // a second time changes nothing
  }
});

test('a code survives the ways that people paste it', () => {
  const wrapped = code.match(/.{1,20}/g).join('\n');
  for (const text of [code.toLowerCase(), wrapped, code.match(/.{1,10}/g).join('-'), `Hi! My code is: ${code}. Thank you :)`, code.replaceAll('0', 'O').replaceAll('1', 'l')]) {
    assert.equal(toCode('strands', fromCode(text).values), code);
  }
});

test('a damaged code is refused', () => {
  for (const text of ['', 'Love you Grandad', 'EF2S123']) assert.equal(kindOf(text), 'none');
  for (const n of [1, 2, 50, 100]) assert.equal(kindOf(code.slice(0, -n)), 'short');
  for (let i = 4; i < code.length; i++) {
    for (const mark of '07AKZ') if (mark !== code[i]) assert.equal(kindOf(code.slice(0, i) + mark + code.slice(i + 1)), 'wrong');
    if (i + 1 < code.length && code[i] !== code[i + 1]) assert.equal(kindOf(code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2)), 'wrong', `swap at ${i}`);
  }
  assert.equal(kindOf(code.replace('EF1T', 'EF1S')), 'wrong');
});

// A customer can keep a code for years. If one of these fails, the shape of an old code changed:
// put the old shape back, or make a new version of the code (EF2) and keep the old shape for EF1.
const SHAPES = {
  spikes: 'aee6f1b9f28a8679',
  flare: '6662b96c0304353b',
  ribbon: 'e73edd116046231b',
  bars: 'a9fc2252b5a727b6',
  strands: '38d307e6a4bf41e9',
};
for (const [style, hash] of Object.entries(SHAPES)) test(`an EF1 code in the ${style} style keeps its shape`, () => {
  const path = makeOutlines(fromCode(toCode(style, values)).values, style).map((o) => outlinePath(o)).join('');
  assert.equal(createHash('sha256').update(path).digest('hex').slice(0, 16), hash);
});
