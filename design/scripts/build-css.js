import { mkdir, writeFile } from 'node:fs/promises';
import { toCss } from '../src/css.js';

// Relative to this file, so the command works from any folder.
const folder = new URL('../dist/', import.meta.url);

await mkdir(folder, { recursive: true });
await writeFile(new URL('tokens.css', folder), toCss());
console.log('Wrote design/dist/tokens.css');
