import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';

const outFile = path.resolve('dist-server/index.mjs');
await fs.mkdir(path.dirname(outFile), { recursive: true });

await build({
  entryPoints: [path.resolve('server/index.ts')],
  outfile: outFile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: false,
  minify: true,
  external: ['bufferutil', 'utf-8-validate'],
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
});

console.log(`Built ${path.relative(process.cwd(), outFile)}`);
