// Run with: node --test tests/agent-squad/*.test.mjs
// Effort and step limit of the generated agents. Effort in OpenCode is a variant in the model id. A fake `opencode` in PATH stands in for the real model list.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const render = fileURLToPath(new URL('../../skills/agent-squad/scripts/render.mjs', import.meta.url));
const MODELS = { data: [
  { providerID: 'local', id: 'm', variants: [{ id: 'off' }, { id: 'low' }, { id: 'high' }] },
  { providerID: 'local', id: 'plain', variants: [] },
] };
let tmp, bin, empty, n = 0;

before(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'squad-effort-')));
  bin = path.join(tmp, 'bin'); empty = path.join(tmp, 'empty');
  fs.mkdirSync(bin); fs.mkdirSync(empty);
  fs.writeFileSync(path.join(tmp, 'models.json'), JSON.stringify(MODELS));
  fs.writeFileSync(path.join(bin, 'opencode'), `#!/bin/sh\necho "$*" >> '${tmp}/calls'\nif [ -f '${tmp}/cold' ]; then /bin/rm '${tmp}/cold'; echo '{"data":[]}'; exit; fi\n/bin/cat '${tmp}/models.json'\n`, { mode: 0o755 });
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

// Renders `roles` in a new project. Returns the output and a reader for the generated files.
function run(roles, { harnesses = ['opencode'], PATH = bin, limits, status = 0 } = {}) {
  const root = path.join(tmp, `p${n++}`);
  fs.mkdirSync(path.join(root, '.squad'), { recursive: true });
  fs.writeFileSync(path.join(root, '.squad/squad.json'), JSON.stringify({ version: 1, harnesses, limits, tracker: { type: 'local' }, roles: { coordinator: {}, ...roles } }));
  const r = spawnSync(process.execPath, [render, '--project', root], { encoding: 'utf8', env: { ...process.env, PATH } });
  assert.equal(r.status, status, r.stderr);
  const read = f => fs.readFileSync(path.join(root, f), 'utf8');
  return { root, out: r.stdout, err: r.stderr, read, model: id => read(`.opencode/agents/${id}.md`).match(/^model: "(.*)"$/m)?.[1] };
}
const native = (model, effort) => ({ developer: { models: { opencode: model }, effort } });
const relay = (m, role = {}) => ({ developer: { models: { 'claude-code': { via: 'opencode', ...m } }, ...role } });
const relayed = roles => {
  const p = run(roles, { harnesses: ['claude-code'] });
  return { ...p, flag: p.read('.claude/agents/developer.md').match(/opencode run .* -m (\S+)/)[1], worker: p.model('developer-worker') };
};

