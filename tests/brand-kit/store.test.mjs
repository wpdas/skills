// Run with: node --test tests/brand-kit/*.test.mjs
// Opens the Chrome of the machine, headless; without it, or without a network the first time, the tests are skipped.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const skill = fileURLToPath(new URL('../../skills/brand-kit', import.meta.url));
const tools = path.join(os.tmpdir(), 'brand-kit-test-browser');
if (!fs.existsSync(`${tools}/done`)) {
  fs.mkdirSync(tools, { recursive: true });
  const { status } = spawnSync('npm', ['install', '--prefix', tools, '--no-audit', '--no-fund', '--silent', 'playwright-core@1'], { shell: process.platform === 'win32' });
  if (status === 0) fs.writeFileSync(`${tools}/done`, '');
}
let skip = !fs.existsSync(`${tools}/done`) && 'playwright-core could not be installed';
if (!skip) {
  const { chromium } = createRequire(`${tools}/x.js`)('playwright-core');
  try { await (await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' })).close(); } catch { skip = 'there is no Chrome'; }
}

let root, server, base, folders = 0;
// Not spawnSync: the server the script photographs is in this process.
const run = (command, dir) => new Promise(resolve => {
  const child = spawn(process.execPath, [`${skill}/scripts/store.mjs`, command, `${dir}/store.json`]);
  let out = '';
  child.stdout.on('data', data => { out += data; });
  child.stderr.on('data', data => { out += data; });
  child.on('close', status => resolve({ status, out }));
});
const project = config => {
  const dir = path.join(root, `p${folders++}`);
  fs.mkdirSync(`${dir}/shots`, { recursive: true });
  fs.copyFileSync(`${skill}/assets/store-art.html`, `${dir}/store-art.html`);
  fs.writeFileSync(`${dir}/store.json`, JSON.stringify(config));
  return dir;
};
const head = file => { const data = fs.readFileSync(file); return [data.readUInt32BE(16), data.readUInt32BE(20), data[25]]; }; // the last, 2, is no alpha

describe('store.mjs', { skip }, () => {
  before(async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'store test '));
    fs.symlinkSync(`${tools}/node_modules`, `${root}/node_modules`, 'junction');
    server = http.createServer((request, response) => {
      if (request.url === '/private') return response.writeHead(302, { location: '/login' }).end();
      response.setHeader('content-type', 'text/html');
      response.end('<body style="margin:0;background:#1f7a4d"><div id="cookies" style="position:fixed;inset:0;background:red"></div>' +
        '<script>if (localStorage.getItem("seen") !== "1") document.title = "new"; else document.body.dataset.seen = 1</script>');
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => { server?.close(); fs.rmSync(root, { recursive: true, force: true }); });

  it('photographs the screens as each device, and says when the app led elsewhere', async () => {
    const dir = project({ shoot: { base, hide: ['#cookies'], localStorage: { seen: '1' }, flow: 'flow.mjs', screens: [{ name: 'home', path: '/' }, { name: 'private', path: '/private' }] } });
    fs.writeFileSync(`${dir}/flow.mjs`, `export default async ({ shoot }) => shoot('home-tablet', '/', { device: 'tablet', before: async page => {
      if (!await page.evaluate(() => document.body.dataset.seen)) throw new Error('localStorage did not reach the page');
      if (await page.locator('#cookies').isVisible()) throw new Error('the banner is there');
    } });`);
    const { status, out } = await run('shoot', dir);
    assert.equal(status, 0, out);
    const [width, height] = head(`${dir}/shots/home.png`);
    assert.equal(width, 1170);
    assert.ok(Math.abs(height - 2532) <= 1, `${height}`); // Chrome rounds it to either side
    assert.deepEqual(head(`${dir}/shots/home-tablet.png`).slice(0, 2), [2064, 2752]);
    assert.match(out, /led to \/login/);
    assert.equal(out.match(/led to/g).length, 1);
  });

  it('makes each art in the size of each slot, with no transparency', async () => {
    const all = { iphone: [1320, 2868], 'iphone-medium': [1206, 2622], ipad: [2064, 2752], 'apple-header': [3840, 1646], 'apple-search': [3840, 2560],
      'play-phone': [1080, 1920], 'play-tablet-7': [1440, 2560], 'play-tablet-10': [1800, 3200], 'play-feature': [1024, 500] };
    const dir = project({ sizes: Object.keys(all), arts: [{ name: '01', title: 'Know who is <em>thirsty</em>', sub: 'Every day.', shot: ['home', 'home'] }] });

    fs.writeFileSync(`${dir}/shots/home.png`, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
    const { status, out } = await run('render', dir);
    assert.equal(status, 0, out);
    for (const [name, size] of Object.entries(all)) assert.deepEqual(head(`${dir}/store/${name}/01.png`), [...size, 2], name);
    assert.ok(fs.existsSync(`${dir}/shots/sheet-iphone.png`));
  });

  it('says what went wrong in an art', async () => {
    const art = body => `<!doctype html><style>body{margin:0;font:60px Arial}</style>${body}`;
    const dir = project({ sizes: ['play-phone', 'apple-header'], arts: [
      { name: 'font', template: 'font.html', sizes: ['play-phone'] }, { name: 'much', template: 'much.html', sizes: ['play-phone'] },
      { name: 'out', template: 'out.html', sizes: ['play-phone'] }, { name: 'safe', template: 'safe.html', sizes: ['apple-header'] } ] });
    fs.writeFileSync(`${dir}/font.html`, art('<style>@font-face{font-family:B;src:url(gone.woff2)}</style><p style="font-family:B">a</p>'));
    fs.writeFileSync(`${dir}/much.html`, art(`<p data-copy>${'many words '.repeat(60)}</p>`));
    fs.writeFileSync(`${dir}/out.html`, art('<p data-copy style="position:absolute;left:1000px;white-space:nowrap">a long line</p>'));
    fs.writeFileSync(`${dir}/safe.html`, art('<p data-copy>corner</p>'));
    const { status, out } = await run('render', dir);
    assert.equal(status, 1);
    assert.match(out, /font\.png.*\n {2}did not load: .*gone\.woff2/);
    assert.match(out, /much\.png.*\n {2}the words take \d+%/);
    assert.match(out, /out\.png.*\n {2}"a long line" leaves/);
    assert.match(out, /safe\.png.*\n {2}"corner" is out of the safe area/);
  });

  it('says what is missing before opening the browser for nothing', async () => {
    assert.match((await run('render', project({ arts: [{ name: 'a', shot: 'none' }] }))).out, /shots\/none\.png does not exist/);
    assert.match((await run('render', project({ sizes: ['iphone-9'], arts: [{ name: 'a' }] }))).out, /"iphone-9" is not a size/);
    assert.match((await run('shoot', project({}))).out, /needs "base"/);
  });
});
