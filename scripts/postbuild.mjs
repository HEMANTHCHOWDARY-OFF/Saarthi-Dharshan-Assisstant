import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const required = [
  'manifest.json',
  'dashboard.html',
  'popup.html',
  'sandbox.html',
  'background.js',
  'content.js',
  'icons/icon16.png',
  'icons/icon32.png',
  'icons/icon48.png',
  'icons/icon128.png',
];

const missing = required.filter((file) => !fs.existsSync(path.join(distDir, file)));
if (missing.length > 0) {
  console.error('Postbuild check failed. Missing files:', missing);
  process.exit(1);
}

// Verify manifest integrity
const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf8'));
console.log(`Build verified: ${manifest.name} v${manifest.version} (MV${manifest.manifest_version}) in dist/`);
