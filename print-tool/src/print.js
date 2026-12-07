// Turns the outlines of a waveform into solids to print. Each lies flat on the bed, so it needs no supports.
// Strands overlap, and the slicer joins them. All sizes are in millimetres.
import { COARSE, STEP, WAVE } from '../../src/shape.js';

// Gives one list of triangles for each outline. Each triangle is three [x, y, z] corners, anticlockwise from the outside.
export function makeParts(outlines) {
  const every = outlines.length > 1 ? COARSE : 1; // smooth strands do not need every column, which keeps the file small
  return outlines.map((o) => extrude(o, every));
}

function extrude({ top, bottom }, every) {
  const out = [];
  const quad = (a, b, c, d) => out.push([a, b, c], [a, c, d]);
  const p = (i, y, z) => [i * STEP, y, z];
  const high = WAVE.thickness;
  const end = top.length - 1;
  for (let i = 0; i < end; i += every) {
    const j = i + every;
    quad(p(i, bottom[i], high), p(j, bottom[j], high), p(j, top[j], high), p(i, top[i], high)); // front face
    quad(p(i, bottom[i], 0), p(i, top[i], 0), p(j, top[j], 0), p(j, bottom[j], 0));             // face on the bed
    quad(p(i, bottom[i], 0), p(j, bottom[j], 0), p(j, bottom[j], high), p(i, bottom[i], high)); // lower edge
    quad(p(j, top[j], 0), p(i, top[i], 0), p(i, top[i], high), p(j, top[j], high));             // upper edge
  }
  quad(p(0, top[0], 0), p(0, bottom[0], 0), p(0, bottom[0], high), p(0, top[0], high));                     // left end
  quad(p(end, bottom[end], 0), p(end, top[end], 0), p(end, top[end], high), p(end, bottom[end], high));     // right end
  return out;
}
