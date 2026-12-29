// Run with: node --test tests/brand-kit/*.test.mjs
// The first run installs the two packages the script needs in the system's temporary folder; without a network the tests
// that draw are skipped.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/brand-kit/scripts/logo.mjs', import.meta.url));
const tools = path.join(os.tmpdir(), 'brand-kit-test-tools');
const packages = ['@resvg/resvg-js@2', 'fontkit@2', '@fontsource/inter@5'];
if (!fs.existsSync(`${tools}/done`)) {
  fs.mkdirSync(tools, { recursive: true });
  const { status } = spawnSync('npm', ['install', '--prefix', tools, '--no-audit', '--no-fund', '--silent', ...packages], { shell: process.platform === 'win32' });
  if (status === 0) fs.writeFileSync(`${tools}/done`, '');
}
const skip = !fs.existsSync(`${tools}/done`) && 'the packages could not be installed';

const FONT = `${tools}/node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2`;
const MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="currentColor"><rect width="100" height="100"/></svg>';
let root, folders = 0;
const run = (...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd: root });
  return { status, out: stdout + stderr };
};
/** A folder with a logo.json and the marks given, under one that has the packages. */
const project = (config, marks = { 'mark.svg': MARK }) => {
  const dir = path.join(root, `p${folders++}`);
  fs.mkdirSync(dir);
  fs.writeFileSync(`${dir}/logo.json`, JSON.stringify({ name: 'Example', ...config }));
  for (const [name, content] of Object.entries(marks)) fs.writeFileSync(`${dir}/${name}`, content);
  return dir;
};
const built = config => {
  const dir = project(config);
  const { status, out } = run('build', `${dir}/logo.json`);
  assert.equal(status, 0, out);
  return dir;
};
const pixel = (file, x, y) => {
  const { Resvg } = createRequire(`${tools}/x.js`)('@resvg/resvg-js');
  const data = fs.readFileSync(file);
  const width = data.readUInt32BE(16), height = data.readUInt32BE(20);
  const image = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">` +
    `<image width="${width}" height="${height}" xlink:href="data:image/png;base64,${data.toString('base64')}"/></svg>`).render();
  return [...image.pixels.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
};
const size = file => { const data = fs.readFileSync(file); return [data.readUInt32BE(16), data.readUInt32BE(20)]; };

