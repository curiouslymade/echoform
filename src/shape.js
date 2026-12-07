// Turns the loudness of a phrase into the outline of a waveform. All sizes are in millimetres.
// "values" is the loudness of each part of the phrase, from 0 to 1. An order code holds these values,
// so do not change the shape that a code gives. See code.js.
//
// The outline is a list of columns from left to right. Column i is at x = i * STEP and solid from
// bottom[i] to top[i], with y = 0 in the middle. One solid run in each column means that an
// outline is always one piece, with no holes. Most waveforms have one outline. Strands have several.
import { regroup, soften, stretch } from './audio.js';

export const WAVE = {
  width: 200,
  height: 60,   // the tallest that a waveform can be
  thickness: 5,
  tip: 0.4,     // the radius of each spike tip: two passes of a 0.4 mm nozzle
  spine: 1.9,   // half the height of the bar that joins the words
};
export const STEP = 0.1;
export const COARSE = 4; // the last column, 2000, must be a multiple of this

const HALF = WAVE.height / 2;
const COLUMNS = Math.round(WAVE.width / STEP) + 1;
const xs = Array.from({ length: COLUMNS }, (_, i) => i * STEP);

// 0 at both ends of the waveform, and 1 from "distance" inwards.
function taper(x, distance) {
  const t = Math.min(1, Math.max(0, Math.min(x, WAVE.width - x) / distance));
  return t * t * (3 - 2 * t);
}

const FINE = 400;
// The loudness at each x, blurred over this many millimetres.
function loudness(values, blur) {
  const pitch = WAVE.width / FINE;
  const soft = soften(stretch(values, FINE), blur / pitch);
  return (x) => {
    const at = Math.min(FINE - 1, Math.max(0, x / pitch - 0.5));
    const i = Math.min(FINE - 2, Math.floor(at));
    return soft[i] + (soft[i + 1] - soft[i]) * (at - i);
  };
}

// The bar that joins the words. It narrows to a point at both ends.
const spine = (x) => 0.1 + (WAVE.spine - WAVE.tip - 0.1) * taper(x, 12);

// A soft body with a row of sharp peaks.
function spikes(values) {
  const count = 50;
  const pitch = WAVE.width / count;
  const high = HALF - WAVE.tip;
  const peaks = regroup(values, count);
  const loud = loudness(values, 3.5);
  return mirror(xs.map((x) => {
    const i = Math.min(count - 1, Math.floor(x / pitch));
    const middle = (i + 0.5) * pitch;
    const body = spine(x) + 0.22 * high * loud(x) * taper(x, 26);
    const peak = Math.max(body, high * peaks[i] ** 0.9 * taper(middle, 26));
    return body + (peak - body) * Math.max(0, 1 - Math.abs(x - middle) / (pitch / 2)) ** 1.5;
  }));
}

// Curves that sweep up to a point at each loud moment.
function flare(values) {
  const fine = soften(stretch(values, FINE), 2.2);
  const pitch = WAVE.width / FINE;
  const found = fine
    .map((v, i) => ({ x: (i + 0.5) * pitch, v, isPeak: v > 0.06 && v >= (fine[i - 1] ?? 0) && v > (fine[i + 1] ?? 0) }))
    .filter((p) => p.isPeak)
    .sort((a, b) => b.v - a.v);
  const points = [];
  for (const p of found) if (points.every((q) => Math.abs(q.x - p.x) > 5)) points.push(p);

  const loud = loudness(values, 6);
  const raw = xs.map((x) => {
    let rise = 0;
    for (const p of points) {
      rise = Math.hypot(rise, (HALF - 7) * p.v ** 1.2 * taper(p.x, 18) * Math.exp(-Math.abs(x - p.x) / (1.6 + 2.2 * p.v)));
    }
    return spine(x) + 5 * loud(x) * taper(x, 24) + rise;
  });
  // Points that are close together add up, so bring the whole shape down to the height limit.
  const over = Math.max(1, Math.max(...raw) / (HALF - WAVE.tip));
  return mirror(raw.map((y, i) => Math.max(spine(xs[i]), y / over)));
}

