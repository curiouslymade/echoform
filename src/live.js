// The waveform on the page before and while you speak, in the style that you chose.
// Before you speak, it is a faint sample. While you speak, it grows from the middle of the page.
// shape.js makes the final waveform. This file draws a quick likeness of it, up to 60 times a second.
const SLOT = 0.06;      // each loudness value covers this many seconds
const PITCH = 12;       // the width of one value, in pixels, until the waveform fills the page
const QUIETEST = 0.02;  // the least loudness that can reach full height, so that a very quiet microphone still shows your voice
const SPINE = 1.5;
const LOOP = 6;         // the sample swells from left to right once in this many seconds

// A sample phrase of five words.
const SAMPLE = Array.from({ length: 72 }, (_, i) => {
  const word = Math.max(0, Math.sin((i / 72) * Math.PI * 5)) + Math.max(0, -Math.sin((i / 72) * Math.PI * 5)) * 0.6;
  return word * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.4))) * (0.6 + 0.4 * Math.sin(i * 0.09 + 0.6));
});

// Each style draws with: pen, v (the loudness values, 0 to 1), still (v before the sample swells,
// to decide where things go, because a thing that moves between two places jumps), x(i) (the middle of value i), pitch, middle and high.
const DRAW = {
  spikes({ pen, v, x, pitch, middle, high }) {
    const h = v.map((a) => Math.max(SPINE, a * high));
    const valley = (i) => SPINE + 0.1 * ((h[i - 1] ?? 0) + (h[i] ?? 0));
    const peak = (i, up, out) => {
      const [enter, leave] = out > 0 ? [valley(i), valley(i + 1)] : [valley(i + 1), valley(i)];
      pen.lineTo(x(i) - out * pitch * 0.5, middle + up * enter);
      pen.quadraticCurveTo(x(i) - out * pitch * 0.16, middle + up * (enter + (h[i] - enter) * 0.3), x(i), middle + up * h[i]);
      pen.quadraticCurveTo(x(i) + out * pitch * 0.16, middle + up * (leave + (h[i] - leave) * 0.3), x(i) + out * pitch * 0.5, middle + up * leave);
    };
    pen.beginPath();
    pen.moveTo(x(0) - 30, middle);
    for (let i = 0; i < h.length; i++) peak(i, -1, 1);
    pen.lineTo(x(h.length - 1) + 30, middle);
    for (let i = h.length - 1; i >= 0; i--) peak(i, 1, -1);
    pen.fill();
  },

  flare({ pen, v, still, x, pitch, middle, high }) {
    const soft = blur(v);
    const peaks = [];
    blur(still).forEach((a, i, all) => {
      if (a < 0.06 || a < (all[i - 1] ?? 0) || a <= (all[i + 1] ?? 0)) return;
      if (peaks.length && i - peaks.at(-1).i < 3) { if (a > peaks.at(-1).a) peaks[peaks.length - 1] = { i, a }; } else peaks.push({ i, a });
    });
    const [from, to] = [x(0) - 30, x(v.length - 1) + 30];
    const top = [];
    for (let at = from; at <= to; at += 2) {
      let rise = 0;
      for (const { i } of peaks) rise = Math.hypot(rise, 0.8 * high * soft[i] ** 1.1 * Math.exp(-Math.abs(at - x(i)) / (pitch * (0.7 + 1.1 * soft[i]))));
      const end = Math.min(1, (at - from) / 40, (to - at) / 40);
      top.push([at, Math.min(high, (SPINE + 0.14 * high * value(soft, (at - x(0)) / pitch) + rise) * end)]);
    }
    pen.beginPath();
    for (const [at, y] of top) pen.lineTo(at, middle - y);
    for (const [at, y] of top.reverse()) pen.lineTo(at, middle + y);
    pen.fill();
  },

  ribbon({ pen, v, x, pitch, middle, high }) {
    const soft = blur(v);
    pen.lineWidth = Math.max(2, Math.min(5, pitch * 0.4));
    pen.beginPath();
    for (let at = x(0) - 30; at <= x(v.length - 1) + 30; at += 1) {
      const i = (at - x(0)) / pitch;
      pen.lineTo(at, middle - Math.sin((i * Math.PI * 2) / 3.6) * (high - 4) * value(soft, i));
    }
    pen.stroke();
  },

  bars({ pen, v, x, pitch, middle, high }) {
    const wide = Math.max(1.5, pitch * 0.58);
    pen.fillRect(x(0) - 12, middle - SPINE, x(v.length - 1) - x(0) + 24, SPINE * 2);
    pen.beginPath();
    v.forEach((a, i) => {
      const h = Math.max(wide / 2, a * high);
      pen.roundRect(x(i) - wide / 2, middle - h, wide, h * 2, wide / 2);
    });
    pen.fill();
  },

  strands({ pen, v, still, x, pitch, middle, high }) {
    const soft = blur(blur(v));
    // The lines turn faster through loud speech, the same as in shape.js.
    let sum = 0;
    const turned = blur(blur(still)).map((a) => (sum += 0.1 + 0.3 * a));
    pen.lineWidth = 1.5;
    for (let k = 0; k < 12; k++) {
      const part = -0.7 + (1.7 * k) / 11;
      pen.beginPath();
      for (let i = 0; i <= v.length - 1; i += 0.25) {
        const turn = value(turned, i);
        const fan = part * Math.sin(turn + 0.4) + 0.32 * Math.sin(turn * 0.63 + 1 + part * 0.8);
        const end = Math.min(1, i / 5, (v.length - 1 - i) / 5);
        pen.lineTo(x(i), middle - (high / 1.34) * fan * (0.1 + 0.9 * value(soft, i)) * end * end * (3 - 2 * end));
      }
      pen.stroke();
    }
  },
};

