#!/usr/bin/env node
// keep-awake: stops the computer from going to sleep while an agent works.
// Zero dependencies. Node >= 18. macOS, Linux (systemd) and Windows.
//
// Usage:
//   node awake.mjs start [--for 8h] [--display] [--pid <pid>]   prints the id to stop later
//   node awake.mjs status
//   node awake.mjs stop <id> | --all
//
// `start` asks the system's own tool to run a small "hold" process, and the system stays awake while that process
// lives. It ends when its state file is removed (`stop`), when the time is up, or when the harness exits.
// Stopping by file and not by signal matters: Codex's sandbox does not let one command signal another's process.
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const WINDOWS = process.platform === 'win32';
const DIR = path.join(os.tmpdir(), `agent-keep-awake-${WINDOWS ? 'user' : process.getuid()}`);
const UNITS = { m: 60e3, h: 3600e3 };
const POLL_MS = 1000;
const START_TIMEOUT_MS = 20e3; // PowerShell can take several seconds to start
const HARNESS = /^(claude|codex|opencode)(\.exe)?$/i;
const RUNTIME = /^(node|bun|deno)(\.exe)?$/i;
const SHELL = /^-?(sh|bash|zsh|dash|fish|ksh|cmd|pwsh|powershell|env|timeout|login|sudo)(\.exe)?$/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const fileOf = id => path.join(DIR, `${id}.json`);
const read = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const remove = file => fs.rmSync(file, { force: true });

try {
  await main(process.argv.slice(2));
} catch (e) {
  console.error(`keep-awake: ${e.message}`);
  process.exitCode = 1;
}

async function main([command, ...args]) {
  switch (command) {
    case 'start': return start(parseStart(args));
    case 'status': return status();
    case 'stop': return stop(args);
    case 'hold': return hold(args[0]); // internal
    default: throw new Error('usage: awake.mjs start [--for 8h] [--display] [--pid <pid>] | status | stop <id> | stop --all');
  }
}

function parseStart(args) {
  const opts = { ms: 8 * UNITS.h, display: false, pid: null };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--display') opts.display = true;
    else if (args[i] === '--for') {
      const m = /^(\d+)([mh])$/.exec(args[++i] ?? '');
      if (!m || +m[1] === 0) throw new Error('--for takes minutes or hours, for example 90m or 8h');
      opts.ms = m[1] * UNITS[m[2]];
    } else if (args[i] === '--pid') {
      opts.pid = Number(args[++i]);
      if (!Number.isInteger(opts.pid) || opts.pid <= 1 || !alive(opts.pid)) throw new Error('--pid takes the id of a running process');
    } else throw new Error(`unknown option: ${args[i]}`);
  }
  return opts;
}

async function start({ ms, display, pid }) {
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  const owner = pid ? { pid, name: 'given with --pid' } : findOwner();
  const id = randomBytes(3).toString('hex');
  const file = fileOf(id);
  const errors = [];
  for (const [bin, args] of inhibitors([process.execPath, SELF, 'hold', file], display)) {
    fs.writeFileSync(file, JSON.stringify({ id, owner, until: Date.now() + ms, display, cwd: process.cwd() }));
    const error = await launch(bin, args, file);
    if (!error) return console.log(describe(read(file)));
    errors.push(`${bin}: ${error}`);
  }
  remove(file);
  throw new Error(`could not keep the system awake.\n${errors.join('\n')}`);
}

// Command lines to try, in order. Each one keeps the system awake for as long as `command` runs.
function inhibitors(command, display) {
  switch (process.platform) {
    case 'darwin':
      return [['caffeinate', [display ? '-di' : '-i', ...command]]];
    case 'linux':
      if (/microsoft/i.test(os.release())) throw new Error('WSL cannot keep Windows awake: run this script with Node on Windows.');
      // Some sessions (SSH, for example) may block idle but not sleep.
      return ['idle:sleep', 'idle'].map(what => ['systemd-inhibit',
        [`--what=${what}`, '--mode=block', '--who=keep-awake', '--why=An AI agent is working', ...command]]);
    case 'win32': {
      // ES_CONTINUOUS | ES_SYSTEM_REQUIRED, plus ES_DISPLAY_REQUIRED
      const flags = display ? 2147483651 : 2147483649;
      const quoted = command.map(c => `'${c.replaceAll("'", "''")}'`).join(' ');
      return [['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', [
        "$ErrorActionPreference = 'Stop'", // or it would go on, and report success, after a failed call
        `$k = Add-Type -PassThru -Namespace KeepAwake -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'`,
        `if ($k::SetThreadExecutionState([uint32]${flags}) -eq 0) { throw 'SetThreadExecutionState failed' }`,
        `& ${quoted}`,
      ].join('; ')]]];
    }
    default: throw new Error(`${process.platform} is not supported`);
  }
}

