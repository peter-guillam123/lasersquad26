// Bundles everything into one self-contained HTML file: play/index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
async function make() {
  const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, outdir: 'out', loader: { '.woff2': 'dataurl', '.woff': 'empty' }, legalComments: 'none' });
  const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text.replaceAll('</script', '<\\/script'), css = r.outputFiles.find((f) => f.path.endsWith('.css')).text;
  const html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
  mkdirSync('play', { recursive: true }); writeFileSync('play/index.html', html); return html;
}
const html = await make(); console.log(`play/index.html ${(html.length / 1024).toFixed(0)} KB`);
if (process.argv.includes('--serve')) createServer(async (q, s) => { s.setHeader('content-type', 'text/html'); try { s.end(await make()); } catch (e) { s.end(`<pre>${e.message}</pre>`); } }).listen(5173, () => console.log('http://localhost:5173/?dev'));