// The value between two values of a list. It is 0 outside the list.
function value(list, at) {
  const i = Math.floor(at);
  const [a, b] = [list[i] ?? 0, list[i + 1] ?? 0];
  return a + (b - a) * (at - i);
}

function blur(list) {
  return list.map((a, i) => ((list[i - 1] ?? a) + 2 * a + (list[i + 1] ?? a)) / 4);
}

export function createLive(canvas, win = window) {
  const pen = canvas.getContext('2d');
  const still = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let style = 'spikes';
  let resting = true;
  let frame = null;
  let clock = 0;
  let spoken = [];   // the loudness in each slot
  let length = 0;    // the time spoken so far, in slots
  let loudest = QUIETEST;

  function draw() {
    const ratio = Math.min(2, win.devicePixelRatio || 1);
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = pen.strokeStyle = win.getComputedStyle(canvas).color;
    pen.lineJoin = pen.lineCap = 'round';
    pen.globalAlpha = resting ? 0.28 : 1;

    // The quietest moment is the hum of the room. Leave it out, so that it stays flat.
    // The first moments are not real sound, and the last one is not complete.
    const real = spoken.slice(4, -1);
    const hum = real.length ? Math.min(loudest / 2, ...real) : 0;
    const values = resting ? SAMPLE : spoken.map((a) => Math.min(1, Math.max(0, a - hum) / (loudest - hum)) ** 0.8);
    if (!values.length) return;
    const v = resting ? values.map((a, i) => a * (0.72 + 0.28 * Math.sin(2 * Math.PI * (clock / LOOP - i / values.length)))) : values;
    const count = resting ? v.length : Math.max(1, length);
    const pitch = Math.min(PITCH, (w * 0.86) / count);
    const left = (w - count * pitch) / 2;
    DRAW[style]({ pen, v, still: values, pitch, x: (i) => left + (i + 0.5) * pitch, middle: h / 2, high: h / 2 - 4 });
  }

  function drift(now) {
    clock = now / 1000;
    draw();
    frame = win.requestAnimationFrame(drift);
  }

  function stop() {
    win.cancelAnimationFrame(frame);
    frame = null;
  }

  win.addEventListener('resize', draw);
  new MutationObserver(draw).observe(canvas.ownerDocument.documentElement, { attributeFilter: ['data-theme'] });

  return {
    stop,
    setStyle(name) {
      style = name;
      draw();
    },
    rest() {
      stop();
      resting = true;
      if (still) draw();
      else frame = win.requestAnimationFrame(drift);
    },
    begin() {
      stop();
      resting = false;
      spoken = [];
      length = 0;
      loudest = QUIETEST;
      draw();
    },
    push(seconds, level) {
      length = seconds / SLOT;
      const slot = Math.floor(length);
      while (spoken.length <= slot) spoken.push(0);
      spoken[slot] = Math.max(spoken[slot], level);
      loudest = Math.max(loudest, level * 0.9);
      draw();
    },
  };
}
