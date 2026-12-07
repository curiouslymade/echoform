// The order code: a waveform written as text. The customer pastes it into the order, and the print tool
// draws the same waveform from it. It holds how loud each part of the phrase is. It cannot give back the voice.
//
//   EF1        the version. If shape.js changes how a code looks, use EF2, so that an old code keeps its shape.
//   S          the style
//   100 marks  the loudness of each part, from 0 to 31
//   3 marks    a check, to find a mark that is wrong or missing
export const VALUES = 100;
const VERSION = 'EF1';
const LETTERS = { spikes: 'S', flare: 'F', ribbon: 'R', bars: 'B', strands: 'T' };
const MARKS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, because they look like other marks
const TOP = MARKS.length - 1;
const CURVE = 0.6; // gives quiet sounds more of the 32 steps
const CHECK = 3;

// "kind" is one of: none, short, wrong.
export class CodeError extends Error {
  constructor(kind) { super(kind); this.kind = kind; }
}

function check(text) {
  let sum = 0;
  for (const mark of text) sum = (sum * 31 + MARKS.indexOf(mark) + 1) % 32749; // a prime number below 32 * 32 * 32
  return MARKS[sum >> 10] + MARKS[(sum >> 5) & 31] + MARKS[sum & 31];
}

// "values" is VALUES numbers from 0 to 1.
export function toCode(style, values) {
  const body = LETTERS[style] + values.map((v) => MARKS[Math.round(TOP * v ** CURVE)]).join('');
  return VERSION + body + check(body);
}

// Finds the code in any text, for example "My code is EF1S... thank you". Gives { style, values }.
export function fromCode(text) {
  const found = text.toUpperCase().replace(/[\s-]/g, '').match(/EF[1IL]([SFRBT])([0-9A-Z]*)/);
  if (!found) throw new CodeError('none');
  const [, letter, rest] = found;
  if (rest.length < VALUES + CHECK) throw new CodeError('short');
  const marks = rest.slice(0, VALUES + CHECK).replaceAll('O', '0').replace(/[IL]/g, '1');
  const body = marks.slice(0, VALUES);
  if (check(letter + body) !== marks.slice(VALUES)) throw new CodeError('wrong');
  return {
    style: Object.keys(LETTERS).find((k) => LETTERS[k] === letter),
    values: [...body].map((mark) => (MARKS.indexOf(mark) / TOP) ** (1 / CURVE)),
  };
}
