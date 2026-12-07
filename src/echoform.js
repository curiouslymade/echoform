// The page: record a phrase, choose a style, and get the order code.
import { MAX_SECONDS, levels, trimSilence } from './audio.js';
import { VALUES, fromCode, toCode } from './code.js';
import { startRecording } from './recorder.js';
import { COARSE, STYLES, WAVE, makeOutlines, outlinePath } from './shape.js';
import { createLive } from './live.js';

const SILENT = 0.003; // a microphone that stays below this level gives no sound at all

const WELCOME = 'Press Record, say your phrase, then choose a style.';
const LISTENING = 'Listening. Press the button again to stop.';
const PRIVATE = 'Your recording stays on this device';
const ERRORS = {
  unsupported: 'This browser cannot record sound. Try a recent version of Chrome, Edge, Firefox or Safari.',
  blocked: 'Echoform needs your microphone. Allow it in the site settings of your browser, then press Record again.',
  missing: 'No microphone found. Connect one, then press Record again.',
  failed: 'The recording did not work. Press Record to try again.',
  quiet: 'That was too quiet to make a shape. Move closer to the microphone, then press Record again.',
};

export function createEchoform(doc = document) {
  const $ = (id) => doc.getElementById(id);
  const [app, record, label, wave, shape, timer, status, counts, picks, play, again, order, orderBox, orderClose, orderLead, orderLink, code, copy, copied] =
    ['app', 'record', 'label', 'wave', 'shape', 'timer', 'status', 'counts', 'picks', 'play', 'again', 'order', 'orderBox', 'orderClose', 'orderLead', 'orderLink', 'code', 'copy', 'copied'].map($);
  const radios = [...doc.querySelectorAll('input[name="style"]')];
  const style = () => radios.find((r) => r.checked).value;
  const live = createLive($('live'));

  let ctx = null;
  let recording = null;   // { stop } while the microphone is on
  let take = 0;           // goes up with each recording and each reset, so that an abandoned recording changes nothing
  let phrase = null;      // { samples, sampleRate }, with the silence removed
  let values = [];        // the loudness of each part of the phrase
  let outlines = {};      // the outlines of the phrase in each style
  let playing = null;
  let loudest = 0;        // the loudest sound in this recording

  // Runs on each frame while the microphone is on.
  function hear(seconds, level) {
    timer.textContent = Math.max(1, Math.ceil(MAX_SECONDS - seconds));
    loudest = Math.max(loudest, level);
    live.push(seconds, level);
    if (!recording) return;
    const message = seconds > 2.5 && loudest < SILENT ? `No sound from "${recording.name}". Check that it is on, or choose another microphone in your browser.` : LISTENING;
    if (status.textContent !== message) status.textContent = message;
  }

  function setState(state, message = '') {
    const ready = state === 'ready';
    const on = state === 'recording';
    app.dataset.state = state;
    label.textContent = record.title = on ? 'Stop' : 'Record';
    record.classList.toggle('is-on', on);
    timer.hidden = !on;
    wave.toggleAttribute('hidden', !ready);
    for (const button of [play, order]) button.disabled = !ready;
    again.disabled = state === 'idle';
    if (!ready) counts.textContent = PRIVATE;
    status.textContent = message;
    if (ready) live.stop(); else if (state === 'idle') live.rest();
  }

  function reset(message) {
    phrase = null;
    setState('idle', message);
  }

  function draw() {
    const name = style();
    shape.setAttribute('d', outlines[name].map((o) => outlinePath(o, outlines[name].length > 1 ? COARSE : 1)).join(''));
    wave.setAttribute('aria-label', `Your phrase as a waveform, in the ${STYLES[name].name} style`);
    counts.textContent = `${(phrase.samples.length / phrase.sampleRate).toFixed(1)} seconds · ${WAVE.width} × ${WAVE.height} × ${WAVE.thickness} mm`;
    status.textContent = '';
  }

  // Clears everything, for a new visitor or a new phrase.
  function startAgain() {
    take += 1;
    recording?.stop();
    recording = null;
    stopPlaying();
    radios[0].checked = true;
    live.setStyle(style());
    reset(WELCOME);
    record.focus({ preventScroll: true }); // "Start again" is now disabled, so the keyboard needs somewhere to be
  }

  async function start() {
    const mine = ++take;
    stopPlaying();
    phrase = null;
    setState('starting', 'Waiting for your microphone.');
    try {
      // The audio context must start inside the click, or Safari keeps it silent.
      ctx ??= new AudioContext();
      ctx.resume();
      live.begin();
      const next = await startRecording(ctx, (seconds, level) => { if (mine === take) hear(seconds, level); });
      if (mine === take) {
        recording = next;
        loudest = 0;
        setState('recording', LISTENING);
      } else next.stop();
      const { samples, sampleRate } = await next.done;
      if (mine !== take) return;
      recording = null;
      setState('working', 'Making your shape.');
      const speech = trimSilence(samples, sampleRate);
      if (!speech) { reset(ERRORS.quiet); return; }
      phrase = { samples: speech, sampleRate };
      // A code rounds the values. Draw the rounded ones, so that the page shows exactly what prints.
      values = fromCode(toCode(style(), levels(speech, VALUES))).values;
      outlines = Object.fromEntries(Object.keys(STYLES).map((k) => [k, makeOutlines(values, k)]));
      setState('ready');
      draw();
    } catch (e) {
      if (mine !== take) return;
      recording = null;
      reset(ERRORS[e.kind] ?? ERRORS.failed);
    }
  }

  function showPlaying(on) {
    play.classList.toggle('is-on', on);
    play.querySelector('.dock__label').textContent = on ? 'Stop' : 'Play';
  }

  function stopPlaying() {
    const old = playing;
    playing = null;
    old?.stop();
    showPlaying(false);
  }

  function startPlaying() {
    const buffer = ctx.createBuffer(1, phrase.samples.length, phrase.sampleRate);
    buffer.copyToChannel(phrase.samples, 0);
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(ctx.destination);
    node.addEventListener('ended', () => { if (playing === node) stopPlaying(); });
    ctx.resume();
    node.start();
    playing = node;
    showPlaying(true);
  }

  // Until site.config.json has the address of the Etsy listing, the customer can only keep the code.
  const shop = orderBox.dataset.orderUrl;
  orderLink.hidden = !shop;
  if (shop) orderLink.href = shop;
  orderLead.textContent = shop
    ? 'Copy your code, then paste it into the personalisation box on Etsy.'
    : 'Orders open soon. Copy your code now and keep it safe. You will need it to order this print.';

  function openOrder() {
    code.value = toCode(style(), values);
    copied.textContent = '';
    orderBox.showModal();
  }

  async function copyCode() {
    code.select(); // the customer can still copy by hand if the browser refuses
    try {
      await navigator.clipboard.writeText(code.value);
      copied.textContent = 'Copied.';
    } catch {
      copied.textContent = 'Your browser did not copy it. Copy the code by hand.';
    }
  }

  record.addEventListener('click', () => {
    const { state } = app.dataset;
    if (state === 'recording') recording.stop();
    else if (state !== 'starting' && state !== 'working') start();
  });
  play.addEventListener('click', () => (playing ? stopPlaying() : startPlaying()));
  order.addEventListener('click', openOrder);
  orderClose.addEventListener('click', () => orderBox.close());
  for (const el of [copy, orderLink]) el.addEventListener('click', copyCode);
  again.addEventListener('click', startAgain);
  radios.forEach((r) => r.addEventListener('change', () => { live.setStyle(style()); if (phrase) draw(); }));
  for (const el of [picks, record, play, order, again]) el.hidden = false;
  live.setStyle(style()); // a browser can restore the last choice when the page reloads
  reset(WELCOME);
}
