/*
 * Builds the game for publishing: one self-contained release/index.html with the minified script inside it.
 * One small file means one request, nothing else to upload, and nothing stale left behind.
 * Run with "npm run release". For day-to-day work use "npm run watch", which is instant and keeps source maps.
 */
import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const OUT_DIR = 'release';
const started = Date.now();

const result = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  minify: true,
  target: 'es2021',
  format: 'iife',
  legalComments: 'none',
  write: false,
});
// A "</script" inside the code would end the tag early.
const script = (result.outputFiles[0]?.text ?? '').trim().replaceAll('</script', '<\\/script');

const page = await readFile('index.html', 'utf8');
const SCRIPT_TAG = /<!--.*?-->\s*<script src="dist\/heartwood\.js"><\/script>/s;
if (!SCRIPT_TAG.test(page)) throw new Error('index.html no longer has the script tag this build replaces.');
const html = page
  .replace(SCRIPT_TAG, () => `<script>${script}</script>`)
  .replace(/>\s+</g, '><')
  .replace(/\n+/g, '')
  .trim();

await rm(OUT_DIR, { recursive: true, force: true });
await mkdir(OUT_DIR);
await writeFile(`${OUT_DIR}/index.html`, html);

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
console.log(
  `release/index.html  ${kb(html.length)}  (gzip ${kb(gzipSync(html).length)}, brotli ${kb(brotliCompressSync(html).length)})  in ${Date.now() - started} ms`,
);