// One line that swings up and down. Louder speech swings further, and the line is wider.
function ribbon(values) {
  const cycles = 18;
  const loud = loudness(values, 5);
  const radius = xs.map((x) => 1.1 + 0.7 * loud(x));
  const swing = HALF - 1.2 - 1.8;
  const line = xs.map((x) => Math.sin((x / WAVE.width) * Math.PI * 2 * cycles) * (1.2 + swing * loud(x) ** 0.9) * taper(x, 18));
  return thicken({ top: line, bottom: line }, radius);
}

// Round-ended bars on a thin spine.
function bars(values) {
  const count = 40;
  const pitch = WAVE.width / count;
  const radius = 1.7;
  const peaks = regroup(values, count);
  const top = xs.map((x) => {
    const i = Math.min(count - 1, Math.floor(x / pitch));
    const middle = (i + 0.5) * pitch;
    const across = Math.abs(x - middle);
    const bar = 2.6 + (HALF - 2.6) * peaks[i] ** 0.9 * (0.35 + 0.65 * taper(middle, 20));
    const cap = across < radius ? bar - radius + Math.sqrt(radius ** 2 - across ** 2) : 0;
    return Math.max(cap, WAVE.spine);
  });
  return { top, bottom: top.map((y) => -y) };
}

// Fine lines that fan out when the speech is loud and cross over between.
function strands(values) {
  const count = 12;
  const loud = loudness(values, 6);
  // The lines turn faster through loud speech, so each phrase crosses over in its own places.
  let sum = 0;
  const turned = xs.map((x) => { sum += 0.25 + loud(x); return sum; });
  const lines = Array.from({ length: count }, (_, k) => {
    const part = -0.7 + (1.7 * k) / (count - 1); // more lines go one way than the other, so it drapes like cloth
    return xs.map((x, i) => {
      const turn = (turned[i] / sum) * Math.PI * 5;
      const fan = part * Math.sin(turn + 0.4) + 0.32 * Math.sin(turn * 0.63 + 1 + part * 0.8);
      return fan * (0.14 + 0.86 * loud(x) ** 0.8) * taper(x, 32);
    });
  });
  const most = lines.flat().reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return lines.map((line) => {
    const y = line.map((v) => (v / most) * (HALF - LINE - 0.5));
    return thicken({ top: y, bottom: y }, y.map(() => LINE));
  });
}
const LINE = 0.45; // half the width of one strand

function mirror(top) {
  return thicken({ top, bottom: top.map((y) => -y) }, top.map(() => WAVE.tip));
}

// Grows the outline by a disc at each column. No detail is then thinner than the disc, and each tip is round.
function thicken({ top, bottom }, radius) {
  const reach = Math.ceil(Math.max(...radius) / STEP);
  const grow = (values, pick, sign) => values.map((y, i) => {
    let best = y + sign * radius[i];
    for (let j = Math.max(0, i - reach); j <= Math.min(values.length - 1, i + reach); j++) {
      const across = (i - j) * STEP;
      if (Math.abs(across) < radius[j]) best = pick(best, values[j] + sign * Math.sqrt(radius[j] ** 2 - across ** 2));
    }
    return best;
  });
  return { top: grow(top, Math.max, 1), bottom: grow(bottom, Math.min, -1) };
}

export const STYLES = {
  spikes: { name: 'Spikes', make: spikes },
  flare: { name: 'Flare', make: flare },
  ribbon: { name: 'Ribbon', make: ribbon },
  bars: { name: 'Bars', make: bars },
  strands: { name: 'Strands', make: strands, fine: true }, // needs a back panel, because the lines are thin
};

// The outlines of a waveform, as a list.
export function makeOutlines(values, style) {
  return [STYLES[style].make(values)].flat();
}

// An outline as an SVG path, with y pointing down and 0 in the middle. "every" skips columns, for a small picture.
export function outlinePath({ top, bottom }, every = 1) {
  const points = (ys) => ys.map((y, i) => `${+(i * STEP).toFixed(2)} ${+(-y).toFixed(2)}`).filter((_, i) => i % every === 0);
  const there = points(top);
  const back = points(bottom).reverse();
  return `M${[...there, ...back].join('L')}Z`;
}
