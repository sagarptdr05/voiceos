// Renders preview stills at given frames: node scripts/stills.mjs 100 900 1500
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const out = process.env.STILLS_DIR ?? path.join(root, 'out', 'stills');
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public') });
const browserExecutable = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const composition = await selectComposition({ serveUrl, id: 'VoiceOSDemo', browserExecutable });
for (const fr of process.argv.slice(2).map(Number)) {
  await renderStill({ composition, serveUrl, frame: fr, output: path.join(out, `f${String(fr).padStart(4, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 80, scale: 0.5, browserExecutable });
  console.log('still', fr);
}
