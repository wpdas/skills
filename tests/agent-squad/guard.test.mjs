// Run with: node --test tests/agent-squad/*.test.mjs
// Renders a squad into a temporary repository and calls the guard the way Claude Code does.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const render = fileURLToPath(new URL('../../skills/agent-squad/scripts/render.mjs', import.meta.url));
const config = {
  version: 1,
  project: {
    commands: { test: 'pnpm test', build: 'pnpm build', e2e: 'make e2e' },
    testGlobs: ['test/**'],
    extraAllowedCommands: ['make check', 'pnpm exec vitest run'],
  },
  harnesses: ['claude-code'],
  tracker: { type: 'local' },
  roles: {
    coordinator: {}, analyst: {}, qa: {}, reviewer: {}, documenter: {}, devops: {},
    developer: {},
    helper: { base: 'developer', models: { 'claude-code': { via: 'opencode', model: 'local/m', env: { MY_URL: 'http://x' } } } },
  },
};
let root;
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: root, stdio: 'pipe' });
const runRender = () => execFileSync('node', [render, '--project', root], { encoding: 'utf8' });
const readJson = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));

before(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'squad-')));
  for (const d of ['.squad', 'src', 'test']) fs.mkdirSync(path.join(root, d));
  fs.writeFileSync(path.join(root, 'src/app.ts'), 'x');
  fs.writeFileSync(path.join(root, '.squad/squad.json'), JSON.stringify(config));
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'first'); git('branch', 'feat/x');
  fs.symlinkSync(path.join(root, 'src'), path.join(root, 'test/link'));
  runRender();
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

