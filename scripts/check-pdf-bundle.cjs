const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const tracePath = path.join(root, '.next/server/pages/api/generate-pdf.js.nft.json');
const assetDir = path.join(root, 'node_modules/@sparticuz/chromium/bin');
const assets = fs.readdirSync(assetDir, { withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.br'))
  .map(entry => entry.name)
  .sort();

assert.ok(assets.includes('chromium.br'), 'Installed Chromium package is missing chromium.br');

const tracedFiles = new Set(JSON.parse(fs.readFileSync(tracePath, 'utf8')).files
  .map(file => path.resolve(path.dirname(tracePath), file)));
const missing = assets.filter(asset => !tracedFiles.has(path.join(assetDir, asset)));

assert.deepEqual(missing, [], 'PDF deployment trace is missing required Chromium assets');
console.log('PDF deployment trace includes: ' + assets.join(', '));
