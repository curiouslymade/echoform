// Turns recorded samples into loudness levels. Pure functions: no browser APIs, so Node can test them.

export const MAX_SECONDS = 10;

const WINDOW_SECONDS = 0.02; // the step that trimSilence uses to look for speech
const MIN_RUN = 3;           // 60 ms of sound in a row counts as speech. A click of the button is shorter.
const PAD_SECONDS = 0.06;    // keep a little air at each end, so soft consonants survive
const SILENT = 0.0008;       // if the loudest 20 ms is below this, there is no sound at all
const QUIET = 0.003;         // if it is below this, it must also stand out from the noise of the room

export function mixToMono(channels) {
  if (channels.length === 1) return channels[0];
  const out = new Float32Array(channels[0].length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  return out;
}

function rms(samples, from, to) {
  let sum = 0;
  for (let i = from; i < to; i++) sum += samples[i] * samples[i];
  return to > from ? Math.sqrt(sum / (to - from)) : 0;
}

// Returns the part of the recording that has speech, or null if it is silent.
export function trimSilence(samples, sampleRate) {
  const size = Math.max(1, Math.round(sampleRate * WINDOW_SECONDS));
  const levels = [];
  for (let i = 0; i + size <= samples.length; i += size) levels.push(rms(samples, i, i + size));
  if (!levels.length) return null;

  const peak = Math.max(...levels);
  // The quietest tenth of the recording is the noise of the room.
  const room = [...levels].sort((a, b) => a - b)[Math.floor(levels.length / 10)];
  if (peak < SILENT || (peak < QUIET && peak < room * 4)) return null;
  // The limits keep the threshold sensible when there is no quiet part at all, or when the room is perfectly silent.
  const threshold = Math.min(peak * 0.12, Math.max(peak * 0.05, room * 2.5));

  const loud = levels.map((l) => l >= threshold);
  const isRun = (i) => loud.slice(i, i + MIN_RUN).length === MIN_RUN && loud.slice(i, i + MIN_RUN).every(Boolean);
  const starts = levels.map((_, i) => i).filter(isRun);
  if (!starts.length) return null;

  const pad = Math.round(sampleRate * PAD_SECONDS);
  const from = Math.max(0, starts[0] * size - pad);
  const to = Math.min(samples.length, (starts.at(-1) + MIN_RUN) * size + pad);
  return samples.slice(from, to);
}

// Splits the samples into equal parts and gives the loudness of each, from 0 to 1. The loudest is 1.
export function levels(samples, count) {
  return toOne(Array.from({ length: count }, (_, i) =>
    rms(samples, Math.floor((i * samples.length) / count), Math.floor(((i + 1) * samples.length) / count))));
}

// Combines a list into fewer, equal parts. The loudest is 1.
export function regroup(values, count) {
  const size = values.length / count;
  return toOne(Array.from({ length: count }, (_, i) => {
    const [from, to] = [i * size, (i + 1) * size];
    let sum = 0;
    for (let j = Math.floor(from); j < Math.ceil(to - 1e-9); j++) sum += values[j] ** 2 * (Math.min(to, j + 1) - Math.max(from, j));
    return Math.sqrt(sum / size);
  }));
}

// Spreads a list over more places, with straight lines between.
export function stretch(values, count) {
  return Array.from({ length: count }, (_, i) => {
    const at = Math.min(values.length - 1, Math.max(0, ((i + 0.5) * values.length) / count - 0.5));
    const j = Math.min(values.length - 2, Math.floor(at));
    return values[j] + (values[j + 1] - values[j]) * (at - j);
  });
}

// Blurs a list, so that it rises and falls softly. The highest value is 1 again after the blur.
export function soften(values, sigma) {
  const reach = Math.ceil(sigma * 3);
  return toOne(values.map((_, i) => {
    let total = 0;
    let weight = 0;
    for (let j = Math.max(0, i - reach); j <= Math.min(values.length - 1, i + reach); j++) {
      const w = Math.exp(-((j - i) ** 2) / (2 * sigma * sigma));
      total += values[j] * w;
      weight += w;
    }
    return total / weight;
  }));
}

function toOne(values) {
  const max = Math.max(...values);
  return values.map((v) => (max > 0 ? v / max : 0));
}
