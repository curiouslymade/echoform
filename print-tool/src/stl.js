// Writes the parts of a model as one binary STL file.
const HEADER = 80;
const PER_TRIANGLE = 50;

export function makeStl(parts) {
  const faces = parts.flat();
  const floor = faces.reduce((low, f) => Math.min(low, f[0][1], f[1][1], f[2][1]), Infinity); // moves everything to y = 0 and up
  const buffer = new ArrayBuffer(HEADER + 4 + faces.length * PER_TRIANGLE);
  new Uint8Array(buffer).set(new TextEncoder().encode('Echoform. Units: millimetres.'));
  const view = new DataView(buffer);
  view.setUint32(HEADER, faces.length, true);
  let at = HEADER + 4;
  const put = (x, y, z) => { for (const v of [x, y, z]) { view.setFloat32(at, v, true); at += 4; } };
  for (const [a, b, c] of faces) {
    const u = b.map((v, k) => v - a[k]);
    const w = c.map((v, k) => v - a[k]);
    const normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const length = Math.hypot(...normal) || 1;
    put(...normal.map((v) => v / length));
    for (const [x, y, z] of [a, b, c]) put(x, y - floor, z);
    at += 2; // the attribute count stays 0
  }
  return buffer;
}
