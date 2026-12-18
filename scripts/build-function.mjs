import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Bundle the Express API into one CommonJS file for Netlify Functions.
await build({
  entryPoints: [path.join(root, 'server', 'src', 'netlify.ts')],
  outfile: path.join(root, 'netlify', 'functions', 'api.js'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  logLevel: 'info',
});
