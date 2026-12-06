// Builds the Newgrounds version of Size It Up into dist/newgrounds/ and dist/size-it-up-newgrounds.zip.
//
//   node tools/build-newgrounds.mjs
//
// It starts from the CrazyGames build (one-screen layout, no outside links, no pop-culture characters), takes the
// CrazyGames SDK out, and adds one plain link to sizeit.games. A patch that no longer matches stops the build.
import { readFileSync, writeFileSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'newgrounds');
const zip = join(root, 'dist', 'size-it-up-newgrounds.zip');

execFileSync(process.execPath, [join(root, 'tools', 'build-crazygames.mjs')], { stdio: 'ignore' });
rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'dist', 'crazygames'), out, { recursive: true });

const read = p => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
function patch(text, from, to, label) {
  if (typeof from === 'string' ? !text.includes(from) : !from.test(text)) throw new Error(`Patch no longer matches: ${label}`);
  return text.replace(from, to);
}

let html = read(join(out, 'index.html'));
html = patch(html, '  <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n', '', 'CrazyGames SDK tag');
// the CG wrapper is safe without the SDK (calls do nothing, ads just continue), so cg-sdk.js stays
html = patch(html, '  <dialog id="helpDlg">',
  '  <p class="ng-more"><a href="https://sizeit.games/" target="_blank" rel="noopener">More free daily games at sizeit.games</a></p>\n\n  <dialog id="helpDlg">', 'link back');
writeFileSync(join(out, 'index.html'), html);

let css = read(join(out, 'style.css'));
css += '\n/* Newgrounds build */\n.ng-more { text-align: center; margin: 18px 0 24px; font-size: .95rem; }\n.ng-more a { color: inherit; text-decoration: underline; }\n';
writeFileSync(join(out, 'style.css'), css);

// the only outside address allowed is the link back
for (const f of ['index.html', 'objects.js', 'game.js', 'cg-common.js', 'cg-sdk.js', 'style.css']) {
  const t = read(join(out, f)).replace('https://sizeit.games/', '');
  const bad = (t.match(/https?:\/\/[^\s"'`)<]+/g) || []).filter(u => u !== 'http://www.w3.org/2000/svg');
  if (bad.length) throw new Error(`Outside link in ${f}: ${bad[0]}`);
}

if (existsSync(zip)) rmSync(zip);
execFileSync(process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar',
  // list the entries by name: "." would put "./" in front of every path and Newgrounds then cannot find index.html
  ['-a', '-c', '-f', zip, '-C', out, ...readdirSync(out)], { stdio: 'inherit' });
console.log(`Built ${out}\nZip: ${zip}`);