describe('native role', () => {
  it('adds the effort as a variant', () => {
    const p = run(native('local/m', 'high'));
    assert.equal(p.model('developer'), 'local/m#high');
    assert.doesNotMatch(p.out, /developer \(/);
  });
  it('keeps a variant already in the model, and says the effort is not used', () => {
    const p = run(native('local/m#low', 'high'));
    assert.equal(p.model('developer'), 'local/m#low');
    assert.match(p.out, /developer \(opencode\): effort "high" not used/);
  });
  it('changes nothing without an effort', () => {
    const p = run(native('local/m'));
    assert.equal(p.model('developer'), 'local/m');
    assert.doesNotMatch(p.out, /developer \(/);
  });
  it('reports an effort with no model to add it to', () => {
    const p = run({ developer: { effort: 'high' } });
    assert.equal(p.model('developer'), undefined);
    assert.match(p.out, /developer \(opencode\): effort "high" not applied.*no model set/);
  });
});

describe('relay', () => {
  it('adds the effort to the command and to the worker file', () => {
    const p = relayed(relay({ model: 'local/m', effort: 'high' }));
    assert.deepEqual([p.flag, p.worker], ['local/m#high', 'local/m#high']);
  });
  it('uses the effort of the role, and the one of the relay before it', () => {
    assert.equal(relayed(relay({ model: 'local/m' }, { effort: 'high' })).flag, 'local/m#high');
    assert.equal(relayed(relay({ model: 'local/m', effort: 'low' }, { effort: 'high' })).flag, 'local/m#low');
  });
  it('keeps a variant already in the model', () => {
    const p = relayed(relay({ model: 'local/m#low', effort: 'high' }));
    assert.deepEqual([p.flag, p.worker], ['local/m#low', 'local/m#low']);
  });
  it('changes nothing without an effort', () => {
    const p = relayed(relay({ model: 'local/m' }));
    assert.deepEqual([p.flag, p.worker], ['local/m', 'local/m']);
    assert.doesNotMatch(p.out, /developer \(/);
  });
  it('writes a command the Claude Code guard accepts', () => {
    const p = relayed(relay({ model: 'local/m', effort: 'high' }));
    const command = p.read('.claude/agents/developer.md').match(/^opencode run .*$/m)[0].replaceAll('<task>', 'T-1');
    const g = spawnSync(process.execPath, [path.join(p.root, '.squad/hooks/squad-guard.mjs')], {
      input: JSON.stringify({ agent_type: 'developer', tool_name: 'Bash', tool_input: { command }, cwd: p.root }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: p.root }, encoding: 'utf8',
    });
    assert.equal(g.status, 0, g.stderr);
  });
});

describe('validation', () => {
  it('leaves out a variant the model does not have, and lists the ones it has', () => {
    const p = run(native('local/m', 'medium'));
    assert.equal(p.model('developer'), 'local/m');
    assert.match(p.out, /effort "medium" not applied: local\/m has only the variants off, low, high/);
    assert.match(run(native('local/plain', 'high')).out, /local\/plain has no variants/);
  });
  it('adds the variant with a warning when it cannot check', () => {
    const noCli = run(native('local/m', 'high'), { PATH: empty });
    assert.equal(noCli.model('developer'), 'local/m#high');
    assert.match(noCli.out, /without checking it \(the opencode CLI is not installed here\)/);
    const unknown = run(native('other/x', 'high'));
    assert.equal(unknown.model('developer'), 'other/x#high');
    assert.match(unknown.out, /without checking it \(OpenCode does not list this model here\)/);
  });
  it('waits for OpenCode to load the models of a new project', () => {
    fs.writeFileSync(path.join(tmp, 'cold'), '');
    const p = run(native('local/m', 'medium'));
    assert.equal(p.model('developer'), 'local/m');
    assert.match(p.out, /has only the variants off, low, high/);
  });
  it('adds the variant with a warning when the CLI answers something else', () => {
    const odd = path.join(tmp, 'odd');
    fs.mkdirSync(odd);
    fs.writeFileSync(path.join(odd, 'opencode'), '#!/bin/sh\necho "unknown command" >&2; exit 1\n', { mode: 0o755 });
    const p = run(native('local/m', 'high'), { PATH: odd });
    assert.equal(p.model('developer'), 'local/m#high');
    assert.match(p.out, /without checking it \(the opencode CLI did not list its models\)/);
  });
  it('lists the models of the project once for all roles, and only when an effort needs it', () => {
    const calls = path.join(tmp, 'calls');
    fs.rmSync(calls, { force: true });
    run(native('local/m'));
    assert.ok(!fs.existsSync(calls));
    const p = run({ ...native('local/m', 'high'), qa: { models: { opencode: 'local/m' }, effort: 'low' } });
    const lines = fs.readFileSync(calls, 'utf8').trim().split('\n');
    assert.equal(lines.length, 2); // two equal answers
    for (const l of lines) assert.ok(l.endsWith(encodeURIComponent(p.root)), l);
  });
});

describe('catalog default effort', () => {
  it('is reported, never added', () => {
    const p = run({ coordinator: { models: { opencode: 'local/m' } }, reviewer: { models: { opencode: 'local/m' } } });
    for (const id of ['coordinator', 'reviewer']) {
      assert.equal(p.model(id), 'local/m');
      assert.match(p.out, new RegExp(`${id} \\(opencode\\): the role's default effort "high" is not applied`));
    }
  });
  it('is added when the operator writes it', () => {
    assert.equal(run({ reviewer: { models: { opencode: 'local/m' }, effort: 'high' } }).model('reviewer'), 'local/m#high');
  });
});

describe('relay through Codex', () => {
  const command = roles => run(roles, { harnesses: ['claude-code'] }).read('.claude/agents/' + Object.keys(roles)[0] + '.md').match(/^codex exec .*$/m)[0];
  const via = (id, m, role = {}) => ({ [id]: { models: { 'claude-code': { via: 'codex', model: 'gpt', ...m } }, ...role } });
  it('passes the effort of the relay or of the role', () => {
    assert.match(command(via('developer', { effort: 'low' }, { effort: 'high' })), / -c model_reasoning_effort=low /);
    assert.match(command(via('developer', {}, { effort: 'high' })), / -c model_reasoning_effort=high /);
    assert.doesNotMatch(command(via('developer', {})), /model_reasoning_effort/);
  });
  it('uses the catalog default, except for a local model', () => {
    assert.match(command(via('reviewer', {})), / -c model_reasoning_effort=high /);
    assert.doesNotMatch(command(via('reviewer', { localProvider: 'ollama' })), /model_reasoning_effort/);
  });
});

describe('worker step limit', () => {
  const opts = limits => ({ harnesses: ['claude-code', 'opencode'], limits });
  const steps = (p, id) => p.read(`.opencode/agents/${id}.md`).match(/^steps: (.*)$/m)?.[1];
  const roles = { developer: { models: { 'claude-code': { via: 'opencode', model: 'local/m' }, opencode: 'local/m' } } };
  it('limits OpenCode workers only, to 100 by default', () => {
    const p = run(roles, opts());
    assert.equal(steps(p, 'developer-worker'), '100');
    assert.equal(steps(p, 'developer'), undefined);
  });
  it('takes the limit from squad.json, and 0 removes it', () => {
    assert.equal(steps(run(roles, opts({ workerSteps: 40 })), 'developer-worker'), '40');
    const p = run(roles, opts({ workerSteps: 0 }));
    assert.equal(steps(p, 'developer-worker'), undefined);
    assert.doesNotMatch(p.read('.opencode/agents/developer-worker.md'), /at most/);
  });
  it('refuses anything but a whole number', () => {
    for (const workerSteps of [-1, 1.5, '40']) assert.match(run(roles, { ...opts({ workerSteps }), status: 1 }).err, /workerSteps/);
  });
});