describe('logo.mjs', { skip }, () => {
  before(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-'));
    fs.symlinkSync(`${tools}/node_modules`, `${root}/node_modules`, 'junction');
  });
  after(() => fs.rmSync(root, { recursive: true, force: true }));

  it('builds every icon in its size', () => {
    const dir = built({ background: '#5b21b6' });
    const sizes = { 'favicon-32': 32, 'apple-touch-icon': 180, 'icon-192': 192, 'icon-512': 512, 'icon-maskable-512': 512, 'badge-96': 96 };
    for (const [name, side] of Object.entries(sizes)) assert.deepEqual(size(`${dir}/public/${name}.png`), [side, side], name);
    const ico = fs.readFileSync(`${dir}/public/favicon.ico`);
    assert.deepEqual([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6], ico[22], ico[38]], [1, 3, 16, 32, 48]);
    assert.ok(!fs.existsSync(`${dir}/public/og-image.png`), 'there is no name to write without a font');
  });

  it('rounds the icon of the web and fills the ones the system crops', () => {
    const dir = built({ background: '#5b21b6' });
    assert.equal(pixel(`${dir}/public/icon-512.png`, 0, 0)[3], 0);
    for (const name of ['apple-touch-icon', 'icon-maskable-512']) assert.deepEqual(pixel(`${dir}/public/${name}.png`, 0, 0), [91, 33, 182, 255], name);
  });

  it('centers what the mark draws, whatever its viewBox', () => {
    const dir = project({}, { 'mark.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -20 900 400"><rect x="300" y="40" width="100" height="100" fill="currentColor"/></svg>' });
    assert.equal(run('build', `${dir}/logo.json`).status, 0);
    const icon = `${dir}/public/icon-512.png`;
    // 58% of 512 is 297: from 107.5 to 404.5.
    for (const at of [112, 400]) assert.deepEqual([pixel(icon, at, 256), pixel(icon, 256, at)], [[255, 255, 255, 255], [255, 255, 255, 255]]);
    for (const at of [103, 409]) assert.deepEqual([pixel(icon, at, 256), pixel(icon, 256, at)], [[91, 33, 182, 255], [91, 33, 182, 255]]);
  });

  it('writes the name as outlines, in each color', () => {
    const dir = built({ background: '#5b21b6', wordmark: { font: FONT } });
    const read = name => fs.readFileSync(`${dir}/${name}.svg`, 'utf8');
    assert.match(read('logo'), /<title>Example<\/title>.*id="mark".*id="wordmark" fill="currentColor"/s);
    assert.match(read('logo-color'), /id="wordmark" fill="#5b21b6"/);
    assert.doesNotMatch(read('logo') + read('logo-white'), /<text|font-family|NaN/);
    assert.deepEqual(size(`${dir}/public/og-image.png`), [1200, 630]);
    // The art made by hand stays when the logo is built again.
    fs.writeFileSync(`${dir}/public/og-image.png`, 'art');
    fs.writeFileSync(`${dir}/logo.json`, JSON.stringify({ ...JSON.parse(fs.readFileSync(`${dir}/logo.json`, 'utf8')), preview: false }));
    assert.equal(run('build', `${dir}/logo.json`).status, 0);
    assert.equal(fs.readFileSync(`${dir}/public/og-image.png`, 'utf8'), 'art');
  });

  it('leaves room for the letters that go below or above the mark', () => {
    const height = name => Number(/viewBox="0 0 \S+ (\S+)"/.exec(fs.readFileSync(`${built({ name, wordmark: { font: FONT } })}/logo.svg`, 'utf8'))[1]);
    assert.equal(height('Sun'), 296);
    assert.ok(height('Egg') > 296);
    assert.ok(height('Égg') > height('Egg'));
  });

  it('writes the icons of the stores, with no transparency for Apple', () => {
    const dir = built({ background: '#5b21b6', store: 'store' });
    const apple = `${dir}/store/app-store-1024.png`;
    assert.deepEqual(size(apple), [1024, 1024]);
    assert.equal(fs.readFileSync(apple)[25], 2); // RGB
    assert.deepEqual(pixel(apple, 2, 2), [0x5b, 0x21, 0xb6, 255]);
    assert.deepEqual(pixel(apple, 512, 512), [255, 255, 255, 255]);
    assert.deepEqual(size(`${dir}/store/google-play-512.png`), [512, 512]);
  });

  it('refuses a name the font cannot write', () => {
    const dir = project({ name: '日本', wordmark: { font: FONT } });
    assert.match(run('build', `${dir}/logo.json`).out, /does not have every letter/);
  });

  it('refuses a mark the circle would cut', () => {
    const dir = project({ markSize: 0.8 });
    const { status, out } = run('build', `${dir}/logo.json`);
    assert.equal(status, 1);
    assert.match(out, /would cut the mark/);
    assert.ok(!fs.existsSync(`${dir}/public`), 'nothing is left half made');
  });

  it('refuses what does not stay the same everywhere', () => {
    const cases = {
      'has <text>': '<text>a</text>', 'has an image': '<image href="data:x"/>', 'has a filter': '<filter id="f"/>',
      'has a script': '<rect onload="x()"/>', 'outside the file': '<use href="https://example.com/x.svg#a"/>', 'draws nothing': '',
    };
    for (const [reason, inner] of Object.entries(cases)) {
      const dir = project({}, { 'mark.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9">${inner}</svg>` });
      const { status, out } = run('build', `${dir}/logo.json`);
      assert.equal(status, 1, reason);
      assert.ok(out.includes(reason), `${reason}: ${out}`);
    }
  });

  it('puts the marks of a round on one sheet, without mixing their gradients', () => {
    const gradient = color => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><linearGradient id="a"><stop stop-color="${color}"/></linearGradient></defs><rect width="10" height="10" fill="url(#a)"/></svg>`;
    const dir = project({ background: { angle: 90, stops: ['#000000', '#ffffff'] } }, { '1-red.svg': gradient('#ff0000'), '2-green.svg': gradient('#00ff00'), '10-last.svg': MARK, 'notes.svg': 'x' });
    const { status, out } = run('sheet', dir);
    assert.equal(status, 0, out);
    assert.deepEqual(out.match(/^\S+\.svg/gm), ['1-red.svg', '2-green.svg', '10-last.svg']);
    assert.deepEqual(size(`${dir}/sheet.png`), [1560, 56 + 3 * 250]);
    assert.deepEqual(pixel(`${dir}/sheet.png`, 1015, 186), [255, 0, 0, 255]);
    assert.deepEqual(pixel(`${dir}/sheet.png`, 1015, 436), [0, 255, 0, 255]);
  });

  it('says what is missing', () => {
    assert.match(run('sheet', project({})).out, /No marks in/);
    assert.match(run('build', `${project({ name: '' })}/logo.json`).out, /"name" is missing/);
    assert.equal(run().status, 1);
    assert.equal(run('--help').status, 0);
  });
});
