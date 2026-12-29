import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/living-mascot/scripts/look.mjs', import.meta.url));
const templates = fileURLToPath(new URL('../../skills/living-mascot/templates', import.meta.url));
const run = (...args) => new Promise(resolve => {
  const child = spawn(process.execPath, [script, ...args]);
  let output = '';
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { output += data; });
  child.on('close', status => resolve({ status, output }));
});
const noChrome = !['/Applications/Google Chrome.app', '/Applications/Chromium.app', '/Applications/Microsoft Edge.app'].some(file => fs.existsSync(file))
  && !process.env.CHROME_PATH && spawnSync('which', ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']).stdout?.toString().trim() === '';
const withChrome = { skip: noChrome && 'no Chrome here', timeout: 60_000 };
const folder = t => {
  const made = fs.mkdtempSync(path.join(os.tmpdir(), 'look-test-'));
  t.after(() => fs.rmSync(made, { recursive: true, force: true }));
  fs.cpSync(templates, made, { recursive: true });
  return made;
};
const sizeOf = png => { const bytes = fs.readFileSync(png); return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]; };

test('refuses what it does not understand', async t => {
  assert.match((await run('--help')).output, /usage/);
  for (const [args, said] of [[[], /usage/], [['.', '--nothing'], /Unknown option/], [[os.tmpdir()], /demo\.html/], [['--trace', 'page.html'], /usage/],
    [[folder(t), '--ref', 'missing.png'], /does not exist/], [[folder(t), '--still', 'a.png', '--side', 'big'], /whole number/]]) {
    const { status, output } = await run(...args);
    assert.equal(status, 1, output);
    assert.match(output, said);
  }
});

test('photographs the sheet with a reference, and a still picture', withChrome, async t => {
  const work = folder(t);
  const still = path.join(work, 'still.png');
  const first = await run(work, '--still', still, '--side', '300');
  assert.equal(first.status, 0, first.output);
  assert.deepEqual(sizeOf(still), [300, 300]);
  const [plain, compared] = [path.join(work, 'plain.png'), path.join(work, 'compared.png')];
  await Promise.all([run(work, '--out', plain), run(work, '--ref', still, '--out', compared)]);
  assert.ok(sizeOf(compared)[1] > sizeOf(plain)[1] + 200, 'the reference is above the rest');
});

test('says why a shader does not build', withChrome, async t => {
  const work = folder(t);
  fs.writeFileSync(path.join(work, 'shader.js'), 'export const shader = `#version 300 es\nprecision highp float; void main() { nothing }`;');
  const { status, output } = await run(work, '--out', path.join(work, 'a.png'));
  assert.equal(status, 1);
  assert.match(output, /mascot:.*ERROR/s);
});

test('the trace tells a mascot born in its place from one that flies in', withChrome, async t => {
  const page = moves => `<!doctype html><button style="position:fixed;left:20px;top:20px"><canvas width="50" height="50"></canvas></button>
    ${moves ? '<script>setTimeout(() => { document.querySelector("button").style.left = "400px"; }, 500)</script>' : ''}`;
  const server = http.createServer((request, response) => response.writeHead(200, { 'content-type': 'text/html' }).end(page(request.url === '/late')));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const address = `http://127.0.0.1:${server.address().port}`;
  const [good, late] = await Promise.all([run('--trace', `${address}/`), run('--trace', `${address}/late`)]);
  assert.equal(good.status, 0, good.output);
  assert.match(good.output, /born in its place/);
  assert.equal(late.status, 1, late.output);
  assert.match(late.output, /seen in 2 places/);
});
