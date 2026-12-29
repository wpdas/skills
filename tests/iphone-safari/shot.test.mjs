// Run with: node --test tests/iphone-safari/*.test.mjs
// Uses a fake xcrun and a fake safaridriver first in PATH, so it needs no Xcode and opens no simulator.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/iphone-safari/scripts/shot.mjs', import.meta.url));
let root;

const runtime = version => `com.apple.CoreSimulator.SimRuntime.iOS-${version}`;
const devices = (state = 'Shutdown') => ({
  [runtime('9-3')]: [{ name: 'iPhone 6s', udid: 'OLD', state: 'Shutdown' }],
  [runtime('26-4')]: [{ name: 'iPad Pro', udid: 'PAD', state: 'Shutdown' }, { name: 'iPhone 17', udid: 'NEW', state }],
  'com.apple.CoreSimulator.SimRuntime.watchOS-26-0': [{ name: 'Apple Watch', udid: 'WATCH', state: 'Booted' }],
});

const XCRUN = `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(3);
fs.appendFileSync(process.env.FAKE + '/calls', 'simctl ' + args.join(' ') + '\\n');
if (args[0] === 'list') console.log(JSON.stringify({ devices: JSON.parse(fs.readFileSync(process.env.FAKE + '/devices', 'utf8')) }));
if (args[0] === 'ui' && args.length === 3) console.log('light');
`;
const DRIVER = `#!${process.execPath}
const fs = require('node:fs');
const log = line => fs.appendFileSync(process.env.FAKE + '/calls', line + '\\n');
require('node:http').createServer((request, response) => {
  let body = '';
  request.on('data', part => body += part).on('end', () => {
    const { script = '', args = [] } = body ? JSON.parse(body) : {};
    log('driver ' + request.method + ' ' + request.url + (script.includes('.click()') ? ' click ' + args[0] : script.includes("'manual'") ? ' keyboard ' + args : ''));
    let value = null;
    if (request.url === '/session') value = process.env.REFUSES ? { error: 'session not created', message: 'already paired' } : { sessionId: 's1' };
    else if (script.startsWith('return !!')) value = args[0] !== '.never';
    else if (script.includes('inSight: ')) value = { inSight: 370, elements: Object.fromEntries(args[0].map(css => [css, { top: 1 }])) };
    if (process.env.HANGS && script.includes('inSight: ')) return;
    response.end(JSON.stringify({ value }));
  });
}).listen(Number(process.argv[3]), '127.0.0.1');
`;

const start = (args, env = {}) => spawn(process.execPath, [script, ...args], {
  cwd: root,
  env: { ...process.env, FAKE: root, IPHONE_SAFARI_ANY_OS: '1', PATH: `${root}/bin:${process.env.PATH}`, ...env },
});
const finished = child => new Promise(done => {
  let stdout = '', stderr = '';
  child.stdout.on('data', part => stdout += part);
  child.stderr.on('data', part => stderr += part);
  child.on('close', status => done({ status, stdout, stderr }));
});
const run = (args, env) => finished(start(args, env));
const calls = () => fs.readFileSync(`${root}/calls`, 'utf8').trim().split('\n');
const setDevices = value => fs.writeFileSync(`${root}/devices`, JSON.stringify(value));
const url = 'http://localhost:1/';

describe('shot.mjs', { skip: process.platform === 'win32' && 'the fake tools are Unix scripts' }, () => {
  before(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'iphone-')));
    fs.mkdirSync(`${root}/bin`);
    // Without a package.json near them the fakes are CommonJS.
    fs.writeFileSync(`${root}/bin/xcrun`, XCRUN, { mode: 0o755 });
    fs.writeFileSync(`${root}/bin/safaridriver`, DRIVER, { mode: 0o755 });
  });
  beforeEach(() => { fs.writeFileSync(`${root}/calls`, ''); setDevices(devices()); });
  after(() => fs.rmSync(root, { recursive: true, force: true }));

  it('photographs the newest iPhone, in order, and puts everything back', async () => {
    const { status, stdout, stderr } = await run([url, '--click', '#a', '--click', '#b', '--measure', '#c', '--theme', 'dark', '--out', 'x.png']);
    assert.equal(status, 0, stderr);
    const report = JSON.parse(stdout);
    assert.equal(report.device, 'iPhone 17');
    assert.equal(report.ios, '26.4');
    assert.equal(report.picture, `${root}/x.png`);
    assert.deepEqual(report.elements, { '#c': { top: 1 } });
    const made = calls();
    assert.deepEqual(made.filter(line => line.includes(' click ')).map(line => line.split(' ').at(-1)), ['#a', '#b']);
    assert.ok(!made.some(line => line.includes('keyboard')));
    assert.deepEqual(made.slice(-3), ['driver DELETE /session/s1', 'simctl ui NEW appearance light', 'simctl shutdown NEW']);
  });

  it('leaves on a simulator that was on', async () => {
    setDevices(devices('Booted'));
    assert.equal((await run([url])).status, 0);
    assert.ok(!calls().some(line => /simctl (boot|shutdown) /.test(line)));
  });

  it('tells the page how much the keyboard covers', async () => {
    await run([url, '--keyboard', '--covered', '300', '--bar', '50']);
    assert.ok(calls().some(line => line.endsWith('keyboard 300,50')));
  });

  it('ends the session and turns the simulator off when Safari refuses or it is interrupted', async () => {
    const refused = await run([url], { REFUSES: '1' });
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /already paired/);
    assert.equal(calls().at(-1), 'simctl shutdown NEW');

    fs.writeFileSync(`${root}/calls`, '');
    const child = start([url], { HANGS: '1' });
    const end = finished(child);
    while (!calls().some(line => line.includes('/url'))) await new Promise(done => setTimeout(done, 50));
    child.kill('SIGTERM');
    assert.equal((await end).status, 130);
    assert.deepEqual(calls().slice(-2), ['driver DELETE /session/s1', 'simctl shutdown NEW']);
  });

  it('says what is wrong with the options before touching a simulator', async () => {
    for (const args of [[], ['file:///x'], [url, '--nope'], [url, '--theme', 'blue'], [url, '--keyboard', '--covered', '10']]) {
      assert.equal((await run(args)).status, 1, args.join(' '));
    }
    assert.deepEqual(calls(), ['']);
    const { stderr } = await run([url, '--device', 'iPhone 99']);
    assert.match(stderr, /No simulator iPhone 99.*iPhone 17/);
  });
});
