// Run with: node --test tests/brand-kit/*.test.mjs
// Uses a fake Chrome, so no browser is opened.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../skills/brand-kit/scripts/preview.mjs', import.meta.url));
let root;
const FAKE = `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
const value = name => args.find(arg => arg.startsWith(name + '='))?.slice(name.length + 1);
const page = fs.readFileSync(new URL(args.at(-1)), 'utf8');
fs.appendFileSync(process.env.CALLS, JSON.stringify({ size: value('--window-size'), out: value('--screenshot'), page }) + '\\n');
if (!page.includes('broken')) fs.writeFileSync(value('--screenshot'), 'png');
`;
const run = (...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8', cwd: root, env: { ...process.env, CHROME_PATH: `${root}/chrome`, CALLS: `${root}/calls` },
  });
  return { status, out: stdout + stderr };
};
const calls = () => fs.readFileSync(`${root}/calls`, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));

describe('preview.mjs', { skip: process.platform === 'win32' && 'the fake Chrome is a Unix script' }, () => {
  before(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'preview test ')));
    fs.writeFileSync(`${root}/chrome`, FAKE, { mode: 0o755 });
  });
  beforeEach(() => { fs.writeFileSync(`${root}/calls`, ''); fs.rmSync(`${root}/art`, { recursive: true, force: true }); fs.mkdirSync(`${root}/art`); });
  after(() => fs.rmSync(root, { recursive: true, force: true }));

  it('photographs one art at 1200 by 630', () => {
    fs.writeFileSync(`${root}/art/a.html`, 'one');
    const { status, out } = run('art/a.html', 'og.png');
    assert.equal(status, 0, out);
    assert.deepEqual(calls(), [{ size: '1200,630', out: `${root}/og.png`, page: 'one' }]);
  });

  it('photographs each art of a folder in order, and all of them on a sheet', () => {
    for (const name of ['10-c.html', '2-b.html', '1-a.html', 'notes.html']) fs.writeFileSync(`${root}/art/${name}`, name);
    assert.equal(run('art').status, 0);
    const made = calls();
    assert.deepEqual(made.map(call => path.basename(call.out)), ['1-a.png', '2-b.png', '10-c.png', 'sheet.png']);
    assert.equal(made.at(-1).size, '1190,1200');
    assert.equal(made.at(-1).page.match(/<img /g).length, 9);
  });

  it('fails when there is no photograph, without leaving the old one as if it were new', () => {
    fs.writeFileSync(`${root}/art/a.html`, 'broken');
    fs.writeFileSync(`${root}/old.png`, 'old');
    const { status, out } = run('art/a.html', 'old.png');
    assert.equal(status, 1);
    assert.match(out, /did not photograph/);
    assert.ok(!fs.existsSync(`${root}/old.png`));
  });

  it('says what is missing', () => {
    assert.match(run('art').out, /No art in/);
    assert.match(run('nowhere').out, /does not exist/);
    fs.writeFileSync(`${root}/art/a.html`, 'one');
    assert.equal(run('art/a.html').status, 1);
    assert.equal(run().status, 1);
  });
});
