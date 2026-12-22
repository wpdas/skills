// Run with: node --test tests/keep-awake/*.test.mjs
// Uses a fake caffeinate / systemd-inhibit first in PATH, so it runs without touching the system's power settings.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/keep-awake/scripts/awake.mjs', import.meta.url));
const tool = process.platform === 'darwin' ? 'caffeinate' : 'systemd-inhibit';
let root, env;

const run = (args, extra = {}) => spawnSync(process.execPath, [script, ...args], { env: { ...env, ...extra }, encoding: 'utf8' });
const ok = (...args) => { const r = run(args); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const start = (...args) => ok('start', ...args).split(' ')[0];
const calls = () => fs.readFileSync(path.join(root, 'calls'), 'utf8').trim().split('\n');
const until = async (check, ms = 5000) => {
  const end = Date.now() + ms;
  while (!check()) { assert.ok(Date.now() < end, 'timed out'); await new Promise(r => setTimeout(r, 50)); }
};
const fake = body => {
  fs.writeFileSync(path.join(root, 'bin', tool), `#!/bin/sh\necho "$*" >> "${root}/calls"\n${body}\n`, { mode: 0o755 });
};
const working = `while [ "$1" != "${process.execPath}" ]; do shift; done\nexec "$@"`;

describe('awake.mjs', { skip: process.platform === 'win32' && 'the fake tool is a shell script' }, () => {
  before(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'awake-')));
    fs.mkdirSync(path.join(root, 'bin'));
    fake(working);
    env = { ...process.env, TMPDIR: root, PATH: `${root}/bin:${process.env.PATH}` };
  });
  afterEach(() => { run(['stop', '--all']); fake(working); fs.rmSync(path.join(root, 'calls'), { force: true }); });
  after(() => fs.rmSync(root, { recursive: true, force: true }));

  it('starts, reports and stops', () => {
    const id = start();
    assert.match(ok('status'), new RegExp(`^${id} on, system only`));
    assert.equal(ok('stop', id), `${id} stopped`);
    assert.equal(ok('status'), 'keep-awake is off');
  });

  it('stops only the id it is given', () => {
    const [a, b] = [start(), start()];
    ok('stop', a);
    assert.match(ok('status'), new RegExp(`^${b} on`));
    assert.doesNotMatch(ok('status'), new RegExp(a));
  });

  it('refuses to stop without saying which one', () => {
    start();
    assert.equal(run(['stop']).status, 1);
    assert.match(ok('status'), / on, /);
  });

  it('keeps the display on only when asked', { skip: process.platform !== 'darwin' }, () => {
    start(); start('--display');
    assert.deepEqual(calls().map(c => c.split(' ')[0]), ['-i', '-di']);
  });

  it('ends when the owner process exits', async () => {
    const owner = spawn('sleep', ['60']);
    start('--pid', String(owner.pid));
    owner.kill();
    await until(() => ok('status') === 'keep-awake is off');
  });

  it('ends when the time is up', async () => {
    const id = start();
    ok('stop', id);
    // Shortest --for is a minute, so write a state that is about to expire and hold it.
    const file = path.join(root, `agent-keep-awake-${process.getuid()}`, 'aaaaaa.json');
    fs.writeFileSync(file, JSON.stringify({ id: 'aaaaaa', owner: null, until: Date.now() + 500, cwd: root }));
    const r = spawnSync(process.execPath, [script, 'hold', file], { env, timeout: 5000 });
    assert.equal(r.status, 0);
    assert.equal(fs.existsSync(file), false);
  });

  it('forgets a process that was killed', () => {
    const id = start();
    const { pid } = JSON.parse(fs.readFileSync(path.join(root, `agent-keep-awake-${process.getuid()}`, `${id}.json`), 'utf8'));
    process.kill(pid, 'SIGKILL');
    return until(() => ok('status') === 'keep-awake is off');
  });

  it('fails with the reason when the system tool fails', () => {
    fake('echo "Access denied" >&2; exit 1');
    const r = run(['start']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Access denied/);
    assert.equal(ok('status'), 'keep-awake is off');
  });

  it('falls back to the idle lock when the sleep lock is denied', { skip: process.platform !== 'linux' }, () => {
    fake(`case "$1" in *sleep*) echo denied >&2; exit 1;; esac\n${working}`);
    start();
    assert.equal(calls().length, 2);
  });

  it('works without a process list, as in the Codex sandbox', () => {
    fs.writeFileSync(path.join(root, 'bin/ps'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    try {
      const r = run(['start'], { CLAUDE_PID: '' });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /only the time limit applies/);
    } finally { fs.rmSync(path.join(root, 'bin/ps')); }
  });

  for (const args of [['--for', '0h'], ['--for', '8'], ['--for'], ['--pid', '1'], ['--pid', 'x'], ['--nope']]) {
    it(`rejects ${args.join(' ')}`, () => assert.equal(run(['start', ...args]).status, 1));
  }
});
