// Makes echoform-print.html: one file with everything in it, so that a double-click opens it, with no server.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(path(p), 'utf8');
const [result] = await build({
  configFile: false, root: path('.'), logLevel: 'warn',
  build: { write: false, lib: { entry: path('src/page.js'), formats: ['iife'], name: 'EchoformPrint' } },
});
const font = (name, file, weight) => `@font-face { font-family: "${name}"; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(path(`../public/fonts/${file}`)).toString('base64')}) format("woff2"); }`;
const style = [font('Jost', 'jost-latin.woff2', '400 600'), font('Poiret One', 'poiret-one-latin.woff2', 400), read('../src/tokens.css')].join('\n');
const script = result.output[0].code.replaceAll('</script', '<\/script');
// A function as the replacement keeps each "$" in the code as it is.
const html = read('src/page.html').replace('/*STYLE*/', () => style).replace('/*SCRIPT*/', () => script);
writeFileSync(path('echoform-print.html'), html);
console.log(`echoform-print.html: ${Math.round(html.length / 1024)} KB`);
