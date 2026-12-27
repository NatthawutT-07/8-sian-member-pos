import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => fs.readFile(path.join(root, name), 'utf8');
const manifest = await read('android/app/src/main/AndroidManifest.xml');
assert.match(manifest, /8 เซียน POS V2/);
assert.match(manifest, /usesCleartextTraffic="false"/);
assert.match(manifest, /BLUETOOTH_CONNECT/);
assert.match(await read('android/app/build.gradle'), /applicationId 'com\.eightsian\.pos2'/);
const main = await read('android/app/src/main/java/com/eightsian/pos2/MainActivity.java');
assert.match(main, /Pos2Native/);
assert.match(main, /handler\.cancel\(\)/);
assert.match(main, /frame-src 'none'/);
const api = await read('android/app/src/main/java/com/eightsian/pos2/PosApi.java');
assert.match(api, /\/api\/pos2\//);
assert.doesNotMatch(api, /\/api\/pos\//);
assert.match(api, /__Host-pos2_session=/);
const html = await read('android/app/src/main/assets/web/index.html');
assert.doesNotMatch(html, /localhost|http:|src="\/assets/);
for (const match of html.matchAll(/(?:src|href)="(\.\/assets\/[^\"]+)"/g)) {
  await fs.access(path.join(root, 'android/app/src/main/assets/web', match[1]));
}
const print = await read('android/app/src/main/assets/web/android/print/index.html');
assert.match(print, /\.\.\/\.\.\/assets\//);
assert.match(
  await fs.readFile(path.join(root, '../frontend/src/features/pos2/receipt-document.js'), 'utf8'),
  /kind === 'MAIN'/,
);
assert.match(
  await read('android/app/src/main/java/com/eightsian/pos2/ThermalPage.java'),
  /WIDTH = 576/,
);
assert.match(await read('android/print/print.js'), /สแกนเพื่อสั่งอาหาร/);
console.log(
  'PASS: packaged Android assets, isolated app/API/session, asset-only bridge, HTTPS and unified receipt',
);