// Resolves to null once the hold process reports its pid, or to the reason it did not.
async function launch(bin, args, file) {
  const log = `${file}.log`;
  const fd = fs.openSync(log, 'w');
  let failure = null;
  const child = spawn(bin, args, { detached: true, windowsHide: true, stdio: ['ignore', 'ignore', fd] });
  child.on('error', e => { failure = e.code === 'ENOENT' ? 'not found on this system' : e.message; });
  child.on('exit', code => { failure ??= fs.readFileSync(log, 'utf8').trim() || `exited with code ${code}`; });
  child.unref();
  fs.closeSync(fd);
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!failure && !read(file)?.pid && Date.now() < deadline) await sleep(50);
  if (!failure && !read(file)?.pid) {
    failure = 'did not start in time';
    child.kill();
  }
  try { remove(log); } catch { /* Windows keeps it while the process has it open; hold() removes it */ }
  return failure;
}

async function hold(file) {
  const state = read(file);
  if (!state) return;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { remove(file); process.exit(); });
  // Rename, so nobody reads half a file.
  fs.writeFileSync(`${file}.tmp`, JSON.stringify({ ...state, pid: process.pid }));
  fs.renameSync(`${file}.tmp`, file);
  while (fs.existsSync(file) && Date.now() < state.until && (!state.owner || alive(state.owner.pid))) await sleep(POLL_MS);
  remove(file);
  try { remove(`${file}.log`); } catch { /* still open on Windows: an empty file in the temp folder */ }
}

function active() {
  let names = [];
  try { names = fs.readdirSync(DIR); } catch { /* never started */ }
  return names.filter(n => n.endsWith('.json')).map(n => read(path.join(DIR, n))).filter(Boolean).filter(s => {
    if (!s.pid || alive(s.pid)) return true;
    remove(fileOf(s.id)); // killed from outside
    return false;
  });
}

function status() {
  const all = active();
  console.log(all.length ? all.map(describe).join('\n') : 'keep-awake is off');
}

async function stop([target]) {
  const all = active();
  if (!target) throw new Error('say which one: stop <id>, or stop --all');
  const chosen = target === '--all' ? all : all.filter(s => s.id === target);
  if (!chosen.length) return console.log(target === '--all' ? 'keep-awake is off' : `${target} is not running (already stopped or expired)`);
  for (const s of chosen) remove(fileOf(s.id));
  const deadline = Date.now() + POLL_MS * 5;
  while (chosen.some(s => s.pid && alive(s.pid)) && Date.now() < deadline) await sleep(50);
  for (const s of chosen) {
    if (s.pid && alive(s.pid)) throw new Error(`${s.id}: process ${s.pid} is still running`);
    console.log(`${s.id} stopped`);
  }
}

function describe(s) {
  const owner = s.owner ? `or when process ${s.owner.pid} (${s.owner.name}) exits` : '(harness process not found: only the time limit applies)';
  return `${s.id} on, ${s.display ? 'system and display' : 'system only'}, until ${new Date(s.until).toLocaleString('sv')} ${owner}, from ${s.cwd}`;
}

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } // EPERM: it exists, but is not ours
}

// The harness this command runs under: a known name among the ancestors, or else the closest one that is not a
// shell. Null when the process list is out of reach, as in Codex's sandbox.
function findOwner() {
  const chain = ancestors();
  const found = chain.find(p => HARNESS.test(p.name) || (RUNTIME.test(p.name) && /(claude|codex|opencode)/i.test(p.args)))
    ?? chain.find(p => !SHELL.test(p.name));
  if (found) return { pid: found.pid, name: found.name };
  const pid = Number(process.env.CLAUDE_PID);
  return pid > 1 && alive(pid) ? { pid, name: 'claude' } : null;
}

function ancestors() {
  let table;
  try { table = WINDOWS ? windowsProcesses() : unixProcesses(); } catch { return []; }
  const chain = [];
  for (let p = table.get(process.ppid); p && p.pid > 1 && chain.length < 30; p = table.get(p.ppid)) chain.push(p);
  return chain;
}

function unixProcesses() {
  const ps = column => execFileSync('ps', ['-axo', `pid=,ppid=,${column}=`], { encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] })
    .split('\n').map(l => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean);
  const args = new Map(ps('args').map(([, pid, , text]) => [pid, text]));
  return new Map(ps('comm').map(([, pid, ppid, comm]) => [+pid, { pid: +pid, ppid: +ppid, name: path.basename(comm.trim()), args: args.get(pid) ?? '' }]));
}

function windowsProcesses() {
  const query = 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress';
  const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', query], { encoding: 'utf8', maxBuffer: 64e6, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  return new Map(JSON.parse(out).map(p => [p.ProcessId, { pid: p.ProcessId, ppid: p.ParentProcessId, name: p.Name, args: p.CommandLine ?? '' }]));
}
