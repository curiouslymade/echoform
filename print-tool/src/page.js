// The print tool: paste an Echoform code, look at the waveform, and save the print file.
import { fromCode, toCode } from '../../src/code.js';
import { STYLES, WAVE, makeOutlines, outlinePath } from '../../src/shape.js';
import { makeParts } from './print.js';
import { makeStl } from './stl.js';

const ERRORS = {
  none: 'There is no Echoform code here. A code starts with EF1.',
  short: 'This code is not complete. Copy all of it.',
  wrong: 'This code has a mistake in it. Copy it again.',
};
const $ = (id) => document.getElementById(id);
let order = null; // { style, outlines, name }

function read() {
  order = null;
  let message = '';
  if ($('text').value.trim()) {
    try {
      const { style, values } = fromCode($('text').value);
      order = { style, outlines: makeOutlines(values, style), name: `echoform-${style}-${toCode(style, values).slice(-3)}.stl` };
      message = `${STYLES[style].name}, ${WAVE.width} × ${WAVE.height} × ${WAVE.thickness} mm.${STYLES[style].fine ? ' The lines are thin, so this style needs a back panel.' : ''}`;
    } catch (e) {
      if (!ERRORS[e.kind]) throw e;
      message = ERRORS[e.kind];
    }
  }
  $('shape').setAttribute('d', order ? order.outlines.map((o) => outlinePath(o)).join('') : '');
  $('message').textContent = message;
  $('save').disabled = !order;
}

function save() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([makeStl(makeParts(order.outlines))], { type: 'model/stl' }));
  link.download = order.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  $('message').textContent = `Saved ${order.name} in your downloads.`;
}

$('text').addEventListener('input', read);
$('save').addEventListener('click', save);
read(); // a browser can restore the text when the page reloads
