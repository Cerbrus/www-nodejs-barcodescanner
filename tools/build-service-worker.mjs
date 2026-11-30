import { build } from 'esbuild';

const ENTRY = 'apps/product-front/src/sw/main.ts';
const OUTPUT = process.argv[2] ?? 'dist/apps/product-front-sw/sw.js';

await build({
    entryPoints: [ENTRY],
    outfile: OUTPUT,
    bundle: true,
    format: 'iife',
    target: 'es2020',
    minify: true,
    logLevel: 'warning'
});
