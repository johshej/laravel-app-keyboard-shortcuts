// Minimal zero-dep bundler that emits an IIFE (window.KeyboardShortcuts)
// and a CommonJS file from src/shortcuts.js. No external tooling required.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/shortcuts.js'), 'utf8');

// Strip ESM export keywords so we can wrap the body for IIFE/CJS.
const body = src
    .replace(/^export\s+function\s+/m, 'function ')
    .replace(/^export\s+default\s+initShortcuts;\s*$/m, '');

const iife = `;(function (root) {
${body}
  root.KeyboardShortcuts = { initShortcuts: initShortcuts };
})(typeof window !== 'undefined' ? window : globalThis);
`;

const cjs = `'use strict';
${body}
module.exports = { initShortcuts: initShortcuts };
module.exports.default = initShortcuts;
`;

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/shortcuts.iife.js'), iife);
fs.writeFileSync(path.join(root, 'dist/shortcuts.cjs.js'), cjs);

console.log('Wrote dist/shortcuts.iife.js and dist/shortcuts.cjs.js');