function call(agent_type, tool_name, tool_input) {
  const r = spawnSync('node', [path.join(root, '.squad/hooks/squad-guard.mjs')], {
    input: JSON.stringify({ agent_type, tool_name, tool_input, cwd: root }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: 'utf8',
  });
  assert.ok([0, 2].includes(r.status), `exit ${r.status}: ${r.stderr}`);
  assert.doesNotMatch(r.stderr, /internal error/);
  return r.status === 0;
}
const bash = (role, command) => call(role, 'Bash', { command });
const table = (expected, rows) => {
  for (const [role, ...commands] of rows) for (const c of commands) it(`${role}: ${JSON.stringify(c)}`, () => assert.equal(bash(role, c), expected));
};

describe('blocks', () => table(false, [
  ['reviewer', 'rm -rf src', 'git status; rm x', 'git status -s\nrm -rf src', 'ls -la & rm -rf src', 'ls | xargs rm', 'ls && rm x', 'ls |& rm x',
    'git status # it\'s fine\nrm -rf src #\'', 'ls \\\n; rm x', '"rm" x', 'r\\m x', '=rm x', '! rm x', 'if true; then rm x; fi'],
  ['reviewer', 'cat a > src/app.ts', 'cat a >> src/app.ts', 'cat a >| src/app.ts', 'cat a &> src/app.ts', 'cat a >& src/app.ts', 'cat a 2> src/app.ts',
    'cat a >! src/app.ts', '> src/app.ts', 'cat a > $HOME/x', 'cd src && cat a > .squad/runs/x', 'cat a > .squad/runs/../../src/app.ts', 'cat a >'],
  ['reviewer', 'cat $(rm x)', 'cat `rm x`', 'cat "$(rm x)"', 'cat <(rm x)', 'cat ${x:=y}', '(rm x)', "git diff $'--output=x'", 'git diff {--output=x,}', 'cat "a'],
  ['reviewer', 'GIT_EXTERNAL_DIFF=./x git diff', 'PATH=./bin ls', 'X=1', 'MY_URL=x ls'],
  ['reviewer', 'git diff --output=src/app.ts', 'git log "--output" x', 'git diff --ext-diff', 'rg --pre ./x a', 'rg -uu KEY', 'rg --hidden --no-ignore KEY', 'grep -r KEY .', 'grep -nR KEY .'],
  ['reviewer', 'git branch -D main', 'git branch new', 'git branch -m a b', 'git branch --delete x', 'git -c core.pager=x diff', 'git push', 'git commit -m x'],
  ['reviewer', 'cat .env', 'cat ./.env.local', 'cat .e*', 'git show HEAD:.env', 'cat < .env', 'head certs/server.pem'],
  ['qa', 'git checkout HEAD -- src', 'git checkout -- src', 'git checkout src/app.ts', 'git checkout .', 'git checkout HEAD src/app.ts', 'git checkout -f main', 'git checkout -B main', 'git switch -C main', 'git switch --discard-changes main', 'pnpm test > src/app.ts', 'pnpm test > test/link/app.ts', 'pnpm build'],
  ['developer', 'git push', 'git add .env', 'make check deploy', 'make check SHELL=./x', 'make', 'cat a > .squad/hooks/guards.json', 'cat a > .git/hooks/pre-commit', 'git commit -F - <<EOF\nx\nEOF'],
  ['helper', 'rm x', 'OTHER=1 opencode run x', 'pnpm test'],
]));

describe('allows', () => table(true, [
  ['reviewer', 'git diff main...HEAD', 'rg "foo|bar" src', "rg 'a;b&c>d' src", 'rg "a(b)" src', 'grep -n x src/app.ts', 'cat src/app.ts | head -5', 'ls 2>/dev/null', 'ls\ncat src/app.ts', 'ls # rm x',
    'git branch', 'git branch -a', 'git branch --show-current', 'git branch --contains HEAD', 'git log --oneline -5', 'git show HEAD:src/app.ts', 'git show HEAD@{0}', 'cat .env.example', 'git diff main \\\n  -- src', 'git diff > .squad/runs/T-1/diff.txt', 'cd src && git status', 'NO_COLOR=1 git diff', ''],
  ['developer', 'git commit -m "fix: a; b" -m "body (x)\n\n- line & more"', 'pnpm test 2>&1 | tail -5', 'pnpm exec vitest run test/a.test.ts', 'pnpm build && pnpm test', 'make check', 'make check -s', 'CI=1 pnpm test', 'git checkout -- src/app.ts', 'git switch -c feat/y'],
  ['qa', 'git checkout main', 'git checkout feat/x', 'git checkout --detach HEAD', 'git checkout -b fix/z main', 'git switch main', 'pnpm test > test/out.txt', 'make e2e', 'git add test && git commit -m "test: x"'],
  ['helper', 'MY_URL=http://x opencode run --agent helper-worker -m local/m --format json "You are (it). Read it."', 'mkdir -p .squad/runs/T-1'],
  ['devops', 'rm -rf dist'],
  ['', 'rm -rf dist'], ['Explore', 'find . -name x'], ['coordinator', 'git push'],
]));

describe('files', () => {
  const edit = (role, f) => call(role, 'Edit', { file_path: path.isAbsolute(f) ? f : path.join(root, f) });
  it('limits edits to the globs of the role', () => {
    assert.ok(edit('qa', 'test/new/a.test.ts'));
    assert.ok(edit('reviewer', '.squad/runs/T-1/report.md'));
    assert.ok(edit('documenter', 'docs/x.md'));
    assert.ok(edit('developer', 'src/app.ts'));
    assert.ok(!edit('qa', 'src/app.ts'));
    assert.ok(!edit('reviewer', 'README.md'));
    assert.ok(!edit('developer', '/etc/hosts'));
  });
  it('follows symbolic links', () => assert.ok(!edit('qa', 'test/link/new.ts')));
  it('protects its own limits and git', () => {
    for (const f of ['.squad/hooks/guards.json', '.SQUAD/Hooks/squad-guard.mjs', '.squad/squad.json', '.claude/settings.json', '.claude/settings.local.json', '.git/hooks/pre-commit']) assert.ok(!edit('developer', f), f);
  });
  it('keeps secrets from the reading tools', () => {
    assert.ok(!call('reviewer', 'Read', { file_path: path.join(root, '.env') }));
    assert.ok(!call('reviewer', 'Grep', { pattern: 'KEY', glob: '.env*' }));
    assert.ok(call('reviewer', 'Read', { file_path: path.join(root, '.env.example') }));
    assert.ok(call('reviewer', 'Grep', { pattern: 'x', path: path.join(root, 'src') }));
    assert.ok(call('', 'Read', { file_path: path.join(root, '.env') }));
  });
  it('blocks when the limits cannot be read, but not the main session', () => {
    const f = path.join(root, '.squad/hooks/guards.json'); const good = fs.readFileSync(f);
    fs.writeFileSync(f, '{');
    try { assert.ok(!bash('reviewer', 'ls')); assert.ok(bash('', 'ls')); } finally { fs.writeFileSync(f, good); }
  });
});

describe('render', () => {
  const agents = () => fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  it('leaves plain sessions alone unless the coordinator is the default agent', () => {
    assert.match(agents(), /In any other main session, ignore this section and work normally/);
    fs.writeFileSync(path.join(root, '.squad/squad.json'), JSON.stringify({ ...config, defaultAgent: true }));
    runRender();
    assert.match(agents(), /no other role was assigned to you, you are the coordinator/);
    fs.writeFileSync(path.join(root, '.squad/squad.json'), JSON.stringify(config));
    runRender();
    assert.equal(agents().match(/agent-squad:start/g).length, 1);
  });
  it('gives an OpenCode relay access to the run folder only', () => {
    const roles = { ...config.roles, reviewer: { models: { opencode: { via: 'claude-code', model: 'opus' } } } };
    fs.writeFileSync(path.join(root, '.squad/squad.json'), JSON.stringify({ ...config, harnesses: ['claude-code', 'opencode'], roles }));
    runRender();
    const agent = fs.readFileSync(path.join(root, '.opencode/agents/reviewer.md'), 'utf8');
    assert.match(agent, /action: "\*"\n +resource: "\*"\n +effect: deny/);
    assert.match(agent, /resource: "claude -p \*"\n +effect: allow/);
    assert.match(agent, /the only shell commands you may run are `mkdir`, `git status`\. Anything/);
    assert.doesNotMatch(agent, /resource: "(ls|cat) \*"/);
    assert.doesNotMatch(agent, /action: "read"\n +resource: "\*"/);
    fs.writeFileSync(path.join(root, '.squad/squad.json'), JSON.stringify(config));
    runRender();
  });
  it('tells a relay which commands it may run, and they are the ones the guard accepts', () => {
    const text = fs.readFileSync(path.join(root, '.claude/agents/helper.md'), 'utf8');
    const listed = text.match(/the only shell commands you may run are (.*?)\. Anything/)[1].split(', ').map(c => c.replaceAll('`', ''));
    assert.deepEqual(listed, ['mkdir', 'git status', 'ls', 'cat']);
    for (const c of listed) assert.ok(bash('helper', `${c} .`), c);
    for (const c of ['echo x', 'pwd', 'git -C . status', 'cat > .squad/runs/T-1/b.md <<EOF\nx\nEOF', 'ls && echo x']) assert.ok(!bash('helper', c), c);
    assert.ok(call('helper', 'Write', { file_path: path.join(root, '.squad/runs/T-1/helper-brief.md') }));
  });
  it('updates the hook of an older version instead of adding another', () => {
    const f = path.join(root, '.claude/settings.json'); const j = readJson('.claude/settings.json');
    j.hooks.PreToolUse[0].matcher = 'Bash|Edit|Write|MultiEdit';
    fs.writeFileSync(f, JSON.stringify(j)); runRender();
    const list = readJson('.claude/settings.json').hooks.PreToolUse;
    assert.equal(list.length, 1); assert.match(list[0].matcher, /Read\|Grep/);
  });
});
