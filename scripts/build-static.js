// scripts/build-static.js
// Builds the free static DEMO version of the site into dist/.
//
// Render static site settings:
//   Build Command:      node scripts/build-static.js
//   Publish Directory:  dist
//
// It copies public/ to dist/ and fills in __SITE_URL__ (used by link
// previews) from SITE_URL if you set it, otherwise from Render's own
// RENDER_EXTERNAL_URL. No npm install needed: this uses only Node built-ins.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'public');
const OUT = path.join(ROOT, 'dist');
const SITE_URL = (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });

let filled = 0;
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (fs.statSync(file).isDirectory()) { walk(file); continue; }
    if (!file.endsWith('.html')) continue;
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('__SITE_URL__')) continue;
    fs.writeFileSync(file, html.replace(/__SITE_URL__/g, SITE_URL));
    filled += 1;
  }
})(OUT);

// Static deploys are always the demo, whatever config.js says in the repo.
fs.writeFileSync(path.join(OUT, 'js', 'config.js'), "window.SITE_MODE = 'demo';\n");

console.log(`Static demo built in dist/ (site URL: ${SITE_URL || 'not set'}; ${filled} page(s) filled in).`);
if (!SITE_URL) console.log('Tip: set SITE_URL so link previews show the logo image.');
